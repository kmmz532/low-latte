export function installInstrumentation(win, emit, options = {}) {
  const { showDevtools = false } = options;
  const marker = "__pagePortholeInstrumentationV1";
  try {
    if (win[marker]) return false;
    Object.defineProperty(win, marker, { value: true, configurable: false });
  } catch {
    return false;
  }

  const stringify = value => {
    if (value instanceof Error) {
      return value.name + ": " + value.message + (value.stack ? "\n" + value.stack : "");
    }
    if (value && typeof value === "object" && typeof value.nodeType === "number") {
      const tag = String(value.tagName || value.nodeName || "node").toLowerCase();
      return typeof value.outerHTML === "string" ? value.outerHTML.slice(0, 12000) : "<" + tag + ">";
    }
    if (typeof value === "function") return value.toString();
    if (typeof value === "string") return value;
    try {
      const result = JSON.stringify(value);
      return result === undefined ? String(value) : result;
    } catch {
      try { return Object.prototype.toString.call(value); }
      catch { return "[Unserializable]"; }
    }
  };

  const send = (level, values, source) => {
    try {
      emit(
        level,
        Array.from(values || [], stringify).map(value =>
          value.length > 20000 ? value.slice(0, 20000) + "… [省略]" : value
        ),
        source,
        Date.now()
      );
    } catch {}
  };

  const urlOf = value => {
    try {
      if (value && typeof value === "object" && typeof value.url === "string") return value.url;
      return new URL(String(value), win.location.href).href;
    } catch {
      return String(value);
    }
  };

  const elapsed = started => Math.max(0, (win.performance?.now?.() ?? Date.now()) - started).toFixed(1) + " ms";

  // Eruda provides the in-page mobile DevTools panels.
  const erudaStateKey = "__pagePortholeErudaState";
  const erudaUrl = "https://cdn.jsdelivr.net/npm/eruda@3.4.3";

  const initializeEruda = () => {
    const eruda = win.eruda;
    if (!eruda || typeof eruda.init !== "function") {
      throw new Error("Eruda global is unavailable");
    }

    let initialized = false;
    try {
      initialized = Boolean(typeof eruda.get === "function" && eruda.get("console"));
    } catch {}

    if (!initialized) {
      eruda.init({
        autoScale: true,
        useShadowDom: true,
        defaults: {
          displaySize: 50,
          transparency: 1
        }
      });
    }

    if (showDevtools && typeof eruda.show === "function") eruda.show();
    win[erudaStateKey] = "ready";
    send("info", [
      "Eruda 3.4.3 ready",
      "Console / Elements / Network / Resources / Sources / Info / Snippets"
    ], "devtools:eruda");
  };

  if (win[erudaStateKey] === "ready") {
    if (showDevtools && typeof win.eruda?.show === "function") {
      try { win.eruda.show(); } catch (error) {
        send("warn", ["Could not show Eruda", error], "devtools:eruda");
      }
    }
  } else if (!win[erudaStateKey]) {
    try {
      win[erudaStateKey] = "loading";
      if (win.eruda) {
        initializeEruda();
      } else {
        const doc = win.document;
        if (!doc || typeof doc.createElement !== "function") {
          win[erudaStateKey] = "unavailable";
        } else {
          const script = doc.createElement("script");
          script.src = erudaUrl;
          script.async = true;
          script.referrerPolicy = "no-referrer";
          script.onload = () => {
            try {
              initializeEruda();
            } catch (error) {
              win[erudaStateKey] = "failed";
              send("warn", ["Eruda initialization failed", error], "devtools:eruda");
            }
          };
          script.onerror = () => {
            win[erudaStateKey] = "failed";
            send("warn", [
              "Eruda 3.4.3 could not load (CSP or network restriction)",
              erudaUrl
            ], "devtools:eruda");
          };
          const parent = doc.head || doc.documentElement;
          if (!parent) throw new Error("Document head is unavailable");
          parent.appendChild(script);
        }
      }
    } catch (error) {
      win[erudaStateKey] = "failed";
      send("warn", ["Eruda injection failed", error], "devtools:eruda");
    }
  }


  // Console
  ["log", "info", "warn", "error", "debug", "trace"].forEach(level => {
    const original = win.console?.[level];
    if (typeof original !== "function" || original.__pagePortholeWrapped) return;
    const wrapped = function (...args) {
      try { return Reflect.apply(original, this, args); }
      finally { send(level, args, "console"); }
    };
    try {
      Object.defineProperty(wrapped, "__pagePortholeWrapped", { value: true });
      win.console[level] = wrapped;
    } catch {}
  });

  // Uncaught exceptions, rejected promises, resource and CSP failures
  win.addEventListener("error", event => {
    const target = event.target;
    if (target && target !== win) {
      const url = target.currentSrc || target.src || target.href || target.tagName || "Resource load failed";
      send("error", [url, target.tagName || "resource"], "resource");
      return;
    }
    send("error", [
      event.error || event.message || "Uncaught error",
      event.filename ? event.filename + ":" + (event.lineno || 0) + ":" + (event.colno || 0) : ""
    ], "window");
  }, true);

  win.addEventListener("unhandledrejection", event => {
    send("error", [event.reason], "promise");
  });

  win.addEventListener("securitypolicyviolation", event => {
    send("error", [
      "CSP " + (event.violatedDirective || "violation"),
      event.blockedURI || "inline",
      event.sourceFile ? event.sourceFile + ":" + (event.lineNumber || 0) : ""
    ], "security:csp");
  });

  win.addEventListener("offline", () => send("warn", ["Network offline"], "network:status"));
  win.addEventListener("online", () => send("info", ["Network online"], "network:status"));

  // Fetch requests. Bodies and headers are deliberately not captured.
  if (typeof win.fetch === "function" && !win.fetch.__pagePortholeWrapped) {
    const originalFetch = win.fetch;
    const wrappedFetch = function (input, init) {
      const method = String(init?.method || input?.method || "GET").toUpperCase();
      const url = urlOf(input);
      const started = win.performance?.now?.() ?? Date.now();
      let result;
      try {
        result = Reflect.apply(originalFetch, this, arguments);
      } catch (error) {
        send("error", ["FETCH", method, url, "FAILED", error], "network:fetch");
        throw error;
      }
      return result.then(response => {
        const status = response.status + (response.statusText ? " " + response.statusText : "");
        const level = response.ok ? "info" : "error";
        const finalUrl = response.url && response.url !== url ? "→ " + response.url : "";
        send(level, ["FETCH", method, url, status, elapsed(started), finalUrl], "network:fetch");
        return response;
      }, error => {
        send("error", ["FETCH", method, url, "FAILED", error, elapsed(started)], "network:fetch");
        throw error;
      });
    };
    try {
      Object.defineProperty(wrappedFetch, "__pagePortholeWrapped", { value: true });
      win.fetch = wrappedFetch;
    } catch {}
  }

  // XMLHttpRequest
  const XHR = win.XMLHttpRequest;
  if (XHR?.prototype && !XHR.prototype.open?.__pagePortholeWrapped) {
    const states = new WeakMap();
    const originalOpen = XHR.prototype.open;
    const originalSend = XHR.prototype.send;

    const wrappedOpen = function (method, url) {
      states.set(this, { method: String(method || "GET").toUpperCase(), url: urlOf(url) });
      return Reflect.apply(originalOpen, this, arguments);
    };
    const wrappedSend = function () {
      const state = states.get(this) || { method: "XHR", url: "(unknown URL)" };
      const started = win.performance?.now?.() ?? Date.now();
      const done = () => {
        const status = Number(this.status) || 0;
        const text = status ? status + (this.statusText ? " " + this.statusText : "") : "status 0 / network error";
        send(status >= 400 || status === 0 ? "error" : "info",
          ["XHR", state.method, state.url, text, elapsed(started)], "network:xhr");
      };
      try { this.addEventListener("loadend", done, { once: true }); } catch {}
      try { return Reflect.apply(originalSend, this, arguments); }
      catch (error) {
        send("error", ["XHR", state.method, state.url, "FAILED", error], "network:xhr");
        throw error;
      }
    };
    try {
      Object.defineProperty(wrappedOpen, "__pagePortholeWrapped", { value: true });
      XHR.prototype.open = wrappedOpen;
      XHR.prototype.send = wrappedSend;
    } catch {}
  }

  // Resource timing covers scripts, stylesheets, images, fonts and other browser-loaded assets.
  if (typeof win.PerformanceObserver === "function") {
    const seen = new Set();
    try {
      const observer = new win.PerformanceObserver(list => {
        list.getEntries().forEach(entry => {
          if (entry.initiatorType === "fetch" || entry.initiatorType === "xmlhttprequest") return;
          const key = entry.name + "|" + entry.startTime;
          if (seen.has(key)) return;
          seen.add(key);
          if (seen.size > 800) seen.clear();
          const status = Number(entry.responseStatus) > 0 ? "HTTP " + entry.responseStatus : "status unavailable";
          const bytes = Number(entry.transferSize) > 0 ? Math.round(entry.transferSize) + " B" : "";
          send(Number(entry.responseStatus) >= 400 ? "error" : "info", [
            String(entry.initiatorType || "resource").toUpperCase(),
            entry.name,
            status,
            Number(entry.duration || 0).toFixed(1) + " ms",
            bytes
          ], "network:resource");
        });
      });
      observer.observe({ type: "resource", buffered: true });
    } catch {}
  }

  // WebSocket lifecycle (payloads are never inspected).
  const NativeWebSocket = win.WebSocket;
  if (typeof NativeWebSocket === "function" && !NativeWebSocket.__pagePortholeWrapped) {
    function WrappedWebSocket(url, protocols) {
      const socket = protocols === undefined
        ? new NativeWebSocket(url)
        : new NativeWebSocket(url, protocols);
      send("info", ["WebSocket", "CONNECTING", urlOf(url)], "network:websocket");
      socket.addEventListener("open", () => send("info", ["WebSocket", "OPEN", urlOf(url)], "network:websocket"));
      socket.addEventListener("error", () => send("error", ["WebSocket", "ERROR", urlOf(url)], "network:websocket"));
      socket.addEventListener("close", event => send("info", [
        "WebSocket", "CLOSED", urlOf(url), "code " + event.code, event.reason || ""
      ], "network:websocket"));
      return socket;
    }
    try {
      WrappedWebSocket.prototype = NativeWebSocket.prototype;
      Object.setPrototypeOf(WrappedWebSocket, NativeWebSocket);
      Object.defineProperty(WrappedWebSocket, "__pagePortholeWrapped", { value: true });
      win.WebSocket = WrappedWebSocket;
    } catch {}
  }

  // History API and fragment navigation are useful when debugging SPAs.
  ["pushState", "replaceState"].forEach(method => {
    const original = win.history?.[method];
    if (typeof original !== "function" || original.__pagePortholeWrapped) return;
    const wrapped = function () {
      const result = Reflect.apply(original, this, arguments);
      send("info", [method, win.location.href], "navigation:history");
      return result;
    };
    try {
      Object.defineProperty(wrapped, "__pagePortholeWrapped", { value: true });
      win.history[method] = wrapped;
    } catch {}
  });
  win.addEventListener("popstate", () => send("info", ["popstate", win.location.href], "navigation:history"));
  win.addEventListener("hashchange", () => send("info", ["hashchange", win.location.href], "navigation:history"));

  return true;
}

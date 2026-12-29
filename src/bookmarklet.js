export function createBookmarklet(pageportholeUrl, installer) {
  const target = new URL(pageportholeUrl);
  if (!["http:", "https:"].includes(target.protocol)) {
    throw new TypeError("PagePorthole URL must use HTTP or HTTPS");
  }
  if (typeof installer !== "function") {
    throw new TypeError("An instrumentation function is required");
  }

  function bookmarkletBootstrap(pageportholeUrl, installer) {
    if (window.__pagePortholeBookmarkletActive) {
      alert("PagePortholeはこのページですでに起動しています。");
      return;
    }

    const appOrigin = new URL(pageportholeUrl).origin;
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const session = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

    let dashboard = null;
    let connected = false;
    let dropped = 0;
    const queue = [];

    const stringify = value => {
      if (value instanceof Error) return value.name + ": " + value.message + (value.stack ? "\\n" + value.stack : "");
      if (value && typeof value === "object" && typeof value.nodeType === "number") {
        const tag = String(value.tagName || value.nodeName || "node").toLowerCase();
        return typeof value.outerHTML === "string" ? value.outerHTML.slice(0, 12000) : "<" + tag + ">";
      }
      if (typeof value === "function") return value.toString();
      try {
        const result = typeof value === "string" ? value : JSON.stringify(value);
        return result === undefined ? String(value) : result;
      } catch {
        try { return Object.prototype.toString.call(value); }
        catch { return "[Unserializable]"; }
      }
    };

    const post = payload => {
      if (connected && dashboard && !dashboard.closed) {
        dashboard.postMessage({ type: "web-debugger:log", token: session, payload }, appOrigin);
        return;
      }
      if (queue.length < 1000) queue.push(payload);
      else dropped++;
    };

    const onMessage = event => {
      if (event.source !== dashboard || event.origin !== appOrigin || !event.data || event.data.token !== session) return;

      if (event.data.type === "web-debugger:execute") {
        const code = typeof event.data.code === "string" ? event.data.code : "";
        if (!code || code.length > 10000) {
          post({ level: "error", message: "実行コードが空か、長すぎます（最大10000文字）", source: "command:error", time: Date.now() });
          return;
        }
        try {
          Promise.resolve(window.eval(code)).then(
            value => post({ level: "log", message: stringify(value), source: "command:result", time: Date.now() }),
            error => post({ level: "error", message: stringify(error), source: "command:error", time: Date.now() })
          );
        } catch (error) {
          post({ level: "error", message: stringify(error), source: "command:error", time: Date.now() });
        }
        return;
      }

      if (event.data.type !== "web-debugger:connect") return;
      connected = true;
      dashboard.postMessage({
        type: "web-debugger:ready",
        token: session,
        meta: { url: location.href, title: document.title }
      }, appOrigin);

      queue.splice(0).forEach(post);
      if (dropped) {
        post({
          level: "warn",
          message: "接続待ちの間に" + dropped + "件のログを破棄しました（上限1000件）",
          source: "bridge",
          time: Date.now()
        });
        dropped = 0;
      }
    };

    addEventListener("message", onMessage);
    dashboard = window.open(pageportholeUrl + "?attach=" + encodeURIComponent(session), "_blank");
    window.__pagePortholeBookmarkletActive = true;

    if (!dashboard) {
      removeEventListener("message", onMessage);
      installer(window, () => {}, { showDevtools: true });
      alert("PagePortholeの別タブはブロックされました。対象ページにはErudaを追加しました。ページ内の開発ツールから利用できます。");
      return;
    }

    const installed = installer(window, (level, args, source, time) => {
      post({
        level,
        message: Array.from(args || [], stringify).join(" "),
        source: source || "console",
        time: Number.isFinite(time) ? time : Date.now()
      });
    }, { showDevtools: true });

    if (!installed) {
      alert("このページにはすでに計測コードが入っています。既存のPagePortholeタブを確認してください。");
    }
  }

  return "javascript:(" + bookmarkletBootstrap.toString() + ")(" +
    JSON.stringify(target.href) + "," + installer.toString() + ")";
}

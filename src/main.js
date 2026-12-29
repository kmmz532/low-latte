import {
  isValidBridgeEvent,
  normalizeBridgePayload,
  normalizeTargetUrl,
  serializeConsoleArgs
} from "./debug-core.js";

const $ = selector => document.querySelector(selector);
const frame = $("#preview-frame");
const logs = [];
const consoleLevels = ["log", "info", "warn", "error", "debug", "trace"];

let token = "";
let bridgeOrigin = "";
let paused = false;
let filter = "all";
let activeFrame = null;
let bridgeTimer = 0;
let bridgeConnected = false;
let renderPending = false;

const snippet = [
  "(()=>{",
  'const P="web-debugger:";let token=null,origin=null,dropped=0;const queue=[];',
  'const stringify=value=>{if(value instanceof Error)return value.name+": "+value.message+(value.stack?"\\n"+value.stack:"");try{const result=typeof value==="string"?value:JSON.stringify(value);return result===undefined?String(value):result}catch{return Object.prototype.toString.call(value)}};',
  'const emit=(level,args,source)=>{const payload={level,message:Array.from(args||[],stringify).join(" "),source:source||"console",time:Date.now()};if(!token){if(queue.length<100)queue.push(payload);else dropped++;return}parent.postMessage({type:P+"log",token,payload},origin)};',
  'addEventListener("message",event=>{if(event.source!==parent||!event.data||event.data.type!==P+"connect"||typeof event.data.token!=="string")return;token=event.data.token;origin=event.origin;parent.postMessage({type:P+"ready",token},origin);queue.splice(0).forEach(payload=>parent.postMessage({type:P+"log",token,payload},origin));if(dropped)parent.postMessage({type:P+"log",token,payload:{level:"warn",message:"連携開始前に"+dropped+"件のログを破棄しました（待機上限100件）",source:"bridge",time:Date.now()}},origin);dropped=0});',
  '["log","info","warn","error","debug","trace"].forEach(level=>{const old=console[level];if(typeof old!=="function")return;console[level]=function(...args){try{return old.apply(this,args)}finally{emit(level,args)}}});',
  'addEventListener("error",event=>{const target=event.target;const resource=target&&target!==window;const detail=resource?(target.currentSrc||target.src||target.href||target.tagName||"Resource load failed"):(event.error||event.message||"Uncaught error");emit("error",[detail],resource?"resource":"window")},true);',
  'addEventListener("unhandledrejection",event=>emit("error",[event.reason],"promise"));',
  "})();"
].join("\n");

$("#bridge-code").textContent = snippet;

function status(message, state = "idle") {
  $("#connection-status").textContent = message;
  $("#status-dot").dataset.state = state;
}

function render() {
  const query = $("#log-search").value.toLowerCase();
  const rows = logs.filter(entry => {
    const levelMatches = filter === "all" ||
      (filter === "errors" ? entry.level === "error" :
        filter === "warnings" ? entry.level === "warn" : entry.level === filter);
    return levelMatches &&
      (!query || (entry.message + " " + entry.source).toLowerCase().includes(query));
  });

  const fragment = document.createDocumentFragment();
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "log-empty";
    empty.textContent = logs.length ? "一致するログはありません" : "ログはまだありません";
    fragment.append(empty);
  }

  rows.forEach(entry => {
    const row = document.createElement("article");
    row.className = "log-entry level-" + entry.level;

    const time = document.createElement("time");
    time.textContent = new Date(entry.time).toLocaleTimeString("ja-JP", { hour12: false });

    const level = document.createElement("span");
    level.className = "log-level";
    level.textContent = entry.level;

    const message = document.createElement("pre");
    message.className = "log-message";
    message.textContent = entry.message;

    const source = document.createElement("span");
    source.className = "log-source";
    source.textContent = entry.source;

    row.append(time, level, message, source);
    fragment.append(row);
  });

  $("#log-list").replaceChildren(fragment);
  $("#log-count").textContent = String(logs.length);
  if ($("#auto-scroll").checked) {
    $("#log-list").scrollTop = $("#log-list").scrollHeight;
  }
}

function scheduleRender() {
  if (renderPending) return;
  renderPending = true;
  requestAnimationFrame(() => {
    renderPending = false;
    render();
  });
}

function add(level, message, source = "console", time = Date.now()) {
  if (paused) return;
  logs.push({
    level: consoleLevels.includes(level) ? level : "log",
    message: String(message ?? ""),
    source: String(source ?? "console").slice(0, 120),
    time: Number.isFinite(time) ? time : Date.now()
  });
  if (logs.length > 1200) logs.shift();
  scheduleRender();
}

function clearBridgeTimer() {
  if (bridgeTimer) clearTimeout(bridgeTimer);
  bridgeTimer = 0;
}

function capture(win) {
  if (activeFrame === win) return;
  activeFrame = win;

  consoleLevels.forEach(level => {
    const original = win.console[level];
    if (typeof original !== "function" || original.__webDebuggerWrapped) return;

    const wrapped = function (...args) {
      try {
        return original.apply(this, args);
      } finally {
        add(level, serializeConsoleArgs(args));
      }
    };
    wrapped.__webDebuggerWrapped = true;

    try {
      win.console[level] = wrapped;
    } catch {
      // Some browser consoles expose non-writable methods.
    }
  });

  win.addEventListener("error", event => {
    if (event.target && event.target !== win) {
      const target = event.target;
      add("error", target.currentSrc || target.src || target.href || target.tagName || "Resource load failed", "resource");
      return;
    }
    add("error", event.error
      ? serializeConsoleArgs([event.error])
      : String(event.message || "Uncaught error"), "window");
  }, true);

  win.addEventListener("unhandledrejection", event => {
    add("error", serializeConsoleArgs([event.reason]), "promise");
  });

  status(paused ? "ログ取得を一時停止中" : "同一オリジン：読込後から取得", paused ? "paused" : "connected");
  $("#connection-help").hidden = true;
  add("info", "同一オリジン接続（ページ読込後）", "debugger");
}

frame.addEventListener("load", () => {
  clearBridgeTimer();
  bridgeConnected = false;
  bridgeOrigin = "";
  $("#preview-empty").hidden = true;
  frame.hidden = false;

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  token = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");

  activeFrame = null;
  try {
    if (frame.contentWindow.location.origin === location.origin) {
      capture(frame.contentWindow);
      return;
    }
  } catch {
    // Cross-origin access is intentionally blocked by the browser.
  }

  status("外部サイト：連携待ち", "waiting");
  $("#connection-help").hidden = false;
  try {
    frame.contentWindow.postMessage({ type: "web-debugger:connect", token }, "*");
  } catch {
    status("外部サイトへ接続できません", "warning");
  }

  bridgeTimer = setTimeout(() => {
    if (!bridgeConnected) {
      status("連携未確認（コード未設置・埋め込み制限の可能性）", "warning");
    }
  }, 5000);
});

window.addEventListener("message", event => {
  if (!isValidBridgeEvent(event, frame.contentWindow, bridgeOrigin || null, token)) return;

  if (event.data.type === "web-debugger:ready") {
    bridgeOrigin = event.origin;
    bridgeConnected = true;
    clearBridgeTimer();
    status("外部サイトと接続済み", "connected");
    add("info", "外部サイトの連携コードに接続", "debugger");
    return;
  }

  const payload = normalizeBridgePayload(event.data.payload);
  if (payload) add(payload.level, payload.message, payload.source, payload.time);
});

$("#url-form").addEventListener("submit", event => {
  event.preventDefault();

  let url;
  try {
    url = normalizeTargetUrl($("#target-url").value);
  } catch (error) {
    status(error.message, "error");
    $("#target-url").focus();
    return;
  }

  clearBridgeTimer();
  bridgeConnected = false;
  bridgeOrigin = "";
  token = "";
  activeFrame = null;

  if (!$("#preserve-logs").checked) logs.splice(0);
  render();
  status("ページを読み込み中", "loading");
  $("#connection-help").hidden = true;
  frame.hidden = false;
  frame.src = url;
  $("#preview-empty").hidden = true;
  $("#target-url").value = url;
  $("#open-external").href = url;
  $("#open-external").hidden = false;
});

$("#log-search").addEventListener("input", render);

document.querySelectorAll("[data-level-filter]").forEach(button => {
  button.addEventListener("click", () => {
    filter = button.dataset.levelFilter;
    document.querySelectorAll("[data-level-filter]").forEach(item => {
      item.setAttribute("aria-pressed", String(item === button));
    });
    render();
  });
});

$("#clear-logs").addEventListener("click", () => {
  logs.splice(0);
  render();
});

$("#pause-logs").addEventListener("click", event => {
  paused = !paused;
  event.currentTarget.textContent = paused ? "再開" : "一時停止";
  event.currentTarget.setAttribute("aria-pressed", String(paused));
  status(paused ? "ログ取得を一時停止中" : "ログ取得中", paused ? "paused" : "connected");
});

$("#copy-logs").addEventListener("click", async () => {
  const text = logs.map(entry =>
    "[" + new Date(entry.time).toISOString() + "] [" + entry.level + "] [" +
    entry.source + "] " + entry.message
  ).join("\n");

  try {
    await navigator.clipboard.writeText(text);
    status("ログをコピーしました", "connected");
  } catch {
    status("コピーできませんでした", "warning");
  }
});

$("#copy-bridge").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(snippet);
    status("連携コードをコピーしました", "connected");
  } catch {
    status("コードを選択してコピーしてください", "warning");
  }
});

$("#open-external").hidden = true;
render();

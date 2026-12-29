import {
  isValidBridgeEvent,
  normalizeBridgePayload,
  normalizeTargetUrl,
  serializeConsoleArgs
} from "./debug-core.js";
import { installInstrumentation } from "./instrumentation.js";

const $ = selector => document.querySelector(selector);
const frame = $("#preview-frame");
const previewMessage = $("#preview-empty p");
const logs = [];
const consoleLevels = ["log", "info", "warn", "error", "debug", "trace"];
const appUrl = new URL("./", location.href).href;
const attachToken = new URL(location.href).searchParams.get("attach");

let token = attachToken || "";
let bridgeOrigin = "";
let paused = false;
let filter = "all";
let activeFrame = null;
let bridgeTimer = 0;
let attachTimer = 0;
let attachAttempts = 0;
let bridgeConnected = false;
let attachMode = Boolean(attachToken);
let renderPending = false;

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
    if (
      event.source !== dashboard ||
      event.origin !== appOrigin ||
      !event.data ||
      event.data.type !== "web-debugger:connect" ||
      event.data.token !== session
    ) return;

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

  if (!dashboard) {
    removeEventListener("message", onMessage);
    alert("新しいタブを開けませんでした。ポップアップを許可してから、もう一度実行してください。");
    return;
  }

  window.__pagePortholeBookmarkletActive = true;
  const installed = installer(window, (level, args, source, time) => {
    post({
      level,
      message: Array.from(args || [], stringify).join(" "),
      source: source || "console",
      time: Number.isFinite(time) ? time : Date.now()
    });
  });

  if (!installed) {
    alert("このページにはすでに計測コードが入っています。既存のPagePortholeタブを確認してください。");
  }
}

const bookmarklet = "javascript:(" + bookmarkletBootstrap.toString() + ")(" +
  JSON.stringify(appUrl) + "," + installInstrumentation.toString() + ")";

const bridgeSnippet = [
  "(()=>{",
  'const P="web-debugger:";let token=null,origin=null,dropped=0;const queue=[];',
  'const stringify=value=>{if(value instanceof Error)return value.name+": "+value.message+(value.stack?"\\n"+value.stack:"");if(value&&typeof value==="object"&&typeof value.nodeType==="number")return typeof value.outerHTML==="string"?value.outerHTML.slice(0,12000):"<"+String(value.tagName||value.nodeName||"node").toLowerCase()+">";if(typeof value==="function")return value.toString();try{const result=typeof value==="string"?value:JSON.stringify(value);return result===undefined?String(value):result}catch{return Object.prototype.toString.call(value)}};',
  'const emit=(level,args,source,time)=>{const payload={level,message:Array.from(args||[],stringify).join(" "),source:source||"console",time:Number.isFinite(time)?time:Date.now()};if(!token){if(queue.length<500)queue.push(payload);else dropped++;return}parent.postMessage({type:P+"log",token,payload},origin)};',
  'addEventListener("message",event=>{if(event.source!==parent||!event.data)return;if(event.data.type===P+"execute"){if(!token||event.data.token!==token||!origin||event.origin!==origin)return;const code=typeof event.data.code==="string"?event.data.code:"";if(!code||code.length>10000){emit("error",["実行コードが空か、長すぎます（最大10000文字）"],"command:error");return}try{Promise.resolve(window.eval(code)).then(value=>emit("log",[value],"command:result"),error=>emit("error",[error],"command:error"))}catch(error){emit("error",[error],"command:error")}return}if(event.data.type!==P+"connect"||typeof event.data.token!=="string")return;token=event.data.token;origin=event.origin;parent.postMessage({type:P+"ready",token},origin);queue.splice(0).forEach(payload=>parent.postMessage({type:P+"log",token,payload},origin));if(dropped)parent.postMessage({type:P+"log",token,payload:{level:"warn",message:"連携開始前に"+dropped+"件のログを破棄しました（待機上限500件）",source:"bridge",time:Date.now()}},origin);dropped=0});',
  "const install=" + installInstrumentation.toString() + ";",
  'install(window,emit);',
  "})();"
].join("\n");

$("#bridge-code").textContent = bridgeSnippet;

function status(message, state = "idle") {
  $("#connection-status").textContent = message;
  $("#status-dot").dataset.state = state;
}

function render() {
  const query = $("#log-search").value.toLowerCase();
  const rows = logs.filter(entry => {
    const levelMatches = filter === "all" ||
      (filter === "network" ? entry.source.startsWith("network:") :
        filter === "errors" ? entry.level === "error" :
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
  if (logs.length > 2000) logs.shift();
  scheduleRender();
}

function clearBridgeTimer() {
  if (bridgeTimer) clearTimeout(bridgeTimer);
  bridgeTimer = 0;
}

function capture(win) {
  if (activeFrame === win) return;
  activeFrame = win;

  installInstrumentation(win, (level, args, source, time) => {
    add(level, serializeConsoleArgs(args), source, time);
  });

  bridgeConnected = true;
  bridgeOrigin = win.location.origin;
  status(paused ? "ログ取得を一時停止中" : "同一オリジン：計測中", paused ? "paused" : "connected");
  $("#connection-help").hidden = true;
  add("info", "同一オリジン接続（ページ読込後）", "debugger");
}

function startAttachSession() {
  frame.hidden = true;
  $("#preview-empty").hidden = false;
  previewMessage.textContent = "接続先のページで計測中";
  $("#connection-help").hidden = true;

  if (!window.opener) {
    status("接続元がありません。ブックマークレットを対象ページ上で実行してください", "warning");
    return;
  }

  status("対象ページからの接続待ち", "waiting");
  attachAttempts = 0;
  attachTimer = setInterval(() => {
    if (bridgeConnected || attachAttempts >= 40 || !window.opener) {
      clearInterval(attachTimer);
      attachTimer = 0;
      if (!bridgeConnected) status("接続できません（ポップアップ・COOP等の可能性）", "warning");
      return;
    }
    try {
      window.opener.postMessage({ type: "web-debugger:connect", token }, "*");
      attachAttempts++;
    } catch {
      clearInterval(attachTimer);
      attachTimer = 0;
      status("接続元にアクセスできません", "warning");
    }
  }, 250);
}

frame.addEventListener("load", () => {
  if (attachMode) return;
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
  const expectedWindow = attachMode ? window.opener : frame.contentWindow;
  if (!isValidBridgeEvent(event, expectedWindow, bridgeOrigin || null, token)) return;

  if (event.data.type === "web-debugger:ready") {
    bridgeOrigin = event.origin;
    bridgeConnected = true;
    clearBridgeTimer();
    if (attachTimer) clearInterval(attachTimer);
    attachTimer = 0;

    const meta = event.data.meta;
    if (attachMode && meta && typeof meta.url === "string") {
      try {
        const target = new URL(meta.url);
        if (["http:", "https:"].includes(target.protocol)) {
          status("接続中：" + target.hostname, "connected");
          previewMessage.textContent = (typeof meta.title === "string" && meta.title ? meta.title + " — " : "") + target.href;
        }
      } catch {}
    } else {
      status("外部サイトと接続済み", "connected");
    }
    add("info", attachMode ? "ブックマークレット接続" : "外部サイトの連携コードに接続", "debugger");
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

  attachMode = false;
  if (attachTimer) clearInterval(attachTimer);
  attachTimer = 0;
  if (attachToken) {
    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete("attach");
    history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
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

$("#command-form").addEventListener("submit", event => {
  event.preventDefault();
  const code = $("#command-input").value.trim();
  if (!code) return;
  if (code.length > 10000) {
    status("実行コードは10000文字以内にしてください", "warning");
    return;
  }
  $("#command-input").value = "";
  add("log", "> " + code, "command");

  if (!attachMode && activeFrame) {
    try {
      Promise.resolve(activeFrame.eval(code)).then(
        value => add("log", serializeConsoleArgs([value]), "command:result"),
        error => add("error", serializeConsoleArgs([error]), "command:error")
      );
    } catch (error) {
      add("error", serializeConsoleArgs([error]), "command:error");
    }
    return;
  }

  const targetWindow = attachMode ? window.opener : frame.contentWindow;
  if (!bridgeConnected || !targetWindow || !bridgeOrigin) {
    status("対象ページと接続していません", "warning");
    return;
  }
  try {
    targetWindow.postMessage({ type: "web-debugger:execute", token, code }, bridgeOrigin);
  } catch {
    status("対象ページへ送信できませんでした", "warning");
  }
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
    await navigator.clipboard.writeText(bridgeSnippet);
    status("連携コードをコピーしました", "connected");
  } catch {
    status("コードを選択してコピーしてください", "warning");
  }
});

$("#copy-bookmarklet").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(bookmarklet);
    status("ブックマークレットをコピーしました", "connected");
  } catch {
    status("コードを選択してコピーしてください", "warning");
  }
});

$("#open-external").hidden = true;
render();
if (attachMode) startAttachSession();

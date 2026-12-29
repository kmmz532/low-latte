const BRIDGE_LEVELS = new Set(["log", "info", "warn", "error", "debug", "trace"]);

export function normalizeTargetUrl(value) {
  const input = String(value ?? "").trim();
  if (!input) throw new TypeError("URLを入力してください。");

  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(input) ? input : "https://" + input;
  let url;
  try {
    url = new URL(candidate);
  } catch {
    throw new TypeError("有効なURLを入力してください。");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new TypeError("HTTPまたはHTTPSのURLだけを表示できます。");
  }
  if (!url.hostname) throw new TypeError("ホスト名がありません。");
  return url.href;
}

export function serializeConsoleArgs(args) {
  return Array.from(args || [], value => {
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
      const serialized = JSON.stringify(value);
      return serialized === undefined ? String(value) : serialized;
    } catch {
      try {
        return Object.prototype.toString.call(value);
      } catch {
        return "[Unserializable]";
      }
    }
  }).join(" ");
}

export function normalizeBridgePayload(payload, now = Date.now()) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  if (!BRIDGE_LEVELS.has(payload.level) || typeof payload.message !== "string") return null;

  const message = payload.message.length > 20000
    ? payload.message.slice(0, 20000) + "… [省略]"
    : payload.message;

  return {
    level: payload.level,
    message,
    source: typeof payload.source === "string" ? payload.source.slice(0, 120) : "bridge",
    time: Number.isFinite(payload.time) ? payload.time : now
  };
}

export function isValidBridgeEvent(event, expectedWindow, expectedOrigin, expectedToken) {
  if (
    !event ||
    event.source !== expectedWindow ||
    typeof event.origin !== "string" ||
    event.origin === "null" ||
    !event.data ||
    event.data.token !== expectedToken
  ) {
    return false;
  }

  let senderUrl;
  try {
    senderUrl = new URL(event.origin);
  } catch {
    return false;
  }
  if (!["http:", "https:"].includes(senderUrl.protocol)) return false;
  if (expectedOrigin && event.origin !== expectedOrigin) return false;

  if (event.data.type === "web-debugger:ready") return true;
  return Boolean(expectedOrigin) &&
    event.data.type === "web-debugger:log" &&
    normalizeBridgePayload(event.data.payload) !== null;
}

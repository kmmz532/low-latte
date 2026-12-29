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
    event.origin !== expectedOrigin ||
    !event.data ||
    event.data.token !== expectedToken
  ) {
    return false;
  }

  if (event.data.type === "web-debugger:ready") return true;
  return event.data.type === "web-debugger:log" &&
    normalizeBridgePayload(event.data.payload) !== null;
}

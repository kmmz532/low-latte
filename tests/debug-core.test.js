import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidBridgeEvent,
  normalizeBridgePayload,
  normalizeTargetUrl,
  serializeConsoleArgs
} from "../src/debug-core.js";

test("normalizes URLs", () => {
  assert.equal(normalizeTargetUrl("example.com"), "https://example.com/");
  assert.equal(normalizeTargetUrl("http://localhost:3000/path"), "http://localhost:3000/path");
});

test("rejects unsafe or incomplete URLs", () => {
  assert.throws(() => normalizeTargetUrl(""), /URL/);
  assert.throws(() => normalizeTargetUrl("javascript:alert(1)"), /HTTP/);
  assert.throws(() => normalizeTargetUrl("data:text/html,x"), /HTTP/);
  assert.throws(() => normalizeTargetUrl("https://"), /有効なURL/);
});

test("serializes console values safely", () => {
  assert.equal(serializeConsoleArgs(["hello", 12, true, null]), "hello 12 true null");
  assert.match(serializeConsoleArgs([new TypeError("broken")]), /TypeError: broken/);

  const circular = {};
  circular.self = circular;
  assert.equal(serializeConsoleArgs([circular]), "[object Object]");
  assert.equal(serializeConsoleArgs([Symbol("value")]), "Symbol(value)");
});

test("normalizes bridge payloads and bounds untrusted input", () => {
  assert.deepEqual(
    normalizeBridgePayload({ level: "warn", message: "careful", source: "console", time: 123 }, 999),
    { level: "warn", message: "careful", source: "console", time: 123 }
  );
  assert.deepEqual(
    normalizeBridgePayload({ level: "log", message: "hello" }, 999),
    { level: "log", message: "hello", source: "bridge", time: 999 }
  );
  assert.equal(normalizeBridgePayload({ level: "fatal", message: "no" }), null);
  assert.equal(normalizeBridgePayload({ level: "log", message: 1 }), null);
  assert.equal(normalizeBridgePayload(null), null);

  const long = normalizeBridgePayload({ level: "log", message: "x".repeat(21000) });
  assert.equal(long.message.length, 20000 + "… [省略]".length);
});

test("validates bridge source, origin, token and message shape", () => {
  const win = {};
  const event = {
    source: win,
    origin: "https://example.com",
    data: {
      type: "web-debugger:ready",
      token: "secret"
    }
  };

  assert.equal(isValidBridgeEvent(event, win, "https://example.com", "secret"), true);
  assert.equal(isValidBridgeEvent({ ...event, origin: "https://evil.example" }, win, "https://example.com", "secret"), false);
  assert.equal(isValidBridgeEvent({ ...event, data: { ...event.data, token: "wrong" } }, win, "https://example.com", "secret"), false);
  assert.equal(isValidBridgeEvent({ ...event, source: {} }, win, "https://example.com", "secret"), false);

  const logEvent = {
    ...event,
    data: {
      type: "web-debugger:log",
      token: "secret",
      payload: { level: "error", message: "failed", source: "window", time: 1 }
    }
  };
  assert.equal(isValidBridgeEvent(logEvent, win, "https://example.com", "secret"), true);
  assert.equal(isValidBridgeEvent({
    ...logEvent,
    data: { ...logEvent.data, payload: { level: "error", message: { unsafe: true } } }
  }, win, "https://example.com", "secret"), false);
});


test("pins the actual HTTP origin after a redirected target handshakes", () => {
  const win = {};
  const ready = {
    source: win,
    origin: "https://login.example",
    data: { type: "web-debugger:ready", token: "secret" }
  };
  assert.equal(isValidBridgeEvent(ready, win, null, "secret"), true);
  assert.equal(isValidBridgeEvent({ ...ready, origin: "null" }, win, null, "secret"), false);
  assert.equal(isValidBridgeEvent({ ...ready, origin: "javascript:alert(1)" }, win, null, "secret"), false);

  const log = {
    source: win,
    origin: "https://login.example",
    data: {
      type: "web-debugger:log",
      token: "secret",
      payload: { level: "error", message: "failed", source: "window", time: 1 }
    }
  };
  assert.equal(isValidBridgeEvent(log, win, null, "secret"), false);
  assert.equal(isValidBridgeEvent(log, win, "https://login.example", "secret"), true);
  assert.equal(isValidBridgeEvent({ ...log, origin: "https://attacker.example" }, win, "https://login.example", "secret"), false);
});


test("serializes DOM nodes and functions for the mobile command console", () => {
  const node = { nodeType: 1, tagName: "DIV", outerHTML: '<div id="sample">ok</div>' };
  assert.equal(serializeConsoleArgs([node]), '<div id="sample">ok</div>');
  assert.match(serializeConsoleArgs([function sample() {}]), /function sample/);
});

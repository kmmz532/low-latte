import test from "node:test";
import assert from "node:assert/strict";
import { installInstrumentation } from "../src/instrumentation.js";

test("captures console, fetch and XHR without reading request bodies", async () => {
  const records = [];
  const listeners = new Map();
  const calls = [];
  class FakeXHR {
    constructor() {
      this.listeners = {};
      this.status = 503;
      this.statusText = "Service Unavailable";
    }
    addEventListener(type, callback) { this.listeners[type] = callback; }
    open(method, url) { this.method = method; this.url = url; }
    send() { this.listeners.loadend?.(); }
  }

  const win = {
    location: { href: "https://example.test/page" },
    performance: { now: () => 100 },
    console: {
      log: (...args) => calls.push(["log", ...args]),
      info: (...args) => calls.push(["info", ...args]),
      warn: (...args) => calls.push(["warn", ...args]),
      error: (...args) => calls.push(["error", ...args]),
      debug: (...args) => calls.push(["debug", ...args]),
      trace: (...args) => calls.push(["trace", ...args])
    },
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    fetch: async url => ({
      ok: false,
      status: 404,
      statusText: "Not Found",
      url: String(url)
    }),
    XMLHttpRequest: FakeXHR,
    history: {
      pushState() {},
      replaceState() {}
    }
  };

  assert.equal(installInstrumentation(win, (...args) => records.push(args)), true);
  win.console.error("expected failure");
  await win.fetch("/api/private", { method: "POST", body: "must-not-be-captured" });
  const xhr = new win.XMLHttpRequest();
  xhr.open("GET", "/missing");
  xhr.send();

  assert.ok(records.some(([level, args, source]) =>
    level === "error" && args.includes("expected failure") && source === "console"));
  assert.ok(records.some(([level, args, source]) =>
    level === "error" && args.includes("404 Not Found") && source === "network:fetch"));
  assert.ok(records.some(([level, args, source]) =>
    level === "error" && args.includes("503 Service Unavailable") && source === "network:xhr"));
  assert.ok(!JSON.stringify(records).includes("must-not-be-captured"));
  assert.equal(installInstrumentation(win, (...args) => records.push(args)), false);
});


test("loads pinned Eruda and opens its panels when requested", () => {
  const records = [];
  let script;
  let initializedOptions;
  let shown = false;

  const win = {
    location: { href: "https://example.test/page" },
    performance: { now: () => 100 },
    console: {},
    addEventListener() {},
    document: {
      createElement(tag) {
        assert.equal(tag, "script");
        return {};
      },
      head: {
        appendChild(element) {
          script = element;
        }
      }
    }
  };

  assert.equal(
    installInstrumentation(win, (...args) => records.push(args), { showDevtools: true }),
    true
  );
  assert.equal(script.src, "https://cdn.jsdelivr.net/npm/eruda@3.4.3");
  assert.equal(script.referrerPolicy, "no-referrer");
  assert.equal(script.async, true);

  win.eruda = {
    get: () => null,
    init(options) { initializedOptions = options; },
    show() { shown = true; }
  };
  script.onload();

  assert.equal(initializedOptions.useShadowDom, true);
  assert.equal(initializedOptions.autoScale, true);
  assert.equal(initializedOptions.defaults.displaySize, 50);
  assert.equal(shown, true);
  assert.ok(records.some(([, , source]) => source === "devtools:eruda"));
});

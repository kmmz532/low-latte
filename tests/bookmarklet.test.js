import test from "node:test";
import assert from "node:assert/strict";
import { createBookmarklet } from "../src/bookmarklet.js";
import { installInstrumentation } from "../src/instrumentation.js";

test("creates a self-contained bookmarklet with parseable serialized functions", () => {
  const code = createBookmarklet("https://kmmz.jp/low-latte/", installInstrumentation);
  assert.ok(code.startsWith("javascript:"));
  assert.match(code, /\?attach=/);
  assert.match(code, /web-debugger:execute/);
  assert.match(code, /eruda@3\.4\.3/);
  assert.match(code, /showDevtools: true/);
  assert.match(code, /PagePortholeの別タブはブロックされました/);
  assert.doesNotThrow(() => new Function(code.slice("javascript:".length)));
});

test("rejects unsafe PagePorthole URLs and missing installers", () => {
  assert.throws(() => createBookmarklet("javascript:alert(1)", installInstrumentation), /HTTP/);
  assert.throws(() => createBookmarklet("https://example.com/", null), /instrumentation/);
});

test("bookmarklet generation returns a non-empty javascript URL", () => {
  const code = createBookmarklet("https://kmmz.jp/low-latte/", installInstrumentation);
  assert.ok(code.length > 5000);
  assert.match(code, /^javascript:\S/);
  assert.ok(code.includes("https://kmmz.jp/low-latte/"));
});

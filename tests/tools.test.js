import test from 'node:test';
import assert from 'node:assert/strict';
import { executeTool, parseToolCall } from '../src/tools.js';

test('calculator evaluates arithmetic and parentheses', async () => {
  assert.deepEqual(await executeTool({ name: 'calculator', arguments: { expression: '(12 + 3) * 4' } }), { expression: '(12 + 3) * 4', value: 60 });
  assert.equal((await executeTool({ name: 'calculator', arguments: { expression: '2^3^2' } })).value, 512);
});

test('calculator rejects code, malformed expressions and division by zero', async () => {
  await assert.rejects(executeTool({ name: 'calculator', arguments: { expression: 'alert(1)' } }));
  await assert.rejects(executeTool({ name: 'calculator', arguments: { expression: '1/0' } }), /0で割る/);
  await assert.rejects(executeTool({ name: 'calculator', arguments: { expression: '1+' } }));
});

test('tool parser accepts only one registered tool call', () => {
  assert.deepEqual(parseToolCall('<tool_call>{"name":"datetime","arguments":{}}</tool_call>'), { name: 'datetime', arguments: {} });
  assert.equal(parseToolCall('<tool_call>{"name":"arbitrary","arguments":{}}</tool_call>'), null);
  assert.equal(parseToolCall('hello'), null);
  assert.equal(parseToolCall('計算します。<tool_call>{"name":"datetime","arguments":{}}</tool_call>'), null);
  assert.equal(parseToolCall('<tool_call>{"name":"datetime","arguments":{}}</tool_call><tool_call>{"name":"datetime","arguments":{}}</tool_call>'), null);
});

test('datetime tool returns local and ISO time metadata', async () => {
  const result = await executeTool({ name: 'datetime', arguments: {} });
  assert.ok(Number.isFinite(Date.parse(result.iso)));
  assert.equal(typeof result.timezone, 'string');
});

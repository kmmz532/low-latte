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

test('datetime supports weekday, date addition and date differences', async () => {
 assert.deepEqual(await executeTool({name:'datetime',arguments:{operation:'weekday',date:'2026-12-23'}}),{date:'2026-12-23',weekday:'水曜日'});
 assert.equal((await executeTool({name:'datetime',arguments:{operation:'add_days',date:'2026-12-31',amount:1}})).date,'2027-01-01');
 assert.equal((await executeTool({name:'datetime',arguments:{operation:'diff_days',date:'2026-12-20',otherDate:'2026-12-23'}})).days,3);
 await assert.rejects(executeTool({name:'datetime',arguments:{operation:'weekday',date:'2026-02-30'}}));
});
test('unit conversion supports length, mass and temperature', async () => {
 assert.equal((await executeTool({name:'unit_convert',arguments:{value:1,from:'km',to:'m'}})).result,1000);
 assert.equal((await executeTool({name:'unit_convert',arguments:{value:0,from:'c',to:'f'}})).result,32);
 assert.equal((await executeTool({name:'unit_convert',arguments:{value:1,from:'kg',to:'g'}})).result,1000);
 await assert.rejects(executeTool({name:'unit_convert',arguments:{value:1,from:'km',to:'kg'}}));
});
test('GitHub writes require explicit approval', async () => {
 await assert.rejects(executeTool({name:'github_commit_file',arguments:{owner:'x',repo:'y',path:'a.txt',content:'x',message:'update'}}),/明示的な承認/);
});

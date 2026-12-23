import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChatContext } from '../src/chat.js';

test('chat context preserves chronological order and prioritizes recent messages', () => {
  const messages = [
    { role: 'user', text: '古い発言' },
    { role: 'assistant', text: '中間の返答' },
    { role: 'user', text: '最新の質問' }
  ];
  assert.deepEqual(buildChatContext(messages, 10, 3), [
    { role: 'assistant', content: '中間の返答' },
    { role: 'user', content: '最新の質問' }
  ]);
});

test('chat context trims the oldest portion first', () => {
  assert.deepEqual(buildChatContext([
    { role: 'user', text: '古い文章' },
    { role: 'assistant', text: '最新の返答' }
  ], 5, 2), [
    { role: 'assistant', content: '最新の返答' }
  ]);
});

test('chat context handles empty and invalid limits safely', () => {
  assert.deepEqual(buildChatContext([{ role: 'user', text: '質問' }], 0, 5), []);
  assert.deepEqual(buildChatContext([{ role: 'user', text: '質問' }], 10, 0), []);
});

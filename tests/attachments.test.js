import test from 'node:test';
import assert from 'node:assert/strict';
import { getAttachmentSizeLimit, validateChatAttachments, isMobileDevice, readTextAttachment } from '../src/attachments.js';

const item = (name, size, type = 'text/plain') => ({ file: { name, size, type } });

test('添付ファイルごとのサイズ上限を判定する', () => {
  assert.equal(getAttachmentSizeLimit({ name: 'a.png', type: 'image/png' }), 8 * 1024 * 1024);
  assert.equal(getAttachmentSizeLimit({ name: 'a.pdf', type: '' }), 5 * 1024 * 1024);
  assert.equal(getAttachmentSizeLimit({ name: 'a.txt', type: 'text/plain' }), 1024 * 1024);
});

test('添付数・合計サイズ・個別サイズを検証する', () => {
  assert.equal(validateChatAttachments(Array.from({ length: 6 }, () => item('a.txt', 1))), '添付は一度に5ファイルまでです。');
  assert.equal(validateChatAttachments([item('a.txt', 11 * 1024 * 1024), item('b.txt', 10 * 1024 * 1024)]), '添付ファイルの合計は20MB以下にしてください。');
  assert.match(validateChatAttachments([item('large.pdf', 6 * 1024 * 1024, 'application/pdf')]), /5MB以下/);
  assert.equal(validateChatAttachments([item('ok.txt', 1024)]), '');
});

test('iPadOSを含むモバイル端末を判定する', () => {
  assert.equal(isMobileDevice({ userAgent: 'Mozilla/5.0 (iPhone)' }), true);
  assert.equal(isMobileDevice({ userAgent: 'Mozilla/5.0', platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(isMobileDevice({ userAgent: 'Mozilla/5.0 (Windows NT 10.0)', platform: 'Win32', maxTouchPoints: 1 }), false);
});

test('テキスト先頭のBOMを除去する', async () => {
  assert.equal(await readTextAttachment({ text: async () => '\\uFEFFhello' }), 'hello');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRetryingFetch, isDownloadNetworkError } from '../src/retrying-fetch.js';

const immediate = async () => {};

test('network errors are retried for idempotent model downloads', async () => {
  let calls = 0;
  const events = [];
  const fetchWithRetry = createRetryingFetch(async () => {
    calls += 1;
    if (calls < 3) throw new TypeError('network error');
    return new Response('model', { status: 200 });
  }, event => events.push(event), { wait: immediate });
  const response = await fetchWithRetry('https://huggingface.co/model.onnx');
  assert.equal(await response.text(), 'model');
  assert.equal(calls, 3);
  assert.equal(events.length, 2);
});

test('transient HTTP responses are retried but permanent client errors are not', async () => {
  let calls = 0;
  const fetchWithRetry = createRetryingFetch(async () => {
    calls += 1;
    return new Response('', { status: calls === 1 ? 503 : 200 });
  }, () => {}, { wait: immediate });
  assert.equal((await fetchWithRetry('/model')).status, 200);
  assert.equal(calls, 2);

  let missingCalls = 0;
  const noRetry = createRetryingFetch(async () => {
    missingCalls += 1;
    return new Response('', { status: 404 });
  }, () => {}, { wait: immediate });
  assert.equal((await noRetry('/missing')).status, 404);
  assert.equal(missingCalls, 1);
});

test('non-GET requests and aborts are not retried', async () => {
  let calls = 0;
  const fetchWithRetry = createRetryingFetch(async () => {
    calls += 1;
    throw new TypeError('network error');
  }, () => {}, { wait: immediate });
  await assert.rejects(fetchWithRetry('/upload', { method: 'POST' }), /network error/);
  assert.equal(calls, 1);

  const controller = new AbortController();
  controller.abort();
  await assert.rejects(fetchWithRetry('/model', { signal: controller.signal }), error => error.name === 'AbortError');
  assert.equal(calls, 1);
});

test('retry wrapper marks itself to avoid nested retry loops', () => {
  const first = createRetryingFetch(async () => new Response('ok'));
  const second = createRetryingFetch(first);
  assert.equal(second.__lumoRetryingFetch, true);
});


test('classifies transport failures separately from backend failures', () => {
  assert.equal(isDownloadNetworkError(new TypeError('network error')), true);
  assert.equal(isDownloadNetworkError(new TypeError('Failed to fetch')), true);
  assert.equal(isDownloadNetworkError(new Error('WebGPU device lost')), false);
  assert.equal(isDownloadNetworkError(new TypeError('Invalid model tensor')), false);
});

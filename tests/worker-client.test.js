import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkerClient } from '../src/worker-client.js';

class FakeWorker {
  terminated = false;
  postMessage(message) { this.lastMessage = message; }
  terminate() { this.terminated = true; }
  emit(data) { this.onmessage?.({ data }); }
}

const task = { id: 'chat', name: 'チャット', model: 'test-model' };

test('モデル処理フェーズ通知を呼び出し元へ転送し要求を維持する', async () => {
  const worker = new FakeWorker();
  const phases = [];
  const client = new WorkerClient({
    createWorker: () => worker,
    onMessage: message => phases.push(message.stage)
  });
  const pending = client.request('infer', task);
  worker.emit({ type: 'phase', requestId: 1, stage: 'download', status: 'モデルファイルをダウンロード中' });
  assert.deepEqual(phases, ['download']);
  assert.equal(client.pending.size, 1);
  worker.emit({ type: 'result', requestId: 1, result: 'done' });
  assert.equal(await pending, 'done');
  client.dispose();
});

test('結果メッセージで要求を完了する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const promise = client.request('infer', task, { input: 'hi' });
  worker.emit({ type: 'result', requestId: 1, result: { answer: 'hello' } });
  assert.deepEqual(await promise, { answer: 'hello' });
  assert.equal(client.pending.size, 0);
  client.dispose();
});

test('ロード要求はloadedで完了し推論要求はloaded後も待機する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const loading = client.request('load', task);
  worker.emit({ type: 'loaded', requestId: 1, device: 'wasm' });
  assert.equal((await loading).device, 'wasm');
  const inference = client.request('infer', task);
  worker.emit({ type: 'loaded', requestId: 2, device: 'wasm' });
  assert.equal(client.pending.size, 1);
  worker.emit({ type: 'result', requestId: 2, result: 42 });
  assert.equal(await inference, 42);
  client.dispose();
});

test('Worker異常終了時に全要求をrejectしてWorkerを破棄する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const first = client.request('infer', task);
  const second = client.request('infer', task);
  worker.emit({ type: 'phase', requestId: 1, stage: 'generating', status: 'AIが処理・生成しています', device: 'wasm' });
  worker.onerror({ message: 'crashed', filename: 'ai.worker.js', lineno: 12, colno: 4 });
  await assert.rejects(first, error => {
    assert.match(error.message, /crashed/);
    assert.equal(error.diagnostic.source, 'worker-client');
    assert.equal(error.diagnostic.request.lastEvent.stage, 'generating');
    assert.equal(error.diagnostic.request.task.model, 'test-model');
    assert.equal(error.diagnostic.workerEvent.filename, 'ai.worker.js');
    return true;
  });
  await assert.rejects(second, error => Boolean(error.diagnostic));
  assert.equal(worker.terminated, true);
  assert.equal(client.worker, null);
});

test('キャンセル時にWorkerと保留要求を解放する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const pending = client.request('infer', task);
  client.cancel();
  await assert.rejects(pending, error => error.name === 'AbortError');
  assert.equal(worker.terminated, true);
  assert.equal(client.pending.size, 0);
});

test('messageerror時に要求を失敗させる', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const pending = client.request('infer', task);
  worker.onmessageerror();
  await assert.rejects(pending, /データ通信/);
});

test('Worker生成に失敗した場合は要求をrejectする', async () => {
  const client = new WorkerClient({ createWorker: () => { throw new Error('worker unavailable'); } });
  await assert.rejects(client.request('infer', task), /worker unavailable/);
  assert.equal(client.pending.size, 0);
});

test('応答タイムアウト時にWorkerと全要求を解放する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker, timeoutMs: 5 });
  const pending = client.request('infer', task);
  await assert.rejects(pending, /10分間ありませんでした/);
  assert.equal(worker.terminated, true);
  assert.equal(client.pending.size, 0);
  client.dispose();
});


test('chunk通知コールバックの例外で要求を確実にrejectする', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const pending = client.request('infer', task, {}, [], () => { throw new Error('chunk callback failed'); });
  worker.emit({ type: 'chunk', requestId: 1, text: 'partial' });
  await assert.rejects(pending, /chunk callback failed/);
  assert.equal(client.pending.size, 0);
  client.dispose();
});

test('進捗通知コールバックの例外で要求を確実にrejectする', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({
    createWorker: () => worker,
    onMessage: () => { throw new Error('progress callback failed'); }
  });
  const pending = client.request('infer', task);
  worker.emit({ type: 'progress', requestId: 1, progress: 0.5 });
  await assert.rejects(pending, /progress callback failed/);
  assert.equal(client.pending.size, 0);
  client.dispose();
});

test('失敗通知コールバックが例外を投げても保留要求を解放する', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({
    createWorker: () => worker,
    onFailure: () => { throw new Error('failure callback failed'); }
  });
  const pending = client.request('infer', task);
  client.cancel();
  await assert.rejects(pending, error => error.name === 'AbortError');
  assert.equal(worker.terminated, true);
  assert.equal(client.pending.size, 0);
});

test('Workerのエラー名とエラーコードを呼び出し元へ引き継ぐ', async () => {
  const worker = new FakeWorker();
  const client = new WorkerClient({ createWorker: () => worker });
  const pending = client.request('infer', task);
  worker.emit({
    type: 'error', requestId: 1, error: '推論に失敗しました。',
    errorName: 'RuntimeError', errorCode: 139297648
  });
  await assert.rejects(pending, error => {
    assert.equal(error.name, 'RuntimeError');
    assert.equal(error.code, 139297648);
    assert.match(error.message, /推論に失敗しました/);
    return true;
  });
  assert.equal(client.pending.size, 0);
  client.dispose();
});

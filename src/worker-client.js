export class WorkerClient {
  constructor({ createWorker, onMessage = () => {}, onFailure = () => {}, timeoutMs = 10 * 60 * 1000 }) {
    this.createWorker = createWorker;
    this.onMessage = onMessage;
    this.onFailure = onFailure;
    this.timeoutMs = timeoutMs;
    this.worker = null;
    this.pending = new Map();
    this.nextId = 0;
  }

  ensureWorker() {
    if (this.worker) return this.worker;
    const worker = this.createWorker();
    worker.onmessage = event => this.handleMessage(event.data || {});
    worker.onerror = event => {
      const location = event.filename ? ` (${event.filename}:${event.lineno || 0}:${event.colno || 0})` : '';
      const error = new Error((event.message || 'AI Workerで予期しないエラーが発生しました。') + location);
      error.workerEvent = {
        type: 'error',
        message: event.message || null,
        filename: event.filename || null,
        lineno: event.lineno || null,
        colno: event.colno || null
      };
      this.fail(error, worker);
    };
    worker.onmessageerror = () => {
      const error = new Error('AI Workerとのデータ通信に失敗しました。ページを再読み込みしてお試しください。');
      error.workerEvent = { type: 'messageerror' };
      this.fail(error, worker);
    };
    this.worker = worker;
    return worker;
  }

  notify(callback, ...args) {
    try {
      callback(...args);
      return null;
    } catch (error) {
      return error instanceof Error ? error : new Error(String(error));
    }
  }

  handleMessage(message) {
    if (message.type === 'unloaded') {
      this.notify(this.onMessage, message, null);
      return;
    }
    const pending = this.pending.get(message.requestId);
    if (!pending) return;
    if (message.type === 'runtime-log') {
      pending.runtimeLogs ||= [];
      pending.runtimeLogs.push(message.entry);
      if (pending.runtimeLogs.length > 80) pending.runtimeLogs.shift();
      return;
    }
    pending.lastEvent = {
      type: message.type,
      stage: message.stage || null,
      status: message.status || null,
      device: message.device || null,
      progressStatus: message.progress?.status || null
    };
    if (message.type === 'chunk') {
      const error = this.notify(pending.onChunk, message.text || '');
      if (error) this.settle(message.requestId, error);
      return;
    }
    if (message.type === 'progress' || message.type === 'phase' || message.type === 'loaded') {
      const error = this.notify(this.onMessage, message, pending);
      if (error) {
        this.settle(message.requestId, error);
        return;
      }
    }
    if (message.type === 'loaded' && pending.action !== 'load') return;
    if (message.type === 'loaded' || message.type === 'result') {
      this.settle(message.requestId, null, message.type === 'loaded' ? message : message.result);
    } else if (message.type === 'error') {
      const error = new Error(message.error || 'Workerで処理に失敗しました。');
      if (message.errorName) error.name = message.errorName;
      if (message.errorCode != null) error.code = message.errorCode;
      error.diagnostic = {
        ...(message.diagnostic || {}),
        source: message.diagnostic?.source || 'ai-worker',
        request: {
          id: message.requestId,
          action: pending.action,
          task: { id: pending.task?.id || null, name: pending.task?.name || null, model: pending.task?.model || null },
          lastEvent: pending.lastEvent || null
        },
        runtimeLogs: [
          ...(Array.isArray(message.diagnostic?.runtimeLogs) ? message.diagnostic.runtimeLogs : []),
          ...(pending.runtimeLogs || [])
        ].slice(-80)
      };
      this.settle(message.requestId, error);
    }
  }

  settle(id, error, value) {
    const item = this.pending.get(id);
    if (!item) return;
    clearTimeout(item.timeoutId);
    this.pending.delete(id);
    if (error) item.reject(error);
    else item.resolve(value);
  }

  fail(error, worker = this.worker) {
    for (const [id, item] of this.pending) {
      clearTimeout(item.timeoutId);
      if (!error.diagnostic) {
        const nav = globalThis.navigator;
        error.diagnostic = {
          source: 'worker-client',
          error: { name: error.name || 'Error', message: error.message || String(error), code: error.code ?? null },
          workerEvent: error.workerEvent || null,
          runtimeLogs: item.runtimeLogs || [],
          request: {
            id,
            action: item.action,
            task: { id: item.task?.id || null, name: item.task?.name || null, model: item.task?.model || null },
            lastEvent: item.lastEvent || null
          },
          environment: {
            userAgent: nav?.userAgent || null,
            platform: nav?.platform || null,
            maxTouchPoints: nav?.maxTouchPoints ?? null,
            hardwareConcurrency: nav?.hardwareConcurrency ?? null,
            deviceMemory: nav?.deviceMemory ?? null,
            secureContext: globalThis.isSecureContext ?? null,
            crossOriginIsolated: globalThis.crossOriginIsolated ?? null,
            webAssembly: typeof WebAssembly !== 'undefined'
          }
        };
      }
      item.reject(error);
      this.pending.delete(id);
    }
    worker?.terminate();
    if (this.worker === worker) this.worker = null;
    this.notify(this.onFailure, error);
  }

  request(action, task, data = {}, transfer = [], onChunk, preferredDevice) {
    let worker;
    try {
      worker = this.ensureWorker();
    } catch (error) {
      return Promise.reject(error);
    }
    const requestId = ++this.nextId;
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        if (!this.pending.has(requestId)) return;
        this.fail(new Error('AI処理の応答が10分間ありませんでした。モデルの読み込みやメモリ不足で停止した可能性があります。'));
      }, this.timeoutMs);
      this.pending.set(requestId, { resolve, reject, task, action, onChunk, timeoutId, lastEvent: null, runtimeLogs: [] });
      try {
        worker.postMessage({ requestId, action, task, data, preferredDevice }, transfer);
      } catch (error) {
        this.settle(requestId, error);
      }
    });
  }

  cancel(message = '処理をキャンセルしました。') {
    this.fail(new DOMException(message, 'AbortError'));
  }

  dispose() {
    if (this.worker || this.pending.size) this.cancel('画面を終了したため処理を停止しました。');
  }
}

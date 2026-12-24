import { pipeline, env, TextStreamer } from '@huggingface/transformers-v4';
import { createRetryingFetch } from './retrying-fetch.js';

// This worker owns an isolated ONNX Runtime instance. Configure the full CPU
// WASM build before the first pipeline/session is created; the WebGPU worker
// cannot switch runtime binaries after its first session has initialized.
env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = true;
if (typeof env.fetch === 'function' && !env.fetch.__lumoRetryingFetch) {
  env.fetch = createRetryingFetch(env.fetch, detail => self.postMessage({ type: 'runtime-log', entry: { at: new Date().toISOString(), type: 'model.fetch.retry', detail } }));
}
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = {
  mjs: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.mjs', self.location.href).href,
  wasm: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.wasm', self.location.href).href
};
env.backends.onnx.logLevel = 'error';

let active = false;

self.addEventListener('message', async event => {
  if (active) return;
  active = true;
  const { requestId, task, data = {}, action = 'chat' } = event.data || {};
  const send = (type, payload = {}) => self.postMessage({ requestId, type, ...payload });
  let lastProgress = null;
  try {
    send('phase', { stage: 'loading', status: 'WASM専用ランタイムを初期化しています', device: 'wasm' });
    const isLfm25 = /(?:onnx-community|LiquidAI)\/LFM2\.5-/i.test(task.model);
    const dtype = isLfm25 ? 'q4' : 'q4';
    const instance = await pipeline(task.task, task.model, {
      device: 'wasm',
      dtype,
      progress_callback: progress => {
        lastProgress = progress ? {
          status: progress.status || null,
          file: progress.file || progress.name || null,
          loaded: Number.isFinite(progress.loaded) ? progress.loaded : null,
          total: Number.isFinite(progress.total) ? progress.total : null,
          progress: Number.isFinite(progress.progress) ? progress.progress : null
        } : null;
        const stage = progress?.status === 'progress' || progress?.status === 'initiate'
          ? 'download'
          : progress?.status === 'ready' ? 'ready' : 'loading';
        send('progress', { progress, stage, device: 'wasm' });
        if (stage === 'ready') send('phase', { stage, status: 'WASMモデルの準備が完了しました', device: 'wasm' });
      }
    });
    send('loaded', { device: 'wasm' });
    if (action === 'load') return;
    send('phase', { stage: 'generating', status: 'WASMで回答を生成しています', device: 'wasm' });
    const supportsThinking = /^onnx-community\/Qwen3-/i.test(task.model);
    const thinkingMode = supportsThinking && data.thinkingMode === true;
    const generationOptions = {
      max_new_tokens: isLfm25 ? 180 : (thinkingMode ? 384 : 220),
      temperature: thinkingMode ? 0.6 : (isLfm25 ? 0.1 : 0.7),
      top_p: thinkingMode ? 0.95 : (isLfm25 ? 1 : 0.8),
      top_k: isLfm25 ? 50 : 20,
      repetition_penalty: isLfm25 ? 1.05 : 1,
      do_sample: true,
      tokenizer_encode_kwargs: supportsThinking ? { enable_thinking: thinkingMode } : undefined
    };
    let streamedText = '';
    const streamer = thinkingMode ? undefined : new TextStreamer(instance.tokenizer, {
      skip_prompt: true,
      callback_function: text => {
        streamedText += text;
        send('chunk', { text });
      }
    });
    const generated = await instance(data.messages, {
      ...generationOptions,
      ...(streamer ? { streamer } : {})
    });
    send('result', { generated });
  } catch (error) {
    send('error', {
      error: error?.message || String(error),
      errorName: error?.name || 'Error',
      diagnostic: {
        model: task?.model || null,
        phase: 'wasm-isolated-worker',
        device: 'wasm',
        lastProgress,
        dtype: 'q4',
        wasmRuntime: env.backends.onnx.wasm.wasmPaths,
        error: { name: error?.name || 'Error', message: error?.message || String(error), stack: error?.stack || null }
      }
    });
  } finally {
    self.close();
  }
});

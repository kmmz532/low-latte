import { pipeline, env, TextStreamer } from '@huggingface/transformers';
import wllamaWasmUrl from '@wllama/wllama/esm/wasm/wllama.wasm?url';
import { getDeviceProfile, getModelRuntimeAdvice, getPreferredInferenceBackend, isWebGpuShaderF16Unsupported, probeWebGpuCompute, shouldUseWasmForLfm25 } from './device-capabilities.js';
import { createRetryingFetch, isDownloadNetworkError } from './retrying-fetch.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
// ONNX Runtimeの内部ログを収集し、数値だけの例外でも原因を追えるようにする。
if (env.backends?.onnx) {
  env.backends.onnx.logLevel = 'verbose';
  env.backends.onnx.debug = true;
}

const pipelines = new Map();
const ggufPipelines = new Map();
const GGUF_CHAT_MODELS = {
  'Sido/makellm-ja-char-75m-chat': { repo: 'Sido/makellm-ja-char-75m-chat', file: 'makellm-ja-char-75m-chat.f16.gguf', context: 256, maxTokens: 96 },
  'Sido/makellm-ja-char-200m-chat': { repo: 'Sido/makellm-ja-char-200m-chat', file: 'makellm-ja-char-200m-chat.q8_0.gguf', context: 512, maxTokens: 128 },
  'Sido/makellm-ja-spm-200m-2x-8k': { repo: 'Sido/makellm-ja-spm-200m-2x-8k', file: 'makellm-ja-spm-200m-2x-8k.q8_0.gguf', context: 8192, maxTokens: 192 }
};
let activeRequestId = null;
const workerConsole = { ...console };
function emitRuntimeLog(requestId, type, detail) {
  try {
    self.postMessage({
      type: 'runtime-log',
      requestId,
      entry: { at: new Date().toISOString(), type, detail }
    });
  } catch {}
}
function getOnnxRuntimeInfo(runtimeEnv = env, runtimeName = 'transformers-v3') {
  const onnx = runtimeEnv.backends?.onnx;
  let supportedDevices = null;
  try { supportedDevices = onnx?.getSupportedDevices?.() || null; } catch (error) {
    supportedDevices = { error: String(error) };
  }
  return {
    runtimeName,
    transformersVersion: runtimeEnv.version || null,
    onnxVersions: onnx?.versions ? { ...onnx.versions } : null,
    environmentLogLevel: runtimeEnv.logLevel ?? null,
    useBrowserCache: runtimeEnv.useBrowserCache ?? null,
    useWasmCache: runtimeEnv.useWasmCache ?? null,
    supportedDevices,
    logLevel: onnx?.logLevel || null,
    debug: onnx?.debug ?? null,
    wasmThreads: onnx?.wasm?.numThreads ?? null
  };
}
const MAX_RUNTIME_LOG_TEXT = 2400;
function normalizeRuntimeLogValue(value) {
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack || null };
  if (value == null || ['number', 'boolean'].includes(typeof value)) return value;
  if (typeof value === 'string') return value.length > MAX_RUNTIME_LOG_TEXT ? value.slice(0, MAX_RUNTIME_LOG_TEXT) + '…[truncated]' : value;
  try { return JSON.parse(JSON.stringify(value)); } catch { return String(value).slice(0, MAX_RUNTIME_LOG_TEXT); }
}
function isShaderSourceLog(args) {
  const first = args.find(value => typeof value === 'string');
  if (typeof first !== 'string') return false;
  return /^(?:@group\(|@binding\(|struct Uniforms|alias \w+_t\s*=|var<workgroup>|@compute|fn main\(|\s{2,}(?:let|var|if|for|workgroupBarrier|sum_|offset\s*=))/m.test(first)
    || first.includes('=== WebGPU Shader code');
}
for (const level of ['error', 'warn', 'info', 'debug']) {
  const original = console[level]?.bind(console) || (() => {});
  console[level] = (...args) => {
    try {
      // ORT verbose mode can print hundreds of WGSL source lines as console errors.
      // Keep operational messages and suppress shader source to preserve useful diagnostics.
      if (!isShaderSourceLog(args)) self.postMessage({
        type: 'runtime-log',
        requestId: activeRequestId,
        entry: {
          at: new Date().toISOString(),
          type: 'worker.console.' + level,
          detail: args.map(normalizeRuntimeLogValue)
        }
      });
    } catch {}
    original(...args);
  };
}
self.addEventListener('error', event => {
  try {
    self.postMessage({
      type: 'runtime-log', requestId: activeRequestId,
      entry: { at: new Date().toISOString(), type: 'worker.error', detail: {
        message: event.message || null, filename: event.filename || null,
        lineno: event.lineno || null, colno: event.colno || null
      } }
    });
  } catch {}
});
self.addEventListener('unhandledrejection', event => {
  try {
    const reason = event.reason;
    self.postMessage({
      type: 'runtime-log', requestId: activeRequestId,
      entry: { at: new Date().toISOString(), type: 'worker.unhandledrejection', detail:
        reason instanceof Error ? { name: reason.name, message: reason.message, stack: reason.stack || null } : { type: typeof reason, value: String(reason) } }
    });
  } catch {}
});
const DEVICE_PROFILE = getDeviceProfile(self.navigator || {});
const isMobile = DEVICE_PROFILE.isMobile;
const MAX_CACHED_PIPELINES = DEVICE_PROFILE.maxCachedPipelines;
let webGpuProbePromise;
let latestWebGpuProbe = null;
const webGpuModelFailures = new Set();

async function getWebGpuProbe() {
  if (!webGpuProbePromise) webGpuProbePromise = probeWebGpuCompute(self.navigator || {});
  latestWebGpuProbe = await webGpuProbePromise;
  return latestWebGpuProbe;
}

function describeRuntimeError(error, depth = 0) {
  if (error == null) return null;
  const type = typeof error;
  if (type !== 'object' && type !== 'function') {
    return {
      thrownType: type,
      value: error,
      name: type,
      message: String(error),
      code: null,
      cause: null,
      stack: null,
      ownProperties: []
    };
  }
  let ownProperties = [];
  try {
    ownProperties = Object.getOwnPropertyNames(error).slice(0, 30).map(key => {
      let value;
      try { value = error[key]; } catch { value = '[unreadable]'; }
      if (value == null || ['string', 'number', 'boolean'].includes(typeof value)) return { key, value };
      if (value instanceof Error) return { key, value: { name: value.name, message: value.message } };
      return { key, valueType: typeof value, constructor: value?.constructor?.name || null };
    });
  } catch {}
  return {
    thrownType: type,
    constructor: error.constructor?.name || null,
    name: error.name || 'Error',
    message: error.message || String(error),
    code: error.code ?? error.errno ?? null,
    cause: depth < 2 && error.cause != null ? describeRuntimeError(error.cause, depth + 1) : null,
    stack: typeof error.stack === 'string' ? error.stack.split('\n').slice(0, 16).join('\n') : null,
    ownProperties
  };
}

function createModelLoadError(task, webgpuError, wasmError, phase, loadContext = {}, attemptedBackends, runtimeEnv = env, runtimeName = 'transformers-v3') {
  const runtimeInfo = getOnnxRuntimeInfo(runtimeEnv, runtimeName);
  const diagnostic = {
    model: task.model,
    task: task.id,
    phase,
    loadContext,
    attemptedBackends: attemptedBackends || (webgpuError ? ['webgpu', 'wasm'] : ['wasm']),
    webgpu: describeRuntimeError(webgpuError),
    wasm: describeRuntimeError(wasmError),
    userAgent: self.navigator?.userAgent || 'unknown',
    environment: {
      runtime: runtimeInfo,
      platform: self.navigator?.platform || 'unknown',
      maxTouchPoints: self.navigator?.maxTouchPoints ?? null,
      hardwareConcurrency: self.navigator?.hardwareConcurrency ?? null,
      deviceMemory: self.navigator?.deviceMemory ?? null,
      deviceProfile: DEVICE_PROFILE,
      webGpuProbe: latestWebGpuProbe,
      secureContext: self.isSecureContext ?? null,
      crossOriginIsolated: self.crossOriginIsolated ?? null,
      webAssembly: typeof WebAssembly !== 'undefined',
      webgpuAvailable: Boolean(self.navigator?.gpu),
      wasmRuntime: {
        mjs: runtimeEnv.backends?.onnx?.wasm?.wasmPaths?.mjs || null,
        wasm: runtimeEnv.backends?.onnx?.wasm?.wasmPaths?.wasm || null,
        numThreads: runtimeEnv.backends?.onnx?.wasm?.numThreads ?? null
      },
      online: self.navigator?.onLine ?? null
    }
  };
  const missingModelFileError = [webgpuError, wasmError].filter(Boolean).find(error =>
    /Could not locate file:/i.test(String(error?.message || error))
  );
  if (missingModelFileError) {
    const match = String(missingModelFileError.message || missingModelFileError).match(/\/([^/\\"?]+)(?:["?]|$)/);
    const missingFile = match?.[1] || 'モデル設定ファイル';
    diagnostic.failure = {
      category: 'model-file-missing',
      stage: 'モデルファイルの確認',
      summary: `モデル配布元に必要なファイル（${missingFile}）がありません。別のモデルを選んでください。`,
      file: missingFile,
      backendFallbackUseful: false,
      certainty: '配布元からファイルが見つからないことを確認'
    };
  }
  const downloadNetworkError = [webgpuError, wasmError].find(isDownloadNetworkError);
  if (downloadNetworkError && phase === 'download' && loadContext.lastProgress?.status !== 'done') {
    const progress = loadContext.lastProgress;
    diagnostic.failure = {
      category: 'model-download-network',
      stage: 'モデルファイルのダウンロード',
      summary: 'モデルファイルの取得中にネットワーク接続が切断されました。WebGPU/WASMの演算処理ではありません。',
      file: progress?.file || null,
      loadedBytes: progress?.loaded ?? null,
      totalBytes: progress?.total ?? null,
      progressPercent: progress?.progress ?? null,
      backendFallbackUseful: false,
      certainty: 'ダウンロード中の通信エラー'
    };
  }
  const missingGatherBlockKernel = [webgpuError, wasmError].filter(Boolean).find(error =>
    /Could not find an implementation for GatherBlockQuantized\(1\)/i.test(String(error?.message || error))
  );
  if (missingGatherBlockKernel && phase === 'loading') {
    diagnostic.failure = {
      category: 'onnx-runtime-missing-gather-block-quantized-kernel',
      stage: 'ONNXセッション生成',
      operator: 'com.microsoft.GatherBlockQuantized',
      summary: 'WebGPU向けONNX RuntimeビルドにCPU側のGatherBlockQuantizedカーネルが含まれていません。CPU推論は通常WASM専用ビルドへ分離して実行する必要があります。',
      likelyCauses: [
        'WebGPU版ONNX Runtimeのreduced operator buildでCPUカーネル登録が欠落',
        'WebGPU用とWASM用のONNX Runtimeバンドルが同じWorker内で共有されている'
      ],
      isolatedWasmFallback: true,
      certainty: 'エラー本文で演算子実装の欠落を確認'
    };
  }
  const isNumericRuntimeFailure = [webgpuError, wasmError].filter(Boolean).some(error =>
    typeof error === 'number' || (typeof error?.message === 'string' && /^\d+$/.test(error.message))
  );
  if (isNumericRuntimeFailure && phase === 'loading') {
    diagnostic.failure = {
      category: 'onnx-model-session-create',
      stage: 'モデルファイル取得後のONNXセッション生成',
      summary: 'モデルファイル取得後、ONNX Runtimeがモデルのセッション生成中に数値例外を返しました。数値だけでは内部原因を特定できません。',
      likelyCauses: [
        'ONNXモデルの演算子・opsetとブラウザ用ONNX Runtimeの互換性',
        '量子化形式と実行プロバイダーの組み合わせ',
        '端末のメモリ確保制限'
      ],
      networkDownloadCompleted: loadContext.lastProgress?.status === 'done',
      crossOriginIsolation: self.crossOriginIsolated === true,
      wasmThreads: runtimeEnv.backends?.onnx?.wasm?.numThreads ?? null,
      certainty: '原因未確定'
    };
  }
  const summary = error => error
    ? (error.name || 'Error') + ': ' + (error.message || String(error)) + (error.code != null ? ' (code: ' + error.code + ')' : '')
    : 'not attempted';
  // 画面には短い要約だけを返し、詳細な例外・スタックは diagnostic に保持する。
  const message = diagnostic.failure?.summary || 'モデルを読み込めませんでした。技術的な診断情報を確認してください。';
  const result = new Error(message);
  result.code = wasmError?.code ?? webgpuError?.code ?? null;
  result.diagnostic = diagnostic;
  return result;
}
if (env.backends?.onnx?.wasm) {
  // ONNX RuntimeのWASMランタイムを同一オリジンから読み込み、CDN障害を回避する。
  env.backends.onnx.wasm.wasmPaths = {
    mjs: new URL('../onnx-runtime/ort-wasm-simd-threaded.jsep.mjs', self.location.href).href,
    wasm: new URL('../onnx-runtime/ort-wasm-simd-threaded.jsep.wasm', self.location.href).href
  };
  if (isMobile) env.backends.onnx.wasm.numThreads = 1;
}

async function getWllamaPipeline(task, requestId) {
  const key = task.id + ':' + task.model;
  if (ggufPipelines.has(key)) return ggufPipelines.get(key);
  const model = GGUF_CHAT_MODELS[task.model];
  if (!model) throw new Error('未対応のGGUFモデルです: ' + task.model);
  while (pipelines.size + ggufPipelines.size >= MAX_CACHED_PIPELINES) {
    if (ggufPipelines.size) {
      const oldest = ggufPipelines.keys().next().value;
      const entry = ggufPipelines.get(oldest);
      ggufPipelines.delete(oldest);
      try { await entry.instance.exit(); } catch {}
      self.postMessage({ type: 'unloaded', pipelineKey: oldest });
    } else {
      await disposePipeline(pipelines.keys().next().value);
    }
  }
  emitGgufPhase(requestId, 'loading', 'GGUFランタイムを初期化しています');
  const { Wllama } = await import('@wllama/wllama');
  const instance = new Wllama({ default: wllamaWasmUrl });
  const contextSize = DEVICE_PROFILE.isMobile ? Math.min(model.context, 4096) : model.context;
  try {
    await instance.loadModelFromHF({ repo: model.repo, file: model.file }, {
      n_threads: DEVICE_PROFILE.isMobile ? 1 : undefined,
      n_ctx: contextSize,
      progressCallback: progress => {
        const loaded = Number.isFinite(progress?.loaded) ? progress.loaded : 0;
        const total = Number.isFinite(progress?.total) ? progress.total : 0;
        self.postMessage({ requestId, type: 'progress', stage: 'download', device: 'wllama', progress: { status: 'progress', file: model.file, loaded, total, progress: total > 0 ? loaded / total * 100 : null } });
        emitGgufPhase(requestId, 'download', total > 0 ? 'GGUFモデルをダウンロード中（' + Math.round(loaded / total * 100) + '%）' : 'GGUFモデルをダウンロード中');
      }
    });
    const info = await instance.getLoadedContextInfo();
    if (info && info.has_chat === false) throw new Error('このGGUFモデルにチャット用テンプレートがありません。');
    const entry = { instance, contextSize, info };
    ggufPipelines.set(key, entry);
    emitRuntimeLog(requestId, 'gguf.runtime.ready', { model: task.model, runtime: 'wllama/llama.cpp', contextSize, webgpuAvailable: Boolean(instance.isSupportWebGPU?.()), architecture: info?.metadata?.general?.architecture || null });
    return entry;
  } catch (error) {
    try { await instance.exit(); } catch {}
    throw error;
  }
}

function emitGgufPhase(requestId, stage, status) {
  self.postMessage({ requestId, type: 'phase', stage, status, device: 'wllama' });
}

async function handleGgufChat(task, data, requestId, action) {
  const key = task.id + ':' + task.model;
  const entry = await getWllamaPipeline(task, requestId);
  self.postMessage({ requestId, type: 'loaded', device: 'wllama', pipelineKey: key });
  if (action === 'load') return;
  emitGgufPhase(requestId, 'generating', 'GGUFモデルで日本語を生成しています');
  let answer = '';
  const messages = (Array.isArray(data.messages) ? data.messages : []).map(message => ({ role: message.role, content: typeof message.content === 'string' ? message.content : String(message.content ?? '') }));
  await entry.instance.createChatCompletion({
    messages,
    max_tokens: Math.min(GGUF_CHAT_MODELS[task.model].maxTokens, Math.max(32, entry.contextSize - 64)),
    temperature: 0.7,
    top_p: 0.85,
    top_k: 30,
    stream: true,
    onData: chunk => {
      const choice = chunk?.choices?.[0];
      const text = choice?.delta?.content ?? choice?.text ?? '';
      if (text) { answer += text; self.postMessage({ requestId, type: 'chunk', text }); }
    }
  });
  self.postMessage({ requestId, type: 'result', result: { answer: answer.trim(), thinking: '' } });
}
async function disposePipeline(key) {
  const entry = pipelines.get(key);
  if (!entry) return;
  pipelines.delete(key);
  try {
    await entry.instance.dispose();
  } finally {
    self.postMessage({ type: 'unloaded', pipelineKey: key });
  }
}

async function getPipeline(task, requestId, preferredDevice) {
  const emitPhase = (stage, status, extra = {}) => self.postMessage({ requestId, type: 'phase', stage, status, ...extra });
  const key = task.id + ':' + task.model;
  if (pipelines.has(key)) {
    const cached = pipelines.get(key);
    pipelines.delete(key);
    pipelines.set(key, cached);
    return cached;
  }
  const autoBackendSelection = !preferredDevice || preferredDevice === 'auto';
  let requested = getPreferredInferenceBackend(task.model, DEVICE_PROFILE, preferredDevice || 'auto');
  const modelKey = task.id + ':' + task.model;
  const isLfm25 = /(?:onnx-community|LiquidAI)\/LFM2\.5-/i.test(task.model);
  const isLfm25Japanese = /LFM2\.5-1\.2B-JP-202606/i.test(task.model);
  if (autoBackendSelection && requested === 'webgpu' && webGpuModelFailures.has(modelKey)) {
    requested = 'wasm';
    emitRuntimeLog(requestId, 'device.webgpu.model-known-unstable', {
      model: task.model,
      selectedBackend: 'wasm',
      reason: 'このWorkerセッションで同じモデルのWebGPU実行が失敗済み'
    });
  }
  let webGpuProbe = null;
  if (requested === 'webgpu') {
    webGpuProbe = await getWebGpuProbe();
    emitRuntimeLog(requestId, 'device.webgpu.compute-probe', webGpuProbe);
    if (!webGpuProbe.supported) {
      if (/(?:onnx-community|LiquidAI)\/LFM2\.5-1\.2B-JP-202606/i.test(task.model)) {
        const error = new Error('この端末ではWebGPUの基本演算テストに失敗したため、日本語1.2Bモデルを実行できません。軽量モデルを選択してください。');
        error.diagnostic = {
          model: task.model,
          task: task.id,
          phase: 'preflight',
          attemptedBackends: ['webgpu-probe'],
          failure: {
            category: 'webgpu-compute-probe-failed',
            summary: webGpuProbe.reason,
            certainty: '基本的なWebGPU演算テストで失敗'
          },
          environment: { deviceProfile: DEVICE_PROFILE, webgpuProbe }
        };
        throw error;
      }
      emitRuntimeLog(requestId, 'device.webgpu.probe-fallback', {
        model: task.model,
        previousBackend: 'webgpu',
        nextBackend: 'wasm',
        reason: webGpuProbe.reason
      });
      requested = 'wasm';
    }
  }

  if (requested === 'webgpu' && webGpuProbe?.supported && shouldUseWasmForLfm25(task, webGpuProbe)) {
    if (isLfm25Japanese) {
      const error = new Error('このGPUはshader-f16に対応していません。この日本語1.2BモデルはQ4F16のWebGPU実行専用で、CPU用モデルがないため実行できません。軽量モデルを選択してください。');
      error.diagnostic = {
        model: task.model,
        task: task.id,
        phase: 'preflight',
        attemptedBackends: ['webgpu-adapter-feature-check'],
        failure: {
          category: 'webgpu-shader-f16-unavailable',
          summary: 'GPUアダプターがshader-f16を提供していません。Q4F16 WebGPUモデルを実行できず、このモデルにはWASM fallback用の量子化形式もありません。',
          requiredFeature: 'shader-f16',
          requiredBackend: 'webgpu',
          fallbackAvailable: false,
          certainty: 'GPUアダプターの機能一覧でshader-f16非対応を確認'
        },
        environment: { deviceProfile: DEVICE_PROFILE, webGpuProbe }
      };
      throw error;
    }
    emitRuntimeLog(requestId, 'device.webgpu.shader-f16-fallback', {
      model: task.model,
      requiredFeature: 'shader-f16',
      selectedBackend: 'wasm',
      fallbackDtype: 'q4',
      reason: 'GPUアダプターがshader-f16を提供していないため、FP16演算を必要としないWASM量子化モデルへ切り替え'
    });
    emitPhase('fallback', 'GPUがFP16シェーダーに非対応のためWASMへ切り替えています', {
      device: 'wasm',
      previousDevice: 'webgpu'
    });
    requested = 'wasm';
  }

  const modelAdvice = task.id === 'chat' ? getModelRuntimeAdvice(task.model, DEVICE_PROFILE) : { compatible: true, level: 'normal' };
  if (!modelAdvice.compatible) {
    const error = new Error('このモデルは端末の推定メモリ枠を超えるため、スマホでの読み込みを中止しました。軽量モデルを選択してください。');
    error.diagnostic = {
      model: task.model,
      task: task.id,
      phase: 'preflight',
      attemptedBackends: [],
      failure: {
        category: 'device-memory-budget-exceeded',
        summary: modelAdvice.reason,
        modelParametersB: modelAdvice.parametersB,
        maxRecommendedParametersB: modelAdvice.maxChatParametersB,
        certainty: 'ブラウザが公開する端末メモリ情報に基づく保守的な推定'
      },
      environment: {
        userAgent: self.navigator?.userAgent || null,
        deviceProfile: DEVICE_PROFILE,
        webgpuAvailable: Boolean(self.navigator?.gpu),
        crossOriginIsolated: self.crossOriginIsolated ?? null
      }
    };
    throw error;
  }
  emitRuntimeLog(requestId, 'device.inference-profile', {
    profile: DEVICE_PROFILE,
    model: task.model,
    modelAdvice,
    requestedBackend: requested
  });
  const MODEL_DTYPES = {
    'onnx-community/Qwen3-0.6B-ONNX': 'q4f16',
    'onnx-community/Qwen3-0.6B-DQ-ONNX': 'q4f16',
    'onnx-community/LFM2.5-350M-ONNX': 'q4f16',
    'onnx-community/llm-jp-3-150m-instruct3-ONNX': 'q4f16',
    'onnx-community/Llama-3.2-1B-Instruct-q4f16': 'q4f16'
  };
  const isPlamoTranslate = task.id === 'translate' && task.model === 'RemydreScarlet/plamo-3-translate-0.8b-onnx';
  let phase = 'ランタイム初期化';
  let lastProgress = null;
  const loadContext = {
    requestedDevice: requested,
    dtype: isPlamoTranslate ? 'q4f16' : task.id === 'chat' ? (MODEL_DTYPES[task.model] || 'q4') : 'q8',
    startedAt: Date.now()
  };
  let activeRuntimeEnv = env;
  let activeRuntimeName = 'transformers-v3';
  loadContext.attempts = [];
  const create = async device => {
    emitPhase('loading', 'ランタイムを初期化しています', { device });
    const isLlmJp150m = task.model === 'onnx-community/llm-jp-3-150m-instruct3-ONNX';
    const dtype = isPlamoTranslate
      ? 'q4f16'
      : isLfm25
        ? (device === 'wasm' && !isLfm25Japanese ? 'q4' : 'q4f16')
        : isLlmJp150m && device === 'wasm'
          ? 'q4'
          : task.id === 'chat' ? (MODEL_DTYPES[task.model] || 'q4') : 'q8';
    let runtimeEnv = env;
    let runtimeName = (isPlamoTranslate || isLfm25) ? 'transformers-v4' : 'transformers-v3';
    const attempt = { device, dtype, runtimeName, startedAt: Date.now() };
    loadContext.attempts.push(attempt);
    const options = {
      device,
      dtype,
      progress_callback: progress => {
        lastProgress = progress ? {
          status: progress.status || null,
          file: progress.file || progress.name || null,
          loaded: Number.isFinite(progress.loaded) ? progress.loaded : null,
          total: Number.isFinite(progress.total) ? progress.total : null,
          progress: Number.isFinite(progress.progress) ? progress.progress : null
        } : null;
        if (progress?.status === 'progress' || progress?.status === 'initiate') {
          phase = 'download';
          emitPhase('download', progress.status === 'progress' ? 'モデルファイルをダウンロード中' : 'モデルファイルの取得を開始しています', { device });
        } else if (progress?.status === 'done') {
          phase = 'loading';
          emitPhase('loading', 'モデルファイル取得完了・モデルを初期化中', { device });
        } else if (progress?.status === 'ready') {
          phase = 'ready';
          emitPhase('ready', 'モデルの読み込みが完了しました', { device });
        }
        self.postMessage({ requestId, type: 'progress', progress, stage: phase, device });
      }
    };
    try {
      let instance;
      if (isPlamoTranslate || isLfm25) {
        // LFM2.5はTransformers.js v4のLFM2実装・ONNX演算子対応を使う。
        // WASM fallbackではCPU向けのQ4モデルと通常WASMランタイムを組み合わせる。
        // PLaMoも既存v3とは分離してv4で実行する。
        const transformersV4 = await import('@huggingface/transformers-v4');
        runtimeEnv = transformersV4.env;
        runtimeName = 'transformers-v4';
        activeRuntimeEnv = runtimeEnv;
        activeRuntimeName = runtimeName;
        runtimeEnv.allowLocalModels = false;
        runtimeEnv.useBrowserCache = true;
        runtimeEnv.useWasmCache = true;
        if (typeof runtimeEnv.fetch === 'function' && !runtimeEnv.fetch.__lumoRetryingFetch) {
          runtimeEnv.fetch = createRetryingFetch(runtimeEnv.fetch, detail => emitRuntimeLog(requestId, 'model.fetch.retry', detail));
        }
        // v4のAsyncify WASMもCDNではなく、同梱した同一オリジン版を使う。
        if (runtimeEnv.backends?.onnx?.wasm) {
          runtimeEnv.backends.onnx.wasm.wasmPaths = {
            mjs: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href,
            wasm: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.asyncify.wasm', self.location.href).href
          };
        }
        if (runtimeEnv.backends?.onnx?.wasm && isMobile) {
          runtimeEnv.backends.onnx.wasm.numThreads = 1;
        }
        if (isLfm25 && device === 'wasm') {
          // Transformers.js v4のWebGPUビルド付属Asyncify WASMは
          // GatherBlockQuantizedのCPUカーネルを含まない。
          // 同じONNX Runtimeバージョンの通常WASMビルドへ切り替える。
          runtimeEnv.backends.onnx.wasm.wasmPaths = {
            mjs: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.mjs', self.location.href).href,
            wasm: new URL('../onnx-runtime-v4/ort-wasm-simd-threaded.wasm', self.location.href).href
          };
        }
        // WebGPU時はv4既定のAsyncifyランタイムを使用する。
        // WASM fallback時のみ、同一バージョンの通常WASMランタイムへ切り替える。
        if (transformersV4.LogLevel) runtimeEnv.logLevel = transformersV4.LogLevel.DEBUG;
        emitRuntimeLog(requestId, 'runtime.selected', {
          runtimeName,
          runtimeVersion: runtimeEnv.version || null,
          logLevel: runtimeEnv.logLevel ?? null,
          useBrowserCache: runtimeEnv.useBrowserCache ?? null,
          useWasmCache: runtimeEnv.useWasmCache ?? null,
          device,
          dtype,
          model: task.model
        });
        attempt.runtime = getOnnxRuntimeInfo(runtimeEnv, runtimeName);
        emitRuntimeLog(requestId, 'onnx.pipeline.create.start', {
          model: task.model, task: task.task, device, dtype,
          runtime: attempt.runtime
        });
        instance = await transformersV4.pipeline(
          isPlamoTranslate ? 'text-generation' : task.task,
          task.model,
          options
        );
      } else {
        attempt.runtime = getOnnxRuntimeInfo(runtimeEnv, runtimeName);
        emitRuntimeLog(requestId, 'onnx.pipeline.create.start', {
          model: task.model, task: task.task, device, dtype,
          runtime: attempt.runtime
        });
        instance = await pipeline(task.task, task.model, options);
      }
      attempt.elapsedMs = Date.now() - attempt.startedAt;
      attempt.status = 'success';
      emitRuntimeLog(requestId, 'onnx.pipeline.create.success', {
        model: task.model, device, dtype, elapsedMs: attempt.elapsedMs,
        runtime: getOnnxRuntimeInfo(runtimeEnv, runtimeName)
      });
      return instance;
    } catch (error) {
      attempt.elapsedMs = Date.now() - attempt.startedAt;
      attempt.status = 'failure';
      attempt.error = describeRuntimeError(error);
      if (device === 'webgpu' && isWebGpuDeviceLost(error)) webGpuModelFailures.add(key);
      attempt.runtime = getOnnxRuntimeInfo(runtimeEnv, runtimeName);
      emitRuntimeLog(requestId, 'onnx.pipeline.create.failure', {
        model: task.model, device, dtype, elapsedMs: attempt.elapsedMs,
        error: attempt.error, runtime: attempt.runtime
      });
      throw error;
    }
  };
  // モバイルでは新モデルを読み込む前に古いモデルを解放し、メモリの二重確保を防ぐ。
  while (pipelines.size + ggufPipelines.size >= MAX_CACHED_PIPELINES) {
    if (ggufPipelines.size) {
      const oldest = ggufPipelines.keys().next().value;
      const entry = ggufPipelines.get(oldest);
      ggufPipelines.delete(oldest);
      try { await entry.instance.exit(); } catch {}
      self.postMessage({ type: 'unloaded', pipelineKey: oldest });
    } else {
      await disposePipeline(pipelines.keys().next().value);
    }
  }
  let device = isPlamoTranslate ? 'wasm' : requested;
  if (isLfm25Japanese && device !== 'webgpu') {
    const error = new Error('この日本語1.2BモデルはQ4F16のWebGPU実行向けです。WASMでは1.2GB級の別形式が必要になるため、この端末設定では読み込みを開始しません。');
    error.diagnostic = {
      model: task.model,
      task: task.id,
      phase: 'preflight',
      attemptedBackends: [],
      failure: {
        category: 'unsupported-backend',
        summary: '選択された実行環境では、このモデルに適した量子化形式を使用できません。',
        requiredBackend: 'webgpu',
        requiredDtype: 'q4f16',
        certainty: '確定'
      },
      environment: {
        runtime: getOnnxRuntimeInfo(env, 'transformers-v3'),
        webgpuAvailable: Boolean(self.navigator?.gpu),
        crossOriginIsolated: self.crossOriginIsolated ?? null
      }
    };
    throw error;
  }
  let instance;
  try {
    instance = await create(device);
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    const webgpuError = device === 'webgpu' ? error : null;
    if (device === 'webgpu' && isDownloadNetworkError(error) && lastProgress?.status !== 'done') {
      // モデル取得中の通信エラーは実行バックエンドの問題ではない。
      // WASMへ切り替えて同じ巨大ファイルを再取得する無駄を避ける。
      throw createModelLoadError(task, webgpuError, null, 'download', {
        ...loadContext,
        failedDevice: 'download',
        lastProgress,
        elapsedMs: Date.now() - loadContext.startedAt
      }, ['webgpu-download'], activeRuntimeEnv, activeRuntimeName);
    }
    if (device === 'webgpu') {
      // LFM2.5 Q4のCPUフォールバックはWebGPU bundle内の縮小CPUカーネルに
      // 依存させず、専用WASM bundleへ引き渡す。
      if (isLfm25 && phase === 'loading' && lastProgress?.status === 'done') {
        throw createModelLoadError(task, webgpuError, null, phase, {
          ...loadContext,
          failedDevice: 'webgpu',
          lastProgress,
          elapsedMs: Date.now() - loadContext.startedAt
        }, ['webgpu'], activeRuntimeEnv, activeRuntimeName);
      }
      // WebGPU失敗時は通常モデルではWASMも試し、両方の原因を診断情報として保持する。
      device = 'wasm';
      emitPhase('fallback', 'WebGPUに失敗したためWASMへ切り替えています', { device, previousDevice: 'webgpu', error: describeRuntimeError(error) });
      if (isLfm25Japanese) {
        // 1.2B JPのQ4F16はWebGPU向け。1.2GB級のQ4F32を自動DLするCPU fallbackは行わない。
        throw createModelLoadError(task, webgpuError, null, phase, {
          ...loadContext,
          failedDevice: device,
          lastProgress,
          elapsedMs: Date.now() - loadContext.startedAt
        }, ['webgpu'], activeRuntimeEnv, activeRuntimeName);
      }
      try {
        instance = await create(device);
      } catch (wasmError) {
        throw createModelLoadError(task, webgpuError, wasmError, phase, {
          ...loadContext,
          failedDevice: device,
          lastProgress,
          elapsedMs: Date.now() - loadContext.startedAt,
          fallbackDtype: isLfm25 ? 'q4' : loadContext.dtype
        }, ['webgpu', 'wasm'], activeRuntimeEnv, activeRuntimeName);
      }
    } else if (
      device === 'wasm'
      && autoBackendSelection
      && isLfm25
      && !isLfm25Japanese
      && DEVICE_PROFILE.webgpuAvailable
      && lastProgress?.status === 'done'
    ) {
      // CPUモデルの取得とWASM初期化が完了した後のセッション生成失敗に限り、
      // 同じモデルのWebGPU向け量子化形式を試す。通信失敗時は重複DLしない。
      const wasmError = error;
      device = 'webgpu';
      emitPhase('fallback', 'WASMのモデル初期化に失敗したためWebGPUを試しています', {
        device, previousDevice: 'wasm', error: describeRuntimeError(wasmError)
      });
      try {
        instance = await create(device);
      } catch (webgpuError) {
        throw createModelLoadError(task, webgpuError, wasmError, phase, {
          ...loadContext,
          failedDevice: device,
          lastProgress,
          elapsedMs: Date.now() - loadContext.startedAt,
          fallbackDtype: 'q4f16'
        }, ['wasm', 'webgpu'], activeRuntimeEnv, activeRuntimeName);
      }
    } else {
      throw createModelLoadError(task, null, error, phase, {
        ...loadContext,
        failedDevice: device,
        lastProgress,
        elapsedMs: Date.now() - loadContext.startedAt
      }, [device], activeRuntimeEnv, activeRuntimeName);
    }
  }
  const entry = { instance, device };
  pipelines.set(key, entry);
  return entry;
}

function isWebGpuDeviceLost(error) {
  const description = describeRuntimeError(error);
  const message = [description?.message, description?.cause?.message, String(error)].filter(Boolean).join(' ');
  return /device.?is.?lost|device lost|mapAsync.*(?:lost|failed)|GPUDeviceLost/i.test(message);
}

async function disposeAfterDeviceLoss(pipelineKey) {
  const entry = pipelines.get(pipelineKey);
  pipelines.delete(pipelineKey);
  try { await entry?.instance?.dispose?.(); } catch (error) {
    emitRuntimeLog(activeRequestId, 'onnx.pipeline.dispose-after-device-loss.failure', describeRuntimeError(error));
  }
}

async function runIsolatedWasmChat(task, data, requestId, action = 'chat') {
  // This worker is built separately against onnxruntime-web/wasm, not the
  // WebGPU bundle. The latter omits the CPU GatherBlockQuantized kernel.
  const workerUrl = new URL('../ai-wasm-worker/ai-wasm.worker.js', self.location.href);
  const fallbackWorker = new Worker(workerUrl, { type: 'module' });
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      fallbackWorker.terminate();
      callback(value);
    };
    fallbackWorker.addEventListener('message', event => {
      const message = event.data || {};
      const { type, ...payload } = message;
      if (type === 'result') {
        finish(resolve, payload.generated);
        return;
      }
      if (type === 'error') {
        const error = new Error(payload.error || 'WASM専用Workerで推論できませんでした');
        error.name = payload.errorName || 'Error';
        error.diagnostic = payload.diagnostic || null;
        finish(reject, error);
        return;
      }
      self.postMessage({ requestId, ...message });
      if (type === 'loaded' && action === 'load') finish(resolve, { device: 'wasm' });
    });
    fallbackWorker.addEventListener('error', event => {
      const error = new Error(event.message || 'WASM専用Workerが異常終了しました');
      error.diagnostic = { phase: 'wasm-worker-runtime', filename: event.filename || null, lineno: event.lineno || null };
      finish(reject, error);
    }, { once: true });
    fallbackWorker.postMessage({ requestId, task, data, action });
  });
}

async function handleMessage(message) {
  const { requestId, action, task, data = {}, preferredDevice } = message;
  activeRequestId = requestId;
  try {
    if (action === 'dispose') {
      const ggufEntry = ggufPipelines.get(data.pipelineKey);
      if (ggufEntry) {
        ggufPipelines.delete(data.pipelineKey);
        await ggufEntry.instance.exit();
        self.postMessage({ type: 'unloaded', pipelineKey: data.pipelineKey });
      } else {
        await disposePipeline(data.pipelineKey);
      }
      self.postMessage({ requestId, type: 'result', result: { disposed: true } });
      return;
    }
    if (task?.id === 'chat' && GGUF_CHAT_MODELS[task.model]) {
      await handleGgufChat(task, data, requestId, action);
      return;
    }
    const isLfm25Chat = task?.id === 'chat' && /(?:onnx-community|LiquidAI)\/LFM2\.5-(?!1\.2B-JP-202606)/i.test(String(task?.model || ''));
    const requestedBackend = getPreferredInferenceBackend(task.model, DEVICE_PROFILE, preferredDevice || 'auto');
    if (isLfm25Chat && requestedBackend === 'wasm') {
      emitRuntimeLog(requestId, 'onnx.pipeline.isolated-wasm-selected', {
        model: task.model,
        reason: 'WASM専用ビルドでGatherBlockQuantizedのCPUカーネルを使用'
      });
      emitPhase('loading', 'CPU専用ONNX Runtimeでモデルを読み込んでいます', { device: 'wasm' });
      const generated = await runIsolatedWasmChat(task, data, requestId, action);
      if (action === 'load') return;
      const content = generated?.[0]?.generated_text;
      const lastMessage = Array.isArray(content) ? content.at(-1) : null;
      const rawAnswer = lastMessage?.content || String(content || '');
      self.postMessage({ requestId, type: 'result', result: { answer: rawAnswer.replace(/<\/?think>/gi, '').trim(), thinking: lastMessage?.reasoning_content || '' } });
      return;
    }
    let pipelineResult;
    try {
      pipelineResult = await getPipeline(task, requestId, preferredDevice);
    } catch (error) {
      const needsIsolatedWasm = isLfm25Chat
        && error?.diagnostic?.phase === 'loading'
        && error?.diagnostic?.loadContext?.lastProgress?.status === 'done';
      if (!needsIsolatedWasm) throw error;
      emitRuntimeLog(requestId, 'onnx.pipeline.isolated-wasm-fallback', {
        model: task.model,
        reason: error.message || String(error),
        previousBackend: 'webgpu'
      });
      emitPhase('fallback', 'WebGPU用ランタイムでの初期化に失敗したため、CPU専用ランタイムへ切り替えています', {
        device: 'wasm', previousDevice: 'webgpu'
      });
      const generated = await runIsolatedWasmChat(task, data, requestId, action);
      if (action === 'load') return;
      const content = generated?.[0]?.generated_text;
      const lastMessage = Array.isArray(content) ? content.at(-1) : null;
      const rawAnswer = lastMessage?.content || String(content || '');
      self.postMessage({ requestId, type: 'result', result: { answer: rawAnswer.replace(/<\/?think>/gi, '').trim(), thinking: lastMessage?.reasoning_content || '' } });
      return;
    }
    let { instance, device } = pipelineResult;
    const pipelineKey = task.id + ':' + task.model;
    self.postMessage({ requestId, type: 'loaded', device, pipelineKey });
    if (action === 'load') return;
    self.postMessage({ requestId, type: 'phase', stage: 'generating', status: 'AIが処理・生成しています', device });
    let result;
    if (action === 'chat') {
      const supportsThinking = /^onnx-community\/Qwen3-/i.test(task.model);
      const thinkingMode = supportsThinking && data.thinkingMode === true;
      const isLfm25 = /(?:onnx-community|LiquidAI)\/LFM2\.5-/i.test(task.model);
      const isLfm25WasmFallbackCandidate = isLfm25 && !/LFM2\.5-1\.2B-JP-202606/i.test(task.model);
      const generationOptions = {
        max_new_tokens: thinkingMode ? 384 : (isLfm25 ? 180 : 220),
        temperature: thinkingMode ? 0.6 : (isLfm25 ? 0.1 : 0.7),
        top_p: thinkingMode ? 0.95 : (isLfm25 ? 1 : 0.8),
        top_k: isLfm25 ? 50 : 20,
        repetition_penalty: isLfm25 ? 1.05 : 1,
        do_sample: true,
        tokenizer_encode_kwargs: supportsThinking ? { enable_thinking: thinkingMode } : undefined
      };
      let streamedText = '';
      let generated;
      const runChat = async (activeInstance, bufferOnly) => {
        streamedText = '';
        const streamer = thinkingMode ? undefined : new TextStreamer(activeInstance.tokenizer, {
          skip_prompt: true,
          callback_function: text => {
            streamedText += text;
            if (!bufferOnly) self.postMessage({ requestId, type: 'chunk', text });
          }
        });
        return activeInstance(data.messages, { ...generationOptions, ...(streamer ? { streamer } : {}) });
      };
      try {
        // Buffer GPU tokens until completion. If the GPU is lost, partial output is discarded
        // before retrying on WASM, preventing duplicated or mixed answers in the chat.
        generated = await runChat(instance, device === 'webgpu' && isLfm25WasmFallbackCandidate);
        if (device === 'webgpu' && isLfm25WasmFallbackCandidate && streamedText) {
          self.postMessage({ requestId, type: 'chunk', text: streamedText });
        }
      } catch (gpuError) {
        const gpuDeviceLost = isWebGpuDeviceLost(gpuError);
        const gpuF16Unsupported = isWebGpuShaderF16Unsupported(gpuError);
        if (!(device === 'webgpu' && isLfm25WasmFallbackCandidate && (gpuDeviceLost || gpuF16Unsupported))) throw gpuError;
        webGpuModelFailures.add(pipelineKey);
        const fallbackReason = gpuF16Unsupported ? 'shader-f16が利用できない' : 'GPUデバイスが失われた';
        emitRuntimeLog(requestId, gpuF16Unsupported ? 'onnx.generation.webgpu-f16-unsupported' : 'onnx.generation.webgpu-device-lost', {
          error: describeRuntimeError(gpuError),
          fallback: 'wasm',
          fallbackDtype: 'q4',
          requiredFeature: gpuF16Unsupported ? 'shader-f16' : null
        });
        self.postMessage({
          requestId,
          type: 'phase',
          stage: 'fallback',
          status: fallbackReason + 'ため、WASMへ切り替えて再試行しています',
          device: 'wasm',
          previousDevice: 'webgpu'
        });
        await disposeAfterDeviceLoss(pipelineKey);
        try {
          // A separate Worker gets a fresh ONNX Runtime singleton. The parent
          // WebGPU worker has already initialized its Asyncify runtime and cannot
          // safely swap WASM binaries after device loss.
          generated = await runIsolatedWasmChat(task, data, requestId, 'chat');
          device = 'wasm';
        } catch (wasmError) {
          const fallbackFailure = wasmError instanceof Error ? wasmError : new Error(String(wasmError));
          fallbackFailure.diagnostic = {
            ...(fallbackFailure.diagnostic || {}),
            model: task.model,
            task: task.id,
            phase: 'generating',
            attemptedBackends: ['webgpu', 'wasm'],
            webgpu: describeRuntimeError(gpuError),
            wasm: describeRuntimeError(wasmError),
            failure: {
              category: gpuF16Unsupported ? 'webgpu-shader-f16-wasm-fallback-failed' : 'webgpu-device-lost-wasm-fallback-failed',
              summary: gpuF16Unsupported
                ? 'WebGPUのshader-f16エラー後、WASMへの切り替えにも失敗しました。'
                : 'WebGPUデバイス喪失後、WASMへの切り替えにも失敗しました。',
              likelyCauses: [
                gpuF16Unsupported
                  ? 'GPUアダプターまたはONNX Runtimeがshader-f16を有効にできない'
                  : 'WebGPU側のGPUデバイス喪失（ブラウザ・GPUドライバー・GPUリソース管理）',
                'WASM側のモデル実行エラーまたは端末メモリ不足'
              ],
              certainty: gpuF16Unsupported ? 'shader-f16非対応エラーは確定、WASM側の原因は未確定' : 'WebGPUデバイス喪失は確定、WASM側の原因は未確定'
            }
          };
          throw fallbackFailure;
        }
      }
      const content = generated[0]?.generated_text;
      const lastMessage = Array.isArray(content) ? content.at(-1) : null;
      const rawAnswer = lastMessage?.content || String(content || '');
      const thinkMatch = thinkingMode ? rawAnswer.match(/<think>([\s\S]*?)<\/think>/i) : null;
      result = {
        answer: thinkMatch ? rawAnswer.replace(thinkMatch[0], '').trim() : rawAnswer.replace(/<\/?think>/gi, '').trim(),
        thinking: lastMessage?.reasoning_content || (thinkMatch ? thinkMatch[1].trim() : '')
      };
    } else if (task.id === 'image-classify' || task.id === 'image-caption') {
      const url = URL.createObjectURL(data.image);
      try { result = await instance(url); } finally { URL.revokeObjectURL(url); }
    } else if (task.id === 'audio-transcribe') {
      result = await instance(data.audio, { language: 'japanese', chunk_length_s: 30, stride_length_s: 5 });
    } else if (task.id === 'summarize') {
      result = await instance(data.input, { max_length: 130, min_length: 25 });
    } else if (task.id === 'embedding') {
      const vector = await instance(data.input, { pooling: 'mean', normalize: true });
      result = { vector: Array.from(vector.data).slice(0, 16), dimensions: vector.dims?.at(-1) || vector.data.length };
    } else if (task.id === 'translate' && task.model === 'RemydreScarlet/plamo-3-translate-0.8b-onnx') {
      const template = await instance.tokenizer.apply_chat_template(
        [{ role: 'user', content: data.input }],
        { target_lang: data.targetLanguage || 'en', add_generation_prompt: true, tokenize: false }
      );
      const prompt = String(template).replace(/^<\|plamo:bos\|>/, '');
      const generated = await instance(prompt, { max_new_tokens: 512, do_sample: false });
      const fullText = generated[0]?.generated_text || '';
      const translated = String(fullText).startsWith(prompt) ? String(fullText).slice(prompt.length) : String(fullText);
      result = { text: translated.replace(/<\|plamo:[^|]+\|>/g, '').trim() };
    } else if (task.id === 'translate' || task.id === 'sentiment') {
      result = await instance(data.input);
    } else {
      result = await instance(data.input, { max_new_tokens: 160 });
    }
    self.postMessage({ requestId, type: 'result', result });
  } catch (error) {
    const detail = error?.message || String(error);
    const code = error?.code ?? error?.cause?.code;
    self.postMessage({
      requestId,
      type: 'error',
      error: code != null ? `${detail} (code: ${code})` : detail,
      errorName: error?.name || 'Error',
      errorCode: code ?? null,
      thrownValue: error == null || ['string', 'number', 'boolean'].includes(typeof error) ? { type: typeof error, value: error } : null,
      diagnostic: error?.diagnostic || null
    });
  }
}

let queue = Promise.resolve();
self.addEventListener('message', event => {
  const message = event.data;
  queue = queue.then(() => handleMessage(message)).catch(error => {
    const detail = error?.message || String(error);
    self.postMessage({ requestId: message.requestId, type: 'error', error: detail, errorName: error?.name || 'Error', errorCode: error?.code ?? null });
  });
});

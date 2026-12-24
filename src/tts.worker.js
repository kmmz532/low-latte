import { AutoTokenizer, env } from '@huggingface/transformers';
import { IrodoriTTS } from './vendor/irodori/pipeline.mjs';

const MODEL_REVISION = 'b75a9bbf2c10e12682d37e91e0efaf6d4e54bd29';
const MODEL_ROOT = `https://huggingface.co/noguchis/irodori-tts-onnx/resolve/${MODEL_REVISION}/onnx_fp16`;
const CACHE_NAME = 'lumo-irodori-tts-fp16-b75a9bb-v1';
const COMPONENTS = [
  ['text', 'text_encoder'],
  ['speaker', 'speaker_encoder'],
  ['duration', 'duration'],
  ['dit', 'dit'],
  ['dac', 'dacvae_decoder'],
  ['enc', 'dacvae_encoder']
];

let ort = null;
let tokenizer = null;
let tts = null;
let queue = Promise.resolve();

function phase(requestId, stage, status, extra = {}) {
  self.postMessage({ requestId, type: 'phase', stage, status, device: 'webgpu', ...extra });
}

async function fetchModelFile(url, requestId, label) {
  const cache = 'caches' in self ? await self.caches.open(CACHE_NAME) : null;
  let response = cache ? await cache.match(url) : null;
  if (!response) {
    phase(requestId, 'download', `${label} をダウンロードしています`);
    const networkResponse = await fetch(url);
    if (!networkResponse.ok) throw new Error(`モデルファイル取得失敗: ${label} (HTTP ${networkResponse.status})`);
    const cacheWrite = cache ? cache.put(url, networkResponse.clone()).catch(() => {}) : Promise.resolve();
    const bytes = new Uint8Array(await networkResponse.arrayBuffer());
    await cacheWrite;
    return bytes;
  }
  phase(requestId, 'cache', `${label} をブラウザキャッシュから読み込んでいます`);
  return new Uint8Array(await response.arrayBuffer());
}

async function initialize(requestId) {
  if (tts) return tts;
  if (!self.navigator?.gpu) {
    throw new Error('Irodori-TTSにはWebGPU対応ブラウザが必要です。ChromeまたはEdgeの最新版をお試しください。');
  }
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(self.navigator.userAgent || '')) {
    throw new Error('Irodori-TTSのFP16モデルは約1.26GBあり、現在はPC向けです。スマートフォンでは端末標準の音声合成をご利用ください。');
  }
  const adapter = await self.navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('WebGPUアダプターを取得できませんでした。');
  if (!adapter.features?.has?.('shader-f16')) {
    throw new Error('このGPUはshader-f16に対応していません。Irodori-TTSのFP16モデルはこのGPUでは実行できません。端末標準の音声合成を選択してください。');
  }

  phase(requestId, 'runtime', '音声合成ランタイムを準備しています');
  ort = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/ort.webgpu.mjs');
  ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/';
  ort.env.wasm.numThreads = 1;

  const sessions = {};
  for (let i = 0; i < COMPONENTS.length; i++) {
    const [key, name] = COMPONENTS[i];
    phase(requestId, 'loading', `Irodori-TTSモデルを読み込んでいます（${i + 1}/${COMPONENTS.length}）: ${name}`);
    const [model, data] = await Promise.all([
      fetchModelFile(`${MODEL_ROOT}/${name}.onnx`, requestId, `${name}.onnx`),
      fetchModelFile(`${MODEL_ROOT}/${name}.onnx.data`, requestId, `${name}.onnx.data`)
    ]);
    sessions[key] = await ort.InferenceSession.create(model, {
      executionProviders: ['webgpu'],
      graphOptimizationLevel: 'all',
      externalData: [{ path: `${name}.onnx.data`, data }]
    });
  }

  phase(requestId, 'tokenizer', '日本語Tokenizerを準備しています');
  env.allowRemoteModels = true;
  env.allowLocalModels = false;
  tokenizer = await AutoTokenizer.from_pretrained('llm-jp/llm-jp-3-150m');
  tts = new IrodoriTTS({ ort, sessions, tokenizer });
  return tts;
}

function encodeWav(samples, sampleRate) {
  const length = samples.length;
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const write = (offset, value) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, value < 0 ? value * 32768 : value * 32767, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

async function synthesize(message) {
  const { requestId, task, data = {} } = message;
  try {
    if (task?.id !== 'audio-speech' || task?.model !== 'irodori-tts-500m-v3') {
      throw new Error('未対応の音声合成モデルです。');
    }
    const text = String(data.text || '').trim();
    const referenceAudio = data.referenceAudio;
    if (!text) throw new Error('読み上げる文章を入力してください。');
    if (text.length > 600) throw new Error('一度に合成できる文章は600文字までです。長文は分割してください。');
    if (!(referenceAudio instanceof Float32Array)) throw new Error('参照音声を読み込めませんでした。');
    if (referenceAudio.length < 48000 * 2 || referenceAudio.length > 48000 * 20) {
      throw new Error('参照音声は2〜20秒のものを使用してください。');
    }

    const model = await initialize(requestId);
    phase(requestId, 'generating', '日本語音声を合成しています');
    const result = await model.synthesize(text, referenceAudio, 48000, {
      numSteps: 16,
      seed: 0,
      onProgress: ({ step, total }) => phase(requestId, 'generating', `音声を合成しています（${step}/${total}）`, { step, total })
    });
    const blob = encodeWav(result.audio, result.sampleRate);
    self.postMessage({
      requestId,
      type: 'result',
      result: {
        kind: 'audio',
        blob,
        mimeType: 'audio/wav',
        filename: 'lumo-irodori-speech.wav',
        sampleRate: result.sampleRate,
        duration: result.audio.length / result.sampleRate
      }
    });
  } catch (error) {
    self.postMessage({
      requestId,
      type: 'error',
      error: error?.message || String(error),
      errorName: error?.name || 'Error',
      diagnostic: {
        source: 'irodori-tts-worker',
        model: task?.model || null,
        phase: 'synthesis',
        runtime: 'onnxruntime-web@1.23.0',
        webgpu: true,
        modelRevision: MODEL_REVISION
      }
    });
    if (tts) {
      for (const session of Object.values(tts.s || {})) {
        try { await session.release(); } catch {}
      }
      tts = null;
      tokenizer = null;
    }
  }
}

self.addEventListener('message', event => {
  const message = event.data || {};
  queue = queue.then(() => synthesize(message)).catch(error => {
    self.postMessage({ requestId: message.requestId, type: 'error', error: error?.message || String(error) });
  });
});

import { DiffusionPipeline, Generator, WanPipeline, AceStepPipeline, export_to_video } from '@huggingface/diffusers';
import { normalizeGenerationSeed } from './generation-utils.js';

let activePipeline = null;
let activeModelId = null;
let queue = Promise.resolve();
let currentStage = 'idle';
let lastAvailability = null;

function phase(requestId, stage, status, extra = {}) {
  currentStage = stage;
  self.postMessage({ requestId, type: 'phase', stage, status, device: 'webgpu', ...extra });
}

function progress(requestId, stage, status, extra = {}) {
  self.postMessage({ requestId, type: 'progress', stage, progress: { status, ...extra } });
}

async function disposePipeline() {
  if (!activePipeline) return;
  const current = activePipeline;
  activePipeline = null;
  activeModelId = null;
  try { await current.dispose(); } catch {}
}

function seedGenerator(seed) {
  return new Generator().manual_seed(seed);
}

async function getPipeline(task, requestId) {
  if (!self.navigator?.gpu) {
    throw new Error('画像・動画・音楽生成にはWebGPU対応ブラウザが必要です。ChromeまたはEdgeの最新版をお試しください。');
  }
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(self.navigator.userAgent || '')) {
    throw new Error('この生成モデルは数GBのGPUメモリを必要とするため、現在はPC向けです。スマートフォンではチャット・画像認識・音声認識をご利用ください。');
  }

  if (activePipeline && activeModelId === task.model) return activePipeline;
  await disposePipeline();

  const Pipeline = task.id === 'video-generate' ? WanPipeline
    : task.id === 'music-generate' ? AceStepPipeline
      : DiffusionPipeline;

  phase(requestId, 'checking', 'GPUとモデルの対応状況を確認しています');
  const availability = await Pipeline.checkAvailability(task.model);
  lastAvailability = availability || null;
  if (!availability?.ok) {
    throw new Error(availability?.reason || 'このGPUまたはブラウザは選択した生成モデルに対応していません。モデルはダウンロードしていません。');
  }

  phase(requestId, 'loading', '生成モデルを準備しています（初回は数GBのダウンロードが必要です）');
  const pipe = await Pipeline.from_pretrained(task.model, {
    device_map: 'cpu',
    progress_callback: event => {
      if (event?.phase === 'loaded') {
        progress(requestId, 'loading', 'ready', { component: event.component });
      } else if (Number.isFinite(event?.loaded) && Number.isFinite(event?.total) && event.total > 0) {
        progress(requestId, 'download', 'progress', {
          file: event.component || 'model',
          loaded: event.loaded,
          total: event.total,
          progress: event.loaded / event.total * 100
        });
      }
    }
  });
  if (typeof pipe.enable_model_cpu_offload === 'function') {
    await pipe.enable_model_cpu_offload();
  }
  activePipeline = pipe;
  activeModelId = task.model;
  return pipe;
}

async function generate(message) {
  const { requestId, task, data = {} } = message;
  try {
    if (!['image-generate', 'video-generate', 'music-generate'].includes(task?.id)) {
      throw new Error('未対応の生成タスクです。');
    }
    const prompt = String(data.prompt || '').trim();
    if (!prompt) throw new Error('生成内容を入力してください。');

    const seed = normalizeGenerationSeed(data.seed);
    const pipe = await getPipeline(task, requestId);
    phase(requestId, 'generating', '生成を開始しています');
    const progressCallback = (stage, step, total) => {
      phase(requestId, 'generating', stage === 'denoise' && Number.isFinite(step)
        ? `生成中（${step}/${total}）`
        : '生成処理中', { step: Number.isFinite(step) ? step : null, total: Number.isFinite(total) ? total : null });
    };
    let result;

    if (task.id === 'image-generate') {
      const resolution = [512, 768, 1024].includes(Number(data.resolution)) ? Number(data.resolution) : 512;
      const { images } = await pipe({
        prompt,
        height: resolution,
        width: resolution,
        num_inference_steps: 4,
        generator: seedGenerator(seed),
        progress_callback: progressCallback
      });
      if (!images?.[0]) throw new Error('画像が生成されませんでした。');
      result = {
        kind: 'image',
        blob: await images[0].toBlob(),
        mimeType: 'image/png',
        filename: 'lumo-generated-image.png',
        width: images[0].width,
        height: images[0].height,
        seed
      };
    } else if (task.id === 'video-generate') {
      const { frames } = await pipe({
        prompt,
        height: 256,
        width: 416,
        num_frames: 17,
        num_inference_steps: 30,
        guidance_scale: 5,
        generator: seedGenerator(seed),
        progress_callback: progressCallback
      });
      if (!frames?.[0]?.length) throw new Error('動画フレームが生成されませんでした。');
      result = {
        kind: 'video',
        blob: await export_to_video(frames[0], undefined, 16),
        mimeType: 'video/mp4',
        filename: 'lumo-generated-video.mp4',
        frames: frames[0].length,
        fps: 16,
        seed
      };
    } else {
      const { audios } = await pipe({
        prompt,
        lyrics: String(data.lyrics || ''),
        audio_duration: 20,
        bpm: 100,
        generator: seedGenerator(seed),
        progress_callback: progressCallback
      });
      if (!audios?.[0]) throw new Error('音楽が生成されませんでした。');
      const audioBlob = await audios[0].toBlob();
      if (!(audioBlob instanceof Blob) || audioBlob.size === 0) {
        throw new Error('音楽データをBlobへ変換できませんでした。もう一度生成してください。');
      }
      result = {
        kind: 'audio',
        blob: audioBlob,
        mimeType: 'audio/wav',
        filename: 'lumo-generated-music.wav',
        sampleRate: audios[0].sampling_rate,
        duration: audios[0].audio?.length && audios[0].sampling_rate
          ? audios[0].audio.length / audios[0].sampling_rate
          : 20,
        seed
      };
    }

    self.postMessage({ requestId, type: 'result', result });
    phase(requestId, 'complete', '生成が完了しました');
  } catch (error) {
    const technicalMessage = error?.message || String(error);
    const memoryFailure = /out of memory|memory allocation|allocation failed|buffer.{0,30}(?:limit|size)|maxBufferSize|device lost|device was lost/i.test(technicalMessage);
    const friendlyMessage = memoryFailure
      ? 'GPUメモリまたはGPUバッファの上限に達しました。画像サイズを512×512に下げ、他のGPUを使うアプリやタブを閉じて再試行してください。モデルのダウンロードが完了していても、生成時のメモリは別途必要です。'
      : technicalMessage;
    self.postMessage({
      requestId,
      type: 'error',
      error: friendlyMessage,
      errorName: error?.name || 'Error',
      errorCode: error?.code ?? null,
      diagnostic: {
        source: 'generation-worker',
        task: { id: task?.id || null, model: task?.model || null },
        stage: currentStage,
        technicalMessage,
        memoryFailure,
        availability: lastAvailability,
        environment: {
          userAgent: self.navigator?.userAgent || null,
          webgpu: Boolean(self.navigator?.gpu)
        }
      }
    });
    if (activePipeline) await disposePipeline();
    currentStage = 'idle';
  }
}

self.addEventListener('message', event => {
  const message = event.data || {};
  queue = queue.then(() => generate(message)).catch(error => {
    self.postMessage({
      requestId: message.requestId,
      type: 'error',
      error: error?.message || String(error),
      errorName: error?.name || 'Error'
    });
  });
});

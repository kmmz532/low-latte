import { pipeline, env } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

const pipelines = new Map();

async function getPipeline(task, requestId, preferredDevice) {
  const key = task.id + ':' + task.model;
  if (pipelines.has(key)) return pipelines.get(key);
  const preferred = self.navigator?.gpu ? 'webgpu' : 'wasm';
  const requested = preferredDevice || preferred;
  const create = device => pipeline(task.task, task.model, {
    device,
    dtype: task.id === 'chat' ? 'q4' : 'q8',
    progress_callback: progress => self.postMessage({ requestId, type: 'progress', progress })
  });
  let device = requested;
  let instance;
  try {
    instance = await create(device);
  } catch (error) {
    const gpuFailure = device === 'webgpu' && /webgpu|gpu|adapter|device|unsupported|not supported|not implemented/i.test(String(error?.message || error));
    if (!gpuFailure) throw error;
    device = 'wasm';
    instance = await create(device);
  }
  const entry = { instance, device };
  pipelines.set(key, entry);
  return entry;
}

async function handleMessage(message) {
  const { requestId, action, task, data = {}, preferredDevice } = message;
  try {
    const { instance, device } = await getPipeline(task, requestId, preferredDevice);
    const pipelineKey = task.id + ':' + task.model;
    self.postMessage({ requestId, type: 'loaded', device, pipelineKey });
    if (action === 'load') {
      return;
    }
    let result;
    if (action === 'chat') {
      const generated = await instance(data.messages, { max_new_tokens: 220, temperature: 0.7, do_sample: true });
      const content = generated[0]?.generated_text;
      result = { answer: Array.isArray(content) ? content.at(-1)?.content || '' : String(content || '') };
    } else if (task.id === 'image-classify' || task.id === 'image-caption') {
      const url = URL.createObjectURL(data.image);
      try { result = await instance(url); }
      finally { URL.revokeObjectURL(url); }
    } else if (task.id === 'audio-transcribe') {
      result = await instance(data.audio, { language: 'japanese', chunk_length_s: 30, stride_length_s: 5 });
    } else if (task.id === 'summarize') {
      result = await instance(data.input, { max_length: 130, min_length: 25 });
    } else if (task.id === 'embedding') {
      const vector = await instance(data.input, { pooling: 'mean', normalize: true });
      result = { vector: Array.from(vector.data).slice(0, 16), dimensions: vector.dims?.at(-1) || vector.data.length };
    } else if (task.id === 'translate' || task.id === 'sentiment') {
      result = await instance(data.input);
    } else {
      result = await instance(data.input, { max_new_tokens: 160 });
    }
    self.postMessage({ requestId, type: 'result', result });
  } catch (error) {
    self.postMessage({ requestId, type: 'error', error: error?.message || String(error) });
  }
}

let queue = Promise.resolve();
self.addEventListener('message', event => {
  const message = event.data;
  queue = queue.then(() => handleMessage(message)).catch(error => {
    self.postMessage({ requestId: message.requestId, type: 'error', error: error?.message || String(error) });
  });
});

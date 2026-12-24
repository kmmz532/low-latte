import assert from 'node:assert/strict';
import { pipeline, env } from '@huggingface/transformers-v4';

// GitHub-hosted runners do not provide WebGPU; exercise the CPU/WASM fallback.
env.backends.onnx.wasm.numThreads = 2;
env.backends.onnx.logLevel = 'error';

const model = process.env.LUMO_SMOKE_MODEL || 'onnx-community/LFM2.5-350M-ONNX';
console.log('[model-smoke] Loading ' + model + ' on WASM...');
const generator = await pipeline('text-generation', model, { device: 'wasm', dtype: 'q4' });
console.log('[model-smoke] Model loaded. Running a short Japanese prompt...');
const result = await generator([{ role: 'user', content: 'こんにちは。短く挨拶してください。' }], { max_new_tokens: 32, do_sample: false });
const generated = result?.[0]?.generated_text;
assert.ok(generated, 'Model returned no generated_text');
const answer = Array.isArray(generated) ? generated.at(-1)?.content : String(generated);
assert.ok(typeof answer === 'string' && answer.trim().length > 0, 'Model returned an empty answer');
console.log('[model-smoke] PASS');
console.log('[model-smoke] Output: ' + answer.trim().slice(-500));

import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectFiles, getModelCheckProfile } from '../scripts/model-file-rules.mjs';

test('text models require config, weights and tokenizer data but not tokenizer_config.json', () => {
  const profile = getModelCheckProfile('onnx-community/example', 'chat');
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx', 'tokenizer.json'], profile), []);
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx'], profile), ['Tokenizerデータ']);
});

test('image classification does not require tokenizer files', () => {
  const profile = getModelCheckProfile('Xenova/vit-base-patch16-224', 'image-classify');
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'onnx/model.onnx'], profile), []);
});

test('image tasks require processor metadata', () => {
  const profile = getModelCheckProfile('Xenova/vit-base-patch16-224', 'image-classify');
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx'], profile), ['preprocessor_config.json']);
});

test('Diffusers models require model_index and at least one weight file', () => {
  const profile = getModelCheckProfile('prism-ml/example', 'image-generate');
  assert.deepEqual(inspectFiles(['model_index.json', 'unet/diffusion_pytorch_model.safetensors'], profile), []);
  assert.deepEqual(inspectFiles(['model_index.json'], profile), ['モデル重み（onnx / safetensors / bin / gguf）']);
});

test('makellm requires GGUF weights rather than generic Transformers files', () => {
  const profile = getModelCheckProfile('Sido/makellm-ja-char-75m-chat', 'chat');
  assert.deepEqual(inspectFiles(['config.json', 'model.safetensors'], profile), ['GGUF重み（*.gguf）']);
  assert.deepEqual(inspectFiles(['model-q8_0.gguf'], profile), []);
});

test('image captioning requires tokenizer data as well as processor metadata', () => {
  const profile = getModelCheckProfile('Xenova/vit-gpt2-image-captioning', 'image-caption');
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'onnx/model.onnx'], profile), ['Tokenizerデータ']);
});

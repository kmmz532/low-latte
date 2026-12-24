import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectFiles, getModelCheckProfile } from '../scripts/model-file-rules.mjs';

test('image classification does not require tokenizer files', () => {
  const profile = getModelCheckProfile('Xenova/vit-base-patch16-224', 'image-classify');
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'onnx/model.onnx'], profile), []);
});

test('image classification requires its processor config and weights', () => {
  const profile = getModelCheckProfile('Xenova/resnet-50', 'image-classify');
  assert.deepEqual(inspectFiles(['config.json'], profile), [
    'preprocessor_config.json',
    'モデル重み（onnx / safetensors / bin / gguf）'
  ]);
});

test('text models require config, tokenizer data and weights but not tokenizer_config.json', () => {
  const profile = getModelCheckProfile('onnx-community/some-model', 'chat');
  assert.deepEqual(inspectFiles(['config.json', 'tokenizer.json', 'onnx/model.onnx'], profile), []);
});

test('audio models require processor config and tokenizer data', () => {
  const profile = getModelCheckProfile('Xenova/whisper-tiny', 'audio-transcribe');
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'tokenizer.json', 'onnx/model.onnx'], profile), []);
});

test('GGUF models are checked by their runtime weight format only', () => {
  const profile = getModelCheckProfile('Sido/makellm-ja-char-75m-chat', 'chat');
  assert.deepEqual(inspectFiles(['README.md', 'model.gguf'], profile), []);
});

test('Diffusers models require model index and a supported weight file', () => {
  const profile = getModelCheckProfile('prism-ml/bonsai', 'image-generate');
  assert.deepEqual(inspectFiles(['model_index.json', 'unet/diffusion_pytorch_model.safetensors'], profile), []);
});

test('Diffusers model without model index is reported missing', () => {
  const profile = getModelCheckProfile('Wan-AI/example', 'video-generate');
  assert.deepEqual(inspectFiles(['transformer/model.safetensors'], profile), ['model_index.json']);
});

test('native and unsupported placeholders are not classified as downloadable runtime models', () => {
  assert.equal(getModelCheckProfile('native-ja', 'audio-speech').format, 'transformers');
  assert.equal(getModelCheckProfile('WariHima/hourai2.5-90m-base-ja', 'chat').format, 'transformers');
});

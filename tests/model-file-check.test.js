import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectFiles } from '../scripts/check-model-files.mjs';

test('text models require config, weights and tokenizer data but not tokenizer_config.json', () => {
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx', 'tokenizer.json'], 'onnx-community/example', 'chat'), []);
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx'], 'onnx-community/example', 'chat'), [
    'Tokenizerデータ（tokenizer.json / tokenizer.model / vocab.json 等）'
  ]);
});

test('image classification does not require tokenizer files', () => {
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'onnx/model.onnx'], 'Xenova/vit-base-patch16-224', 'image-classify'), []);
});

test('image tasks require processor metadata', () => {
  assert.deepEqual(inspectFiles(['config.json', 'onnx/model.onnx'], 'Xenova/vit-base-patch16-224', 'image-classify'), [
    'preprocessor_config.json'
  ]);
});

test('Diffusers models require model_index and at least one weight file', () => {
  assert.deepEqual(inspectFiles(['model_index.json', 'unet/diffusion_pytorch_model.safetensors'], 'prism-ml/example', 'image-generate'), []);
  assert.deepEqual(inspectFiles(['model_index.json'], 'prism-ml/example', 'image-generate'), [
    'モデル重み（safetensors / bin / onnx）'
  ]);
});

test('makellm requires GGUF weights rather than generic Transformers files', () => {
  assert.deepEqual(inspectFiles(['config.json', 'model.safetensors'], 'Sido/makellm-ja-char-75m-chat', 'chat'), [
    'GGUF重み（*.gguf）'
  ]);
  assert.deepEqual(inspectFiles(['model-q8_0.gguf'], 'Sido/makellm-ja-char-75m-chat', 'chat'), []);
});

test('image captioning requires tokenizer data as well as processor metadata', () => {
  assert.deepEqual(inspectFiles(['config.json', 'preprocessor_config.json', 'onnx/model.onnx'], 'Xenova/vit-gpt2-image-captioning', 'image-caption'), [
    'Tokenizerデータ（tokenizer.json / tokenizer.model / vocab.json 等）'
  ]);
});

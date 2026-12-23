import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS, MODEL_OPTIONS, GROUPS, getModelDetails, getTaskModelDetails, getChatModelProfile } from '../src/models.js';

test('task and model catalog has unique task and model identifiers', () => {
  assert.equal(new Set(TASKS.map(task => task.id)).size, TASKS.length);
  for (const [taskId, models] of Object.entries(MODEL_OPTIONS)) {
    assert.ok(TASKS.some(task => task.id === taskId), taskId);
    assert.equal(new Set(models.map(model => model.id)).size, models.length, taskId);
  }
  assert.ok(GROUPS.includes('すべて'));
});

test('recommended mobile chat model is the Japanese-capable edge model', () => {
  assert.equal(TASKS.find(task => task.id === 'chat').model, 'onnx-community/LFM2.5-350M-ONNX');
  const model = MODEL_OPTIONS.chat.find(item => item.id === 'onnx-community/LFM2.5-350M-ONNX');
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.recommended, true);
  assert.equal(profile.experimental, false);
  assert.equal(profile.tier, '超軽量');
  assert.match(profile.description, /約255MB/);
  assert.match(profile.description, /約294MB/);
});

test('task model details provide useful information for native speech', () => {
  const details = getTaskModelDetails('native-ja', 'audio-speech');
  assert.equal(details.size, '追加DLなし');
  assert.equal(details.quant, '端末標準');
});


test('PLaMo 3 Translate is available as an experimental translation model', () => {
  const model = MODEL_OPTIONS.translate.find(item => item.id === 'RemydreScarlet/plamo-3-translate-0.8b-onnx');
  assert.ok(model);
  const details = getTaskModelDetails(model.id, 'translate');
  assert.equal(details.country, '日本');
  assert.match(details.focus, /53言語/);
});


test('LFM2.5 is a recommended Japanese-capable lightweight model', () => {
  const model = MODEL_OPTIONS.chat.find(item => item.id === 'onnx-community/LFM2.5-350M-ONNX');
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.experimental, false);
  assert.equal(profile.recommended, true);
  assert.match(profile.size, /255 MB/);
  assert.match(profile.size, /294 MB/);
});


test('official Japanese LFM2.5 1.2B ONNX model is listed with its WebGPU size', () => {
  const id = 'LiquidAI/LFM2.5-1.2B-JP-202606-ONNX';
  const model = MODEL_OPTIONS.chat.find(item => item.id === id);
  assert.ok(model);
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.recommended, true);
  assert.match(profile.size, /744 MB/);
  assert.match(profile.description, /Transformers.js v4/);
});

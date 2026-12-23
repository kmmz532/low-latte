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

test('recommended mobile chat model is marked as Japanese and lightweight', () => {
  const model = MODEL_OPTIONS.chat.find(item => item.id === 'onnx-community/Qwen3-0.6B-DQ-ONNX');
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.recommended, true);
  assert.equal(profile.tier, '軽量');
  assert.match(getModelDetails(model.id).size, /MB/);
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

\ntest('LFM2.5 is marked as experimental and does not show a misleading tiny download estimate', () => {
  const model = MODEL_OPTIONS.chat.find(item => item.id === 'onnx-community/LFM2.5-350M-ONNX');
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.experimental, true);
  assert.match(profile.size, /3\.24 GB/);
});

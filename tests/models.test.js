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

test('Diffusers.js generation tasks are catalogued with their model licenses and sizes', () => {
  const expected = [
    ['image-generate', 'prism-ml/bonsai-image-ternary-4B-mlx-2bit', '約3.9 GB', /Apache-2\.0/],
    ['video-generate', 'Wan-AI/Wan2.1-T2V-1.3B-Diffusers', '約6.7 GB', /Apache-2\.0/],
    ['music-generate', 'ACE-Music/acestep-v15-xl-turbo-diffusers', '約10.8 GB', /MIT/]
  ];
  for (const [taskId, modelId, size, license] of expected) {
    const task = TASKS.find(item => item.id === taskId);
    assert.ok(task, taskId);
    assert.equal(task.model, modelId);
    assert.ok(GROUPS.includes(task.group));
    assert.equal(MODEL_OPTIONS[taskId][0].id, modelId);
    const details = getTaskModelDetails(modelId, taskId);
    assert.equal(details.size, size);
    assert.match(details.description, license);
  }
});

test('Granite 4.0 350M is catalogued as a Japanese-capable WebGPU model', () => {
  const id = 'onnx-community/granite-4.0-350m-ONNX-web';
  const model = MODEL_OPTIONS.chat.find(item => item.id === id);
  assert.ok(model);
  const profile = getChatModelProfile(model);
  assert.equal(profile.japanese, true);
  assert.equal(profile.country, 'アメリカ');
  assert.equal(profile.developer, 'IBM');
  assert.match(profile.size, /350 MB/);
  assert.match(profile.quant, /FP16/);
  assert.match(profile.description, /Apache-2\.0/);
});

test('Japanese model metadata identifies domestic models and their size', () => {
  const japanese = getModelDetails('onnx-community/llm-jp-3-150m-instruct3-ONNX');
  assert.equal(japanese.country, '日本');
  assert.match(japanese.developer, /LLM-jp/);
  assert.match(japanese.size, /159 MB/);

  const foreign = getModelDetails('onnx-community/Qwen2.5-0.5B-Instruct');
  assert.equal(foreign.country, '中国');
  assert.match(foreign.developer, /Alibaba/);

  const speech = getTaskModelDetails('irodori-tts-500m-v3', 'audio-speech');
  assert.equal(speech.country, '日本');
  assert.match(speech.developer, /Aratako/);
  assert.match(speech.size, /1.26 GB/);
});

test('task model details provide useful information for native speech', () => {
  const details = getTaskModelDetails('native-ja', 'audio-speech');
  assert.equal(details.size, '追加DLなし');
  assert.equal(details.quant, '端末標準');
});


test('incomplete model repositories are not offered as downloadable models', () => {
  const modelIds = Object.values(MODEL_OPTIONS).flat().map(model => model.id);
  assert.ok(!modelIds.includes('RemydreScarlet/plamo-3-translate-0.8b-onnx'));
  assert.ok(!modelIds.includes('onnx-community/sarashina2.2-0.5b-instruct-v0.1-ONNX'));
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


test('Japanese lightweight model candidates are listed without replacing the default model', () => {
  const ids = MODEL_OPTIONS.chat.map(model => model.id);
  assert.ok(ids.includes('onnx-community/LFM2.5-350M-ONNX'));
  assert.ok(ids.includes('onnx-community/llm-jp-3-150m-instruct3-ONNX'));
  assert.ok(ids.includes('WariHima/hourai2.5-90m-base-ja'));
  assert.ok(ids.includes('Sido/makellm-ja-char-75m-chat'));
  assert.ok(ids.includes('Sido/makellm-ja-char-200m-chat'));
  assert.ok(ids.includes('Sido/makellm-ja-spm-200m-2x-8k'));
  const llmJp = getChatModelProfile(MODEL_OPTIONS.chat.find(model => model.id === 'onnx-community/llm-jp-3-150m-instruct3-ONNX'));
  assert.equal(llmJp.japanese, true);
  assert.match(llmJp.size, /159 MB/);
  const makellm = getChatModelProfile(MODEL_OPTIONS.chat.find(model => model.id === 'Sido/makellm-ja-spm-200m-2x-8k'));
  assert.equal(makellm.japanese, true);
  assert.match(makellm.size, /135 MB/);
});


test('Japanese experimental model cards expose country and developer information', () => {
  const ids = [
    'onnx-community/llm-jp-3-150m-instruct3-ONNX',
    'WariHima/hourai2.5-90m-base-ja',
    'Sido/makellm-ja-char-75m-chat',
    'Sido/makellm-ja-char-200m-chat',
    'Sido/makellm-ja-spm-200m-2x-8k'
  ];
  for (const id of ids) {
    const details = getModelDetails(id);
    assert.equal(details.country, '日本', id);
    assert.ok(details.developer && details.developer !== '要確認', id);
  }
  assert.match(getModelDetails('Sido/makellm-ja-char-75m-chat').developer, /内田勉/);
  assert.match(getModelDetails('WariHima/hourai2.5-90m-base-ja').developer, /WariHima/);
});

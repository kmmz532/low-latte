import { TASKS, MODEL_OPTIONS } from '../src/models.js';

const apiBase = 'https://huggingface.co/api/models/';
const modelIds = [...new Set([
  ...TASKS.map(task => task.model),
  ...Object.values(MODEL_OPTIONS).flat().map(model => model.id)
].filter(id => id && id !== 'native-ja'))].sort();

function inspectFiles(files, modelId) {
  const names = new Set(files);
  const errors = [];
  const isDiffusers = /(?:image-generate|video-generate|music-generate)/.test(
    Object.entries(MODEL_OPTIONS).find(([, models]) => models.some(model => model.id === modelId))?.[0] || ''
  );
  const hasAny = patterns => [...names].some(name => patterns.some(pattern => pattern.test(name)));

  if (isDiffusers) {
    if (!names.has('model_index.json')) errors.push('model_index.json');
    if (!hasAny([/\.safetensors$/i, /\.bin$/i, /\.onnx$/i])) errors.push('モデル重み（safetensors / bin / onnx）');
    return errors;
  }

  const isGguf = /makellm/i.test(modelId);
  if (isGguf) {
    if (!hasAny([/\.gguf$/i])) errors.push('GGUF重み（*.gguf）');
    return errors;
  }

  if (!names.has('config.json')) errors.push('config.json');
  if (!names.has('tokenizer_config.json')) errors.push('tokenizer_config.json');
  if (!hasAny([/^tokenizer\.json$/i, /^tokenizer\.model$/i, /^spiece\.model$/i, /^sentencepiece\.bpe\.model$/i, /^vocab\.json$/i])) {
    errors.push('Tokenizerデータ（tokenizer.json / tokenizer.model / vocab.json 等）');
  }
  if (!hasAny([/\.onnx$/i, /\.safetensors$/i, /\.bin$/i, /\.gguf$/i])) {
    errors.push('モデル重み（onnx / safetensors / bin / gguf）');
  }
  return errors;
}

async function inspectModel(modelId) {
  const url = apiBase + modelId + '?blobs=false';
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    response = await fetch(url, { headers: { 'user-agent': 'Lumo-Model-File-Check/1.0' } });
    if (response.status !== 429 && response.status < 500) break;
    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
  }
  if (response.status === 404) return { modelId, ok: false, errors: ['モデルリポジトリが見つかりません（404）'] };
  if (!response.ok) return { modelId, ok: false, errors: ['Hugging Face APIエラー（HTTP ' + response.status + '）'] };
  const metadata = await response.json();
  const files = (metadata.siblings || []).map(file => file.rfilename).filter(Boolean);
  if (!files.length) return { modelId, ok: false, errors: ['ファイル一覧を取得できません'] };
  const errors = inspectFiles(files, modelId);
  return { modelId, ok: errors.length === 0, errors, fileCount: files.length };
}

console.log('[model-files] Hugging Faceのファイル一覧のみを確認します。モデル本体はダウンロードしません。');
const results = [];
for (let i = 0; i < modelIds.length; i += 4) {
  const batch = modelIds.slice(i, i + 4);
  results.push(...await Promise.all(batch.map(inspectModel)));
}
for (const result of results) {
  if (result.ok) console.log('PASS ' + result.modelId + ' (' + result.fileCount + ' files)');
  else console.error('FAIL ' + result.modelId + '\n  - ' + result.errors.join('\n  - '));
}
const failed = results.filter(result => !result.ok);
console.log('[model-files] ' + (results.length - failed.length) + '/' + results.length + ' models passed.');
if (failed.length) process.exitCode = 1;

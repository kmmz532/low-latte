import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { TASKS, MODEL_OPTIONS } from '../src/models.js';

const apiBase = 'https://huggingface.co/api/models/';
const optionEntries = Object.entries(MODEL_OPTIONS).flatMap(([taskId, models]) =>
  models.map(model => ({ ...model, taskId }))
);
const modelEntries = new Map();
for (const task of TASKS) {
  if (task.model && task.model !== 'native-ja') {
    modelEntries.set(task.model, { modelId: task.model, taskId: task.id });
  }
}
for (const model of optionEntries) {
  if (model.id && model.id !== 'native-ja') {
    modelEntries.set(model.id, { modelId: model.id, taskId: model.taskId });
  }
}

const unsupportedModels = new Map([
  ['WariHima/hourai2.5-90m-base-ja', '現在のブラウザ実行経路に未対応（SafetensorsからGGUFへの変換待ち）']
]);

const modelEntriesToCheck = [...modelEntries.values()]
  .filter(({ modelId }) => !unsupportedModels.has(modelId))
  .sort((a, b) => a.modelId.localeCompare(b.modelId));

const hasAny = (names, patterns) => names.some(name => patterns.some(pattern => pattern.test(name)));
const tokenizerPatterns = [
  /^tokenizer\.json$/i, /^tokenizer\.model$/i, /^spiece\.model$/i,
  /^sentencepiece\.bpe\.model$/i, /^vocab\.json$/i, /^vocab\.txt$/i
];
const weightPatterns = [/\.onnx$/i, /\.safetensors$/i, /\.bin$/i, /\.gguf$/i];

export function inspectFiles(files, modelId, taskId) {
  const names = files.filter(Boolean);
  const errors = [];
  const isDiffusers = ['image-generate', 'video-generate', 'music-generate'].includes(taskId);

  if (isDiffusers) {
    if (!names.includes('model_index.json')) errors.push('model_index.json');
    if (!hasAny(names, weightPatterns)) errors.push('モデル重み（safetensors / bin / onnx）');
    return errors;
  }

  if (/^Sido\/makellm/i.test(modelId)) {
    if (!hasAny(names, [/\.gguf$/i])) errors.push('GGUF重み（*.gguf）');
    return errors;
  }

  if (!names.includes('config.json')) errors.push('config.json');
  if (!hasAny(names, weightPatterns)) errors.push('モデル重み（onnx / safetensors / bin）');

  const isVision = ['image-classify', 'image-caption'].includes(taskId);
  if (isVision && !names.includes('preprocessor_config.json')) {
    errors.push('preprocessor_config.json');
  }

  // 画像分類は画像プロセッサを使い、Tokenizerを必要としない。
  if (!isVision) {
    if (!hasAny(names, tokenizerPatterns)) {
      errors.push('Tokenizerデータ（tokenizer.json / tokenizer.model / vocab.json 等）');
    }
    // tokenizer_config.json は派生形式や古い変換リポジトリでは省略可能。
    // そのため必須判定にはせず、存在確認だけをログで案内する。
  }
  return errors;
}

async function inspectModel({ modelId, taskId }, fetchImpl = fetch) {
  const url = apiBase + modelId + '?blobs=false';
  let response;
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetchImpl(url, { headers: { 'user-agent': 'Lumo-Model-File-Check/1.1' } });
      if (response.status !== 429 && response.status < 500) break;
      lastError = 'HTTP ' + response.status;
    } catch (error) {
      lastError = error?.message || String(error);
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
  }

  if (!response) {
    return { modelId, status: 'inconclusive', reason: '通信エラー（' + (lastError || 'unknown') + '）' };
  }
  if (response.status === 404) {
    return { modelId, status: 'fail', errors: ['モデルリポジトリが見つかりません（404）'] };
  }
  if (response.status === 401 || response.status === 403) {
    return { modelId, status: 'inconclusive', reason: 'アクセス拒否（HTTP ' + response.status + '）。非公開・制限付き配布の可能性があります' };
  }
  if (response.status === 429 || response.status >= 500) {
    return { modelId, status: 'inconclusive', reason: 'Hugging Face APIが一時的に利用できません（HTTP ' + response.status + '）' };
  }
  if (!response.ok) {
    return { modelId, status: 'inconclusive', reason: '未分類のAPI応答（HTTP ' + response.status + '）' };
  }

  let metadata;
  try {
    metadata = await response.json();
  } catch {
    return { modelId, status: 'inconclusive', reason: 'API応答をJSONとして読み取れません' };
  }
  const files = (metadata.siblings || []).map(file => file.rfilename).filter(Boolean);
  if (!files.length) {
    return { modelId, status: 'inconclusive', reason: 'ファイル一覧が空、または取得できません' };
  }

  const errors = inspectFiles(files, modelId, taskId);
  return {
    modelId,
    status: errors.length ? 'fail' : 'pass',
    errors,
    fileCount: files.length,
    optionalTokenizerConfig: files.includes('tokenizer_config.json')
  };
}

export async function runModelFileCheck({ fetchImpl = fetch, log = console } = {}) {
  log.log('[model-files] Hugging Faceのファイル一覧のみ確認します。重みファイル本体はダウンロードしません。');
  const results = [];
  for (let i = 0; i < modelEntriesToCheck.length; i += 4) {
    const batch = modelEntriesToCheck.slice(i, i + 4);
    results.push(...await Promise.all(batch.map(entry => inspectModel(entry, fetchImpl))));
  }

  for (const [modelId, reason] of unsupportedModels) {
    log.log('SKIP ' + modelId + ' — ' + reason);
  }
  for (const result of results) {
    if (result.status === 'pass') {
      log.log('PASS ' + result.modelId + ' (' + result.fileCount + ' files; tokenizer_config.json ' + (result.optionalTokenizerConfig ? 'あり' : '省略') + ')');
    } else if (result.status === 'fail') {
      log.error('FAIL ' + result.modelId + '\n  - ' + result.errors.join('\n  - '));
    } else {
      log.warn('INCONCLUSIVE ' + result.modelId + '\n  - ' + result.reason);
    }
  }

  const counts = results.reduce((acc, result) => {
    acc[result.status]++;
    return acc;
  }, { pass: 0, fail: 0, inconclusive: 0 });
  log.log('[model-files] PASS ' + counts.pass + ' / FAIL ' + counts.fail + ' / INCONCLUSIVE ' + counts.inconclusive + ' / SKIP ' + unsupportedModels.size);
  // APIの認証・レート制限・一時障害はファイル欠落と混同しない。
  // リポジトリ404または200応答で確認できた必須ファイル欠落のみ失敗にする。
  return { ...counts, skipped: unsupportedModels.size, results };
}

const isDirectExecution = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isDirectExecution) {
  const summary = await runModelFileCheck();
  if (summary.fail > 0) process.exitCode = 1;
}

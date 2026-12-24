import { TASKS, MODEL_OPTIONS } from '../src/models.js';
import { inspectFiles, getModelCheckProfile } from './model-file-rules.mjs';

const apiBase = 'https://huggingface.co/api/models/';
const catalog = new Map();
for (const task of TASKS) {
  if (task.model && task.model !== 'native-ja') catalog.set(task.model, task.id);
}
for (const [taskId, models] of Object.entries(MODEL_OPTIONS)) {
  for (const model of models) catalog.set(model.id, taskId);
}

// hourai2.5 is currently a catalog/compatibility placeholder, not a supported runtime model.
// Do not report its source files as a broken downloadable model until its GGUF integration exists.
const excluded = new Set(['native-ja', 'WariHima/hourai2.5-90m-base-ja']);
const modelIds = [...catalog.keys()].filter(id => !excluded.has(id)).sort();

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function inspectModel(modelId) {
  const url = apiBase + modelId + '?blobs=false';
  let response;
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await fetch(url, { headers: { 'user-agent': 'Lumo-Model-File-Check/1.3' } });
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      lastError = error;
    }
    if (attempt < 2) await sleep(1000 * (attempt + 1));
  }

  if (!response) {
    return { modelId, status: 'unverified', reason: '通信エラー: ' + (lastError?.message || '応答なし') };
  }
  if (response.status === 404) {
    return { modelId, status: 'missing', errors: ['モデルリポジトリが見つかりません（404）'] };
  }
  if (!response.ok) {
    const reason = response.status === 401 || response.status === 403
      ? 'アクセス拒否（HTTP ' + response.status + '）'
      : response.status === 429
        ? 'レート制限（HTTP 429）'
        : response.status >= 500
          ? 'Hugging Face側の一時エラー（HTTP ' + response.status + '）'
          : 'API応答エラー（HTTP ' + response.status + '）';
    return { modelId, status: 'unverified', reason };
  }

  let metadata;
  try {
    metadata = await response.json();
  } catch {
    return { modelId, status: 'unverified', reason: 'API応答をJSONとして読み取れません' };
  }
  const files = (metadata.siblings || []).map(file => file.rfilename).filter(Boolean);
  if (!files.length) {
    return { modelId, status: 'unverified', reason: 'ファイル一覧が空、または一覧を取得できません' };
  }

  const errors = inspectFiles(files, getModelCheckProfile(modelId, catalog.get(modelId)));
  return errors.length
    ? { modelId, status: 'missing', errors, fileCount: files.length }
    : { modelId, status: 'pass', fileCount: files.length };
}

console.log('[model-files] Hugging Faceのファイル一覧（メタデータ）のみを確認します。重みファイル本体はダウンロードしません。');
console.log('[model-files] 検査対象: ' + modelIds.length + ' / 除外: ' + excluded.size);
const results = [];
for (let i = 0; i < modelIds.length; i += 4) {
  results.push(...await Promise.all(modelIds.slice(i, i + 4).map(inspectModel)));
}

for (const result of results) {
  // 1モデル分を1回の出力にまとめ、並列取得時のログ行の混在を防ぐ。
  if (result.status === 'pass') {
    console.log('PASS ' + result.modelId + ' (' + result.fileCount + ' files)');
  } else if (result.status === 'missing') {
    console.error(['MISSING ' + result.modelId, ...result.errors.map(error => '  - ' + error)].join('\n'));
  } else {
    console.warn('WARN ' + result.modelId + ': ' + result.reason + '（ファイル不足とは判定しません）');
  }
}

const passed = results.filter(result => result.status === 'pass').length;
const missing = results.filter(result => result.status === 'missing').length;
const unverified = results.filter(result => result.status === 'unverified').length;
console.log('[model-files] PASS ' + passed + ' / MISSING ' + missing + ' / UNVERIFIED ' + unverified + ' / TOTAL ' + results.length);
if (unverified) console.warn('[model-files] 一部モデルは確認できませんでした。認証・通信エラーをファイル不足として扱っていません。');
if (missing) process.exitCode = 1;

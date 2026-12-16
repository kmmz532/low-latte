import './assets/help.js?v=15765b0b';
import { accepts, limits, settingsValid, processImage, outputName, qualitySupported, decodeSource } from './assets/image.js?v=15765b0b';
const $ = id => document.getElementById(id);
const rows = [];
const sourceMime = document.body.dataset.sourceMime;
const fixedOutput = document.body.dataset.outputMime;
const currentFormat = () => fixedOutput || $('format').value;
const sourceAccept = document.body.dataset.sourceAccept?.split(',') || [];
const sourceExtensions = document.body.dataset.sourceExt?.split(',') || [];
const acceptsSource = file => !sourceMime || sourceAccept.includes(file.type) || (sourceMime==='image/apng' && file.type==='image/png' && /\.apng$/i.test(file.name)) || ((!file.type || file.type==='application/octet-stream') && sourceExtensions.includes(file.name.split('.').pop().toLowerCase()));
let busy = false, controller = null;
const formatBytes = size => size < 1_000_000 ? (size / 1000).toFixed(1) + ' kB' : (size / 1_000_000).toFixed(2) + ' MB';
const settings = () => fixedOutput ? ({
  format:fixedOutput,edge:$('edge').valueAsNumber,target:0,quality:Number($('quality')?.value??85)/100,shrink:false,mode:'long',width:1024,height:1024,rotation:0,flip:false,naming:'original',prefix:''
}) : ({format: currentFormat(), edge: $('edge').valueAsNumber, target: $('target').valueAsNumber, quality: Number($('quality').value) / 100, shrink: $('shrink').checked,mode:$('resize-mode').value,width:$('width').valueAsNumber,height:$('height').valueAsNumber,rotation:Number($('rotation').value),flip:$('flip').checked,naming:$('naming').value,prefix:$('prefix').value,percent:$('percent').valueAsNumber,flipY:$('flip-y').checked,background:$('background-mode').value==='color'?$('background').value:null,sequenceStart:$('sequence-start').valueAsNumber});
const validSettings=()=>{const s=settings();return settingsValid(s)&&(s.naming!=='sequence'||(Number.isInteger(s.sequenceStart)&&s.sequenceStart>=0&&s.sequenceStart<=999999));};
const results = () => rows.filter(row => row.result);
function release(row) { if (row.url) URL.revokeObjectURL(row.url); if(row.thumbUrl&&row.thumbUrl!==row.url)URL.revokeObjectURL(row.thumbUrl);row.thumbUrl=null;row.url = null; row.result = null; row.error = ''; }
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
function node(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function button(text, callback, disabled = false) {
  const el = node('button', text); el.type = 'button'; el.disabled = disabled; el.addEventListener('click', callback); return el;
}
function render() {
  $('count').textContent = rows.length + '枚';
  $('clear').disabled = busy || !rows.length;
  $('clear').hidden = Boolean(fixedOutput && !rows.length);
  $('files').disabled = busy;
  $('settings').disabled = busy;
  $('run').disabled = busy || !rows.length || !validSettings();
  $('zip').disabled = busy || !results().length;
  $('zip').hidden = Boolean(fixedOutput && results().length < 2);
  $('cancel').hidden = !controller;
  $('format-warning').hidden = !['image/jpeg','image/gif','image/bmp'].includes(currentFormat()) || Boolean(fixedOutput && !rows.length);
  if(!fixedOutput){
    $('edge-field').hidden=$('resize-mode').value!=='long';
    $('fixed-fields').hidden=!['contain','cover','stretch'].includes($('resize-mode').value);
    $('percent-field').hidden=$('resize-mode').value!=='percent';
    $('background-field').hidden=$('background-mode').value!=='color';
    $('shrink-row').hidden=$('resize-mode').value!=='long';
    $('prefix-field').hidden=$('naming').value!=='sequence';
  }
  if(!fixedOutput&&settings().background){$('format-warning').hidden=false;$('format-warning').textContent='透明部分・余白を指定色で塗る';}else $('format-warning').textContent='透明部分は白に変換';
  $('data-warning').hidden = !rows.length;
  if($('quality')){
    const applicable=qualitySupported(currentFormat());
    $('quality').disabled=!applicable;
    $('quality-field').hidden=!applicable;
    $('quality-value').textContent=$('quality').value+'%';
  }
  $('list').replaceChildren(...rows.map(row => {
    const li = node('li'), info = node('div', undefined, 'file-info'), details = node('div');
    if (row.url) { const img = node('img', undefined, 'thumb'); img.src = row.thumbUrl||row.url;img.loading='lazy';img.decoding='async'; img.alt = '加工後のサムネイル'; info.append(img); }
    details.append(node('span', row.file.name, 'file-name'));
    details.append(node('small', formatBytes(row.file.size) + (row.result ? ' → ' + formatBytes(row.result.blob.size) + ' · ' + row.result.width + ' × ' + row.result.height + ' px' : '')));
    if (row.result && row.result.name !== row.file.name) details.append(node('small', row.result.name));
    if (row.error) details.append(node('small', row.error, 'error'));
    info.append(details);
    const actions = node('div', undefined, 'file-buttons');
    if (row.result) actions.append(button('保存', () => download(row.result.blob, row.result.name), busy));
    actions.append(button('プレビュー', () => preview(row), busy));
    actions.append(button('削除', () => { release(row); rows.splice(rows.indexOf(row), 1); render(); }, busy));
    li.append(info, actions); return li;
  }));
  const done = results(), before = done.reduce((n, row) => n + row.file.size, 0), after = done.reduce((n, row) => n + row.result.blob.size, 0);
  if($('metrics')){
    $('before').textContent = before ? formatBytes(before) : '—';
    $('after').textContent = done.length ? formatBytes(after) : '—';
    $('saving').textContent = before ? ((1 - after / before) * 100).toFixed(1) + '%' : '—';
    $('metrics').hidden = !done.length;
  }
  const failed = rows.filter(row => row.error).length;
  document.querySelector('.results').hidden = !done.length && !failed;
  $('result-status').textContent = done.length || failed
    ? '成功 ' + done.length + ' / ' + rows.length + '枚 · 失敗 ' + failed + '枚'
    : '';
}
const previewDialog = $('preview-dialog');
let previewSource = null;
async function preview(row) {
  if (previewDialog.open) return;
  previewSource = URL.createObjectURL(row.file);
  $('preview-title').textContent = row.file.name;
  $('preview-before-error').hidden = true;
  $('preview-before').hidden = false;
  $('preview-before').src = previewSource;
  $('preview-after-panel').hidden = !row.result;
  if (row.result) $('preview-after').src = row.url;
  previewDialog.showModal();
  if (/\.tiff?$/i.test(row.file.name)||row.file.type==='image/tiff') {
    const source=previewSource;
    try {
      const image=await decodeSource(row.file);
      try {
        if (!previewDialog.open||previewSource!==source)return;
        const c=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(image.width,image.height));c.width=Math.max(1,Math.round(image.width*scale));c.height=Math.max(1,Math.round(image.height*scale));c.getContext('2d').drawImage(image,0,0,c.width,c.height);
        const blob=await new Promise(resolve=>c.toBlob(resolve));c.width=c.height=1;
        if(!blob||!previewDialog.open||previewSource!==source)return;
        URL.revokeObjectURL(source);previewSource=URL.createObjectURL(blob);$('preview-before').src=previewSource;$('preview-before-error').hidden=true;$('preview-before').hidden=false;
      }finally{image.close();}
    }catch{if(previewDialog.open&&previewSource===source){$('preview-before').hidden=true;$('preview-before-error').hidden=false;}}
  }
}
$('preview-before').addEventListener('error', () => {
  if (!previewDialog.open) return;
  $('preview-before').hidden = true;
  $('preview-before-error').hidden = false;
});
previewDialog.addEventListener('close', () => {
  $('preview-before').removeAttribute('src');
  $('preview-after').removeAttribute('src');
  if (previewSource) URL.revokeObjectURL(previewSource);
  previewSource = null;
});
document.addEventListener('paste', event => {
  if (busy || previewDialog.open || event.target.matches?.('input,textarea,[contenteditable="true"]')) return;
  const files = Array.from(event.clipboardData?.files || []).filter(accepts);
  if (files.length) { event.preventDefault(); add(files); }
});
function add(files) {
  if (busy) return;
  let total = rows.reduce((n, row) => n + row.file.size, 0), rejected = 0;
  const reasons = new Set();
  for (const file of files) {
    if (!accepts(file) || !acceptsSource(file) || rows.length >= limits.count || total + file.size > limits.totalBytes) {
      rejected++;
      if (!accepts(file)) reasons.add('対応画像形式・1枚20 MB以下');
      if (!acceptsSource(file)) reasons.add('このページの入力形式と異なります');
      if (rows.length >= limits.count) reasons.add('最大50枚');
      if (total + file.size > limits.totalBytes) reasons.add('合計100 MB以下');
      continue;
    }
    rows.push({file, result: null, url: null, error: ''}); total += file.size;
  }
  $('notice').textContent = rejected ? rejected + '枚を追加できませんでした（' + [...reasons].join(' / ') + '）。' : '';
  render();
}
$('files').addEventListener('change', event => { add(event.target.files); event.target.value = ''; });
for (const event of ['dragenter', 'dragover']) $('drop').addEventListener(event, e => { e.preventDefault(); if (!busy) $('drop').classList.add('dragging'); });
for (const event of ['dragleave', 'drop']) $('drop').addEventListener(event, e => { e.preventDefault(); $('drop').classList.remove('dragging'); if (event === 'drop') add(e.dataTransfer.files); });
$('clear').addEventListener('click', () => { rows.forEach(release); rows.length = 0; $('notice').textContent = ''; render(); });
const presets = {web:['image/webp',1600,300], mail:['image/jpeg',1280,500], upload:['image/jpeg',4096,100]};
function invalidate() {
  if (results().length || rows.some(r => r.error)) { rows.forEach(release); $('notice').textContent = '設定を変更しました。もう一度加工してください。'; }
  render();
}
$('preset')?.addEventListener('change', () => {
  const preset = presets[$('preset').value];
  if (preset) { [$('format').value,$('edge').value,$('target').value] = preset; $('quality').value = 85; $('shrink').checked = true; $('resize-mode').value='long'; $('rotation').value='0'; $('flip').checked=false; $('flip-y').checked=false; $('background-mode').value='auto'; }
  invalidate();
});
for (const id of ['format','edge','target','quality','shrink','resize-mode','width','height','rotation','flip','naming','prefix','percent','flip-y','background-mode','background','sequence-start']) $(id)?.addEventListener('input', () => { if($('preset')) $('preset').value = 'custom'; invalidate(); });

// Save only explicit editor settings, never image bytes or names.
if(!fixedOutput){
  const key='rasterrelay-settings-v1';
  const ids=['preset','format','edge','target','quality','shrink','resize-mode','width','height','rotation','flip','naming','prefix','percent','flip-y','background-mode','background','sequence-start'];
  const snapshot=()=>Object.fromEntries(ids.map(id=>[id,$(id).type==='checkbox'?$(id).checked:$(id).value]));
  const defaults=snapshot();
  const apply=values=>{for(const id of ids){const el=$(id),v=values[id];if(el.type==='checkbox'){if(typeof v==='boolean')el.checked=v;}else if(typeof v==='string'){el.value=v;}}};
  $('save-settings').addEventListener('click',()=>{if(!validSettings()){$('notice').textContent='設定を確認してください。';return;}try{localStorage.setItem(key,JSON.stringify(snapshot()));$('notice').textContent='設定を保存しました。';}catch{$('notice').textContent='設定を保存できませんでした。';}});
  $('load-settings').addEventListener('click',()=>{const before=snapshot();try{const raw=localStorage.getItem(key);if(!raw){$('notice').textContent='保存済みの設定がありません。';return;}apply(JSON.parse(raw));if(!validSettings()){apply(before);throw new Error('Invalid settings');}invalidate();$('notice').textContent='設定を復元しました。';}catch{apply(before);render();$('notice').textContent='設定を復元できませんでした。';}});
  $('reset-settings').addEventListener('click',()=>{apply(defaults);invalidate();$('notice').textContent='設定を初期化しました。';});
}

$('run').addEventListener('click', async () => {
  if (busy || !rows.length || !validSettings()) return;
  const options = settings(); rows.forEach(release); busy = true; controller = new AbortController();
  const signal = controller.signal, used = new Set();
  let outputBytes = 0, finished = 0;
  $('notice').textContent = ''; $('progress-wrap').hidden = false; $('progress').max = rows.length; $('progress').value = 0;
  render();
  try {
    for (const row of rows) {
      if (signal.aborted) break;
      $('progress-text').textContent = (finished + 1) + ' / ' + rows.length + '枚目を加工中… ' + row.file.name;
      try {
        const result = await processImage(row.file, options, signal);
        if (outputBytes + result.blob.size > limits.totalBytes) throw new Error('出力合計100 MBの上限を超えます');
        result.name = outputName(row.file.name, options.format, used,options.prefix,options.naming==='sequence'?options.sequenceStart+finished:null);
        row.url = URL.createObjectURL(result.previewBlob);row.thumbUrl=result.thumbnailBlob===result.previewBlob?row.url:URL.createObjectURL(result.thumbnailBlob); row.result = result; outputBytes += result.blob.size;
      } catch (error) {
        if (signal.aborted) break;
        row.error = error.message || '画像を処理できませんでした';
      }
      $('progress').value = ++finished; render();
    }
    $('notice').textContent = signal.aborted ? '加工を中止しました。完了した画像は保存できます。' : '';
  } finally { controller = null; busy = false; $('progress-wrap').hidden = true; render(); }
});
$('cancel').addEventListener('click', () => controller?.abort());
$('zip').addEventListener('click', async () => {
  if (busy || !results().length) return;
  busy = true; render(); $('notice').textContent = 'ZIPを作成しています…';
  try {
    const {zipSync} = await import('https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js');
    const entries = Object.create(null);
    for (const row of results()) entries[row.result.name] = new Uint8Array(await row.result.blob.arrayBuffer());
    const archive = zipSync(entries, {level: 0});
    download(new Blob([archive], {type:'application/zip'}), 'rasterrelay.zip');
    $('notice').textContent = 'ZIP保存を開始しました。';
  } catch (error) { $('notice').textContent = 'ZIP作成に失敗しました。個別保存は利用できます。'; }
  finally { busy = false; render(); }
});
// Supplementary tooltips only; essential explanations use native click/tap popovers.
for (const wrapper of document.querySelectorAll('.tip-wrap')) {
  const reset = () => {
    if (!wrapper.matches(':hover') && !wrapper.contains(document.activeElement))
      wrapper.classList.remove('tip-dismissed');
  };
  wrapper.addEventListener('pointerleave', reset);
  wrapper.addEventListener('focusout', () => queueMicrotask(reset));
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    for (const wrapper of document.querySelectorAll('.tip-wrap'))
      if (getComputedStyle(wrapper.querySelector('.tooltip')).visibility === 'visible')
        wrapper.classList.add('tip-dismissed');
  }
});
render(); $('startup').hidden = true; $('workspace').hidden = false;

import { $, notify } from './ui.js';
import { renderDocument } from './render.js';

export function initFiles(editor) {
  let filename = 'document';
  let pendingFile;
  const fileInput = $('file');
  const replaceModal = bootstrap.Modal.getOrCreateInstance($('replace-modal'));
  const readFile = async file => {
    try {
      editor.value(await file.text());
      filename = file.name.replace(/\.[^.]+$/, '') || 'document';
      notify(file.name + ' を開いた');
    } catch { notify('ファイルを読み込めなかった'); }
  };
  $('open').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return notify('2 MB以下のファイルを選択してほしい。');
    if (!editor.value()) return readFile(file);
    pendingFile = file;
    replaceModal.show();
  };
  $('replace').onclick = () => { if (pendingFile) readFile(pendingFile); };
  $('replace-modal').addEventListener('hidden.bs.modal', () => { pendingFile = null; });
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(editor.value());
      notify('Markdownをコピーした');
    } catch { notify('コピーできなかった。本文を選択してコピーしてほしい。'); }
  };
  const save = (content, extension, mime) => saveAs(new Blob([content], { type: mime + ';charset=utf-8' }), filename + '.' + extension);
  $('save-md').onclick = () => save(editor.value(), 'md', 'text/markdown');
  $('save-html').onclick = async () => {
    const name = filename;
    try {
      const content = await renderDocument(editor.value());
      const styles = [...document.head.querySelectorAll('link[data-export]')].map(link => '<link rel="stylesheet" href="' + (link.dataset.light || link.href) + '">').join('\n');
      saveAs(new Blob(['<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Markdown Document</title>' + styles + '</head><body class="markdown-body"><main>' + content.innerHTML + '</main></body></html>'], { type: 'text/html;charset=utf-8' }), name + '.html');
    } catch { notify('HTMLを保存できなかった'); }
  };
}

import { $, notify } from './ui.js?v=9';
import { renderDocument } from './render.js?v=15';

const download = (content, name, mime) => saveAs(new Blob([content], { type: mime + ';charset=utf-8' }), name);
const exportStyles = () => [...document.head.querySelectorAll('link[data-export]')]
  .map(link => '<link rel="stylesheet" href="' + (link.dataset.light || link.href) + '">').join('\n');

export function initFiles(editor) {
  let filename = 'document';
  let pendingFile, readRevision = 0;
  const fileInput = $('file');
  const modal = $('replace-modal');
  const replaceModal = bootstrap.Modal.getOrCreateInstance(modal);

  async function readFile(file) {
    const revision = ++readRevision;
    const originalMarkdown = editor.value();
    try {
      const importedMarkdown = await file.text();
      if (revision !== readRevision) return;
      if (editor.value() !== originalMarkdown) return notify('編集中の文章を保護するため、読み込みを中止した');
      editor.value(importedMarkdown);
      filename = file.name.replace(/\.[^.]+$/, '') || 'document';
      $('document-name').textContent = filename + '.md';
      notify(file.name + ' を開いた');
    } catch { if (revision === readRevision) notify('ファイルを読み込めなかった'); }
  }

  $('open').onclick = () => fileInput.click();
  fileInput.onchange = () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    ++readRevision;
    if (file.size > 2 * 1024 * 1024) return notify('2 MB以下のファイルを選択してほしい。');
    if (!editor.value()) return readFile(file);
    pendingFile = file;
    replaceModal.show();
  };
  $('replace').onclick = () => { if (pendingFile) readFile(pendingFile); };
  modal.addEventListener('hidden.bs.modal', () => { pendingFile = null; });
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(editor.value());
      notify('Markdownをコピーした');
    } catch { notify('コピーできなかった。本文を選択してコピーしてほしい。'); }
  };
  $('save-md').onclick = () => download(editor.value(), filename + '.md', 'text/markdown');
  $('quick-save').onclick = $('save-md').onclick;
  $('quick-save').disabled = false;
  $('save-html').onclick = async () => {
    const name = filename;
    try {
      const renderedDocument = await renderDocument(editor.value());
      download('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Markdown Document</title>' + exportStyles() + '</head><body class="markdown-body"><main>' + renderedDocument.innerHTML + '</main></body></html>', name + '.html', 'text/html');
    } catch { notify('HTMLを保存できなかった'); }
  };
}

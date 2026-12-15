import { $, initHelp, initTheme, notify } from './assets/ui.js?v=8';
import { render, renderDocument } from './assets/render.js?v=8';
import { createEmojiTool } from './assets/emoji.js?v=8';
import { initFiles } from './assets/files.js?v=8';
import { initScrollSync } from './assets/scroll.js';
import { ensureLibraries } from './assets/dependencies.js';

const report = (stage, error) => {
  console.error(stage, error);
  const alert = $('load-error');
  alert.textContent = stage + '：' + (error?.message || String(error));
  alert.classList.remove('d-none');
};
const safely = (stage, fn) => {
  try { return fn(); }
  catch (error) { report(stage, error); }
};
let stage = 'ライブラリ読み込み';
try {
  const missing = await ensureLibraries();
  if (missing.includes('EasyMDE')) {
    // Never replace an existing draft when the rich editor is unavailable.
    try { $('editor').value = localStorage.getItem('smde_low-latte-markdown-studio') || ''; } catch {}
    throw new Error('EasyMDEを読み込めなかった');
  }
  stage = 'エディタ初期化';
  const emoji = safely('絵文字の初期化', createEmojiTool);
  const editor = new EasyMDE({
    element: $('editor'),
    autoDownloadFontAwesome: false,
    spellChecker: false,
    placeholder: 'Markdownで文章を書く…',
    minHeight: '24rem',
    autosave: { enabled: true, uniqueId: 'low-latte-markdown-studio', delay: 500 },
    toolbar: ['bold', 'italic', 'strikethrough', 'heading', '|', 'quote', 'unordered-list', 'ordered-list', 'table', '|', 'link', 'image', 'code', ...(emoji ? [emoji.toolbar] : []), '|', 'undo', 'redo', 'fullscreen'],
    shortcuts: { togglePreview: null, toggleSideBySide: null },
    previewRender: render,
    status: ['autosave', 'lines', 'words']
  });
  const cm = editor.codemirror;
  const preview = $('preview');
  cm.getInputField().setAttribute('aria-label', 'Markdown本文');

  safely('ヘルプの初期化', initHelp);
  safely('絵文字の設定', () => emoji?.attach(cm));
  safely('テーマの初期化', () => initTheme(cm, emoji?.picker));
  safely('スクロール同期の初期化', () => initScrollSync(cm, preview));
  safely('ファイル操作の初期化', () => initFiles(editor));

  let revision = 0;
  const update = async () => {
    const current = ++revision;
    try {
      const content = await renderDocument(editor.value());
      if (current !== revision) return;
      const scroll = preview.scrollTop;
      preview.replaceChildren(...content.childNodes);
      preview.scrollTop = scroll;
    } catch (error) {
      if (current === revision) report('プレビューの更新', error);
    }
  };
  const refresh = window._?.debounce(update, 200) || update;
  cm.on('change', () => { ++revision; refresh(); });
  $('edit-tab').addEventListener('shown.bs.tab', () => cm.refresh());
  $('preview-tab').addEventListener('shown.bs.tab', () => refresh.flush ? refresh.flush() : update());
  if (missing.length) report('一部ライブラリを読み込めなかった', missing.join(', '));
  update();
} catch (error) {
  report(stage, error);
}

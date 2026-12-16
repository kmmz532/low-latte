import { $, initHelp, initTheme } from './assets/ui.js?v=9';
import { render, renderDocument } from './assets/render.js?v=15';
import { createEmojiTool } from './assets/emoji.js?v=15';
import { initFiles } from './assets/files.js?v=17';
import { initScrollSync } from './assets/scroll.js?v=13';
import { initOffline } from './assets/pwa.js?v=16';
import { initToolbar } from './assets/toolbar.js?v=17';

const report = (stage, error) => {
  console.error(stage, error);
  const alert = $('load-error');
  alert.textContent = stage + '：' + (error?.message || String(error));
  alert.classList.remove('d-none');
};
let stage = 'ライブラリ読み込み';
try {
  const dependencies = { EasyMDE: window.EasyMDE, bootstrap: window.bootstrap, marked: window.marked, DOMPurify: window.DOMPurify, hljs: window.hljs, lodash: window._, saveAs: window.saveAs, katex: window.katex, renderMathInElement: window.renderMathInElement, tippy: window.tippy };
  const missing = Object.entries(dependencies).filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) throw new Error(missing.join(', '));
  stage = 'エディタ初期化';
  const emoji = createEmojiTool();
  const math = {
    name: 'math', className: 'fa fa-superscript', title: '数式を挿入',
    action: editor => {
      const cm = editor.codemirror;
      const from = cm.getCursor('from');
      const selected = cm.getSelection();
      cm.replaceSelection('\n```math\n' + (selected || 'x^2') + '\n```\n');
      if (!selected) cm.setSelection({ line: from.line + 2, ch: 0 }, { line: from.line + 2, ch: 3 });
      cm.focus();
    }
  };
  const editor = new EasyMDE({
    element: $('editor'),
    autoDownloadFontAwesome: false,
    spellChecker: false,
    placeholder: 'Markdownで文章を書く…',
    minHeight: '24rem',
    autosave: { enabled: true, uniqueId: 'low-latte-markdown-studio', delay: 500, text: '自動保存 ', timeFormat: { locale: 'ja-JP' } },
    toolbar: ['bold', 'italic', 'strikethrough', 'heading', '|', 'quote', 'unordered-list', 'ordered-list', 'table', '|', 'link', 'image', 'code', math, emoji.toolbar, '|', 'undo', 'redo', 'fullscreen'],
    shortcuts: { togglePreview: null, toggleSideBySide: null },
    previewRender: render,
    status: ['autosave', 'lines', 'words']
  });
  const cm = editor.codemirror;
  initToolbar(editor);
  const autosaved = $('autosaved');
  if (autosaved) {
    $('document-status').append(autosaved);
    cm.on('change', () => { autosaved.textContent = '未保存'; });
  }
  const preview = $('preview');
  cm.getInputField().setAttribute('aria-label', 'Markdown本文');

  stage = 'ヘルプの初期化';
  initHelp();
  stage = '絵文字の設定';
  emoji.attach(cm);
  stage = 'テーマの初期化';
  initTheme(cm, emoji.picker);
  stage = 'スクロール同期の初期化';
  initScrollSync(cm, preview);
  stage = 'ファイル操作の初期化';
  initFiles(editor);

  const desktop = matchMedia('(min-width: 992px)');
  const isPreviewVisible = () => desktop.matches || $('preview-pane').classList.contains('active');
  let previewRevision = 0, previewDirty = true;
  const update = async () => {
    if (!previewDirty || !isPreviewVisible()) return;
    const renderRevision = ++previewRevision;
    try {
      const renderedDocument = await renderDocument(editor.value());
      if (renderRevision !== previewRevision || !isPreviewVisible()) return;
      const previousScrollTop = preview.scrollTop;
      preview.replaceChildren(...renderedDocument.childNodes);
      preview.scrollTop = previousScrollTop;
      previewDirty = false;
      $('load-error').classList.add('d-none');
    } catch (error) {
      if (renderRevision === previewRevision) report('プレビューの更新', error);
    }
  };
  const schedulePreview = _.debounce(update, 200);
  cm.on('change', () => {
    ++previewRevision;
    previewDirty = true;
    if (isPreviewVisible()) schedulePreview();
  });
  $('edit-tab').addEventListener('shown.bs.tab', () => cm.refresh());
  $('preview-tab').addEventListener('shown.bs.tab', update);
  desktop.addEventListener('change', update);
  initOffline();
  update();
} catch (error) {
  report(stage, error);
}

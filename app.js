import { $, initHelp, initTheme, notify } from './assets/ui.js';
import { render, renderDocument } from './assets/render.js';
import { createEmojiTool } from './assets/emoji.js';
import { initFiles } from './assets/files.js';
import { initScrollSync } from './assets/scroll.js';

try {
  initHelp();
  const emoji = createEmojiTool();
  const editor = new EasyMDE({
    element: $('editor'),
    autoDownloadFontAwesome: false,
    spellChecker: false,
    placeholder: 'Markdownで文章を書く…',
    minHeight: '24rem',
    autosave: { enabled: true, uniqueId: 'low-latte-markdown-studio', delay: 500 },
    toolbar: ['bold', 'italic', 'strikethrough', 'heading', '|', 'quote', 'unordered-list', 'ordered-list', 'table', '|', 'link', 'image', 'code', emoji.toolbar, '|', 'undo', 'redo', 'fullscreen'],
    shortcuts: { togglePreview: null, toggleSideBySide: null },
    previewRender: render,
    status: ['autosave', 'lines', 'words']
  });
  const cm = editor.codemirror;
  const preview = $('preview');
  cm.getInputField().setAttribute('aria-label', 'Markdown本文');
  emoji.attach(cm);
  initTheme(cm, emoji.picker);
  initScrollSync(cm, preview);
  initFiles(editor);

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
      if (current === revision) notify('プレビューを更新できなかった');
      console.error(error);
    }
  };
  const refresh = _.debounce(update, 200);
  cm.on('change', () => { ++revision; refresh(); });
  $('edit-tab').addEventListener('shown.bs.tab', () => cm.refresh());
  $('preview-tab').addEventListener('shown.bs.tab', () => refresh.flush());
  update();
} catch (error) {
  $('load-error').classList.remove('d-none');
  console.error(error);
}

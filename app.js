const $ = id => document.getElementById(id);
const statusElement = $('status');
const setStatus = message => { statusElement.textContent = message; };
const render = markdown => DOMPurify.sanitize(marked.parse(markdown, { gfm: true }), {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
  FORBID_ATTR: ['style', 'srcset']
});

try {
  let activeHelp = null;
  const setHelp = button => {
    if (activeHelp === button) return;
    if (activeHelp) bootstrap.Tooltip.getInstance(activeHelp).hide();
    activeHelp = button;
    if (button) bootstrap.Tooltip.getInstance(button).show();
  };
  document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(button => {
    new bootstrap.Tooltip(button, { trigger: 'manual', animation: false, container: 'body' });
    button.onpointerenter = event => {
      if (event.pointerType === 'mouse') setHelp(button);
    };
    button.onpointerleave = event => {
      if (event.pointerType === 'mouse' && activeHelp === button && !button.matches(':focus-visible')) setHelp(null);
    };
    button.onfocus = () => { if (button.matches(':focus-visible')) setHelp(button); };
    button.onblur = () => { if (activeHelp === button) setHelp(null); };
    button.onclick = event => setHelp(event.pointerType === 'mouse' || event.detail === 0 || activeHelp !== button ? button : null);
  });
  document.addEventListener('pointerdown', event => {
    if (activeHelp && !activeHelp.contains(event.target)) setHelp(null);
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') setHelp(null); });

  const editor = new EasyMDE({
    element: $('editor'),
    autoDownloadFontAwesome: false,
    spellChecker: false,
    minHeight: '24rem',
    autosave: { enabled: true, uniqueId: 'low-latte-markdown-studio', delay: 500 },
    toolbar: ['bold', 'italic', 'strikethrough', 'heading', '|', 'quote', 'unordered-list', 'ordered-list', 'table', '|', 'link', 'image', 'code', '|', 'undo', 'redo'],
    shortcuts: { togglePreview: null, toggleSideBySide: null, toggleFullScreen: null },
    previewRender: render,
    status: ['autosave', 'lines', 'words', 'cursor']
  });
  editor.codemirror.getInputField().setAttribute('aria-label', 'Markdown本文');

  const preview = $('preview');
  const update = () => {
    preview.innerHTML = render(editor.value());
    preview.querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
    return preview.innerHTML;
  };
  editor.codemirror.on('change', _.debounce(update, 120));

  let filename = 'document';
  const fileInput = $('file');
  $('open').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const [file] = fileInput.files;
    fileInput.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return setStatus('2 MB以下のファイルを選択してほしい。');
    if (editor.value() && !confirm('現在の文章を置き換える？')) return;
    try {
      editor.value(await file.text());
      filename = file.name.replace(/\.[^.]+$/, '') || 'document';
      setStatus(file.name + ' を開いた');
    } catch {
      setStatus('ファイルを読み込めなかった');
    }
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(editor.value());
      setStatus('Markdownをコピーした');
    } catch {
      setStatus('コピーできなかった。本文を選択してコピーしてほしい。');
    }
  };

  const save = (content, extension, mime) => saveAs(new Blob([content], { type: mime + ';charset=utf-8' }), filename + '.' + extension);
  const exportStyles = [...document.head.querySelectorAll('link[data-export]')].map(link => link.outerHTML).join('\n');
  $('save-md').onclick = () => save(editor.value(), 'md', 'text/markdown');
  $('save-html').onclick = () => save(
    '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Markdown Document</title>' +
    exportStyles + '</head><body class="markdown-body"><main>' + update() + '</main></body></html>',
    'html', 'text/html'
  );

  update();
  setStatus('編集可能');
} catch (error) {
  $('load-error').classList.remove('d-none');
  setStatus('初期化失敗');
  console.error(error);
}

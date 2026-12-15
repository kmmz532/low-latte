const $ = id => document.getElementById(id);
const status = message => { $('status').textContent = message; };
const sanitize = html => DOMPurify.sanitize(html, {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
  FORBID_ATTR: ['style', 'srcset']
});
const render = markdown => sanitize(marked.parse(markdown, { gfm: true }));

try {
  // Use pointer events instead of assuming that an entire device is hover-only or touch-only.
  const helpButtons = [...document.querySelectorAll('button[data-bs-toggle="tooltip"]')];
  const tooltips = new Map(helpButtons.map(button => [button, new bootstrap.Tooltip(button, {
    trigger: 'manual',
    animation: false,
    container: 'body'
  })]));
  let activeHelp = null;
  const hideHelp = () => {
    if (activeHelp) tooltips.get(activeHelp).hide();
    activeHelp = null;
  };
  const showHelp = button => {
    if (activeHelp === button) return;
    hideHelp();
    tooltips.get(button).show();
    activeHelp = button;
  };
  for (const button of helpButtons) {
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') showHelp(button);
    });
    button.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && activeHelp === button && !button.matches(':focus-visible')) hideHelp();
    });
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) showHelp(button);
    });
    button.addEventListener('blur', () => {
      if (activeHelp === button) hideHelp();
    });
    button.addEventListener('click', event => {
      // A real tap must work even on hybrid devices reporting hover capability.
      if (event.pointerType === 'mouse') showHelp(button);
      else if (activeHelp === button) hideHelp();
      else showHelp(button);
    });
  }
  document.addEventListener('pointerdown', event => {
    if (activeHelp && !activeHelp.contains(event.target)) hideHelp();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') hideHelp();
  });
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

  const update = () => {
    $('preview').innerHTML = render(editor.value());
    $('preview').querySelectorAll('pre code').forEach(block => hljs.highlightElement(block));
  };
  editor.codemirror.on('change', _.debounce(update, 120));
  update();

  let filename = 'document';
  $('open').onclick = () => $('file').click();
  $('file').onchange = async event => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      status('2 MB以下のファイルを選択してほしい。');
    } else {
      try {
        const content = await file.text();
        if (editor.value() && !confirm('現在の文章を置き換える？')) return;
        filename = file.name.replace(/\.[^.]+$/, '') || 'document';
        editor.value(content);
        status(file.name + ' を開いた');
      } catch {
        status('ファイルを読み込めなかった');
      } finally {
        event.target.value = '';
      }
    }
    event.target.value = '';
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(editor.value());
      status('Markdownをコピーした');
    } catch {
      status('コピーできなかった。本文を選択してコピーしてほしい。');
    }
  };
  $('save-md').onclick = () => saveAs(new Blob([editor.value()], { type: 'text/markdown;charset=utf-8' }), filename + '.md');
  $('save-html').onclick = () => {
    update();
    const html = '<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Markdown Document</title>' +
      '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.8.1/github-markdown-light.min.css">' +
      '<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github.min.css">' +
      '</head><body class="markdown-body"><main>' + $('preview').innerHTML + '</main></body></html>';
    saveAs(new Blob([html], { type: 'text/html;charset=utf-8' }), filename + '.html');
  };
  status('編集可能');
} catch (error) {
  $('load-error').classList.remove('d-none');
  status('初期化失敗');
  console.error(error);
}

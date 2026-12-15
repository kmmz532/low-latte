const $ = id => document.getElementById(id);
const render = markdown => DOMPurify.sanitize(marked.parse(markdown, { gfm: true }), {
  USE_PROFILES: { html: true },
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
  FORBID_ATTR: ['style', 'srcset']
});

try {
  const toast = bootstrap.Toast.getOrCreateInstance($('notice'));
  const notify = message => { $('status').textContent = message; toast.show(); };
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


  const preview = $('preview');
  const emojiModal = bootstrap.Modal.getOrCreateInstance($('emoji-modal'));
  const picker = document.querySelector('emoji-picker');
  let emojiLibrary;
  const loadEmoji = () => emojiLibrary ||= import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1.29.1/index.js').catch(error => { emojiLibrary = null; throw error; });
  const editor = new EasyMDE({
    element: $('editor'),
    autoDownloadFontAwesome: false,
    spellChecker: false,
    placeholder: 'Markdownで文章を書く…',
    minHeight: '24rem',
    autosave: { enabled: true, uniqueId: 'low-latte-markdown-studio', delay: 500 },
    toolbar: ['bold', 'italic', 'strikethrough', 'heading', '|', 'quote', 'unordered-list', 'ordered-list', 'table', '|', 'link', 'image', 'code', {
      name: 'emoji', className: 'fa fa-smile-o', title: '絵文字',
      action: async () => {
        try {
          await loadEmoji();
          emojiModal.show();
        } catch { notify('絵文字一覧を読み込めなかった'); }
      }
    }, '|', 'undo', 'redo', 'fullscreen'],
    shortcuts: { togglePreview: null, toggleSideBySide: null },
    previewRender: render,
    status: ['autosave', 'lines', 'words']
  });
  const cm = editor.codemirror;
  cm.getInputField().setAttribute('aria-label', 'Markdown本文');
  picker.addEventListener('emoji-click', event => {
    if (event.detail.unicode) cm.replaceSelection(event.detail.unicode);
    emojiModal.hide();
  });
  $('emoji-modal').addEventListener('hidden.bs.modal', () => cm.focus());

  cm.on('inputRead', async (instance, change) => {
    if (!change.text.at(-1)?.endsWith(':')) return;
    const to = cm.getCursor();
    const match = cm.getLine(to.line).slice(0, to.ch).match(/(?:^|\s)(:([\w+-]{2,}):)$/);
    if (!match) return;
    const from = { line: to.line, ch: to.ch - match[1].length };
    if (/\b(?:code|comment)\b/.test(cm.getTokenTypeAt(from) || '')) return;
    try {
      await loadEmoji();
      const emoji = await picker.database.getEmojiByShortcode(match[2]);
      const cursor = cm.getCursor();
      if (emoji?.unicode && cursor.line === to.line && cursor.ch === to.ch && cm.getRange(from, to) === match[1]) {
        cm.replaceRange(emoji.unicode, from, to, '+input');
      }
    } catch { /* Keep the original shortcode if the database is unavailable. */ }
  });

  $('edit-tab').addEventListener('shown.bs.tab', () => cm.refresh());
  $('preview-tab').addEventListener('shown.bs.tab', () => update());
  const desktop = matchMedia('(min-width: 992px)');
  desktop.addEventListener('change', () => cm.refresh());
  let expectedEditorScroll = null;
  let expectedPreviewScroll = null;
  const canSync = () => desktop.matches && !cm.getOption('fullScreen');
  cm.on('scroll', () => {
    const { top, height, clientHeight } = cm.getScrollInfo();
    if (expectedEditorScroll !== null && Math.abs(top - expectedEditorScroll) < 2) return;
    expectedEditorScroll = null;
    if (!canSync() || height <= clientHeight) return;
    preview.scrollTop = top / (height - clientHeight) * Math.max(0, preview.scrollHeight - preview.clientHeight);
    expectedPreviewScroll = preview.scrollTop;
  });
  preview.addEventListener('scroll', () => {
    if (expectedPreviewScroll !== null && Math.abs(preview.scrollTop - expectedPreviewScroll) < 2) return;
    expectedPreviewScroll = null;
    const range = preview.scrollHeight - preview.clientHeight;
    if (!canSync() || range <= 0) return;
    const { height, clientHeight } = cm.getScrollInfo();
    expectedEditorScroll = preview.scrollTop / range * Math.max(0, height - clientHeight);
    cm.scrollTo(null, expectedEditorScroll);
    expectedEditorScroll = cm.getScrollInfo().top;
  });

  let mermaidLibrary;
  let diagramId = 0;
  let revision = 0;
  const update = async () => {
    const current = ++revision;
    const scroll = preview.scrollTop;
    preview.innerHTML = render(editor.value());
    const diagrams = [...preview.querySelectorAll('pre > code.language-mermaid')];
    preview.querySelectorAll('pre code:not(.language-mermaid)').forEach(block => hljs.highlightElement(block));
    if (window.renderMathInElement) renderMathInElement(preview, {
      delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
      throwOnError: false, trust: false
    });
    if (diagrams.length && preview.getClientRects().length) {
      try {
        mermaidLibrary ||= import('https://cdn.jsdelivr.net/npm/mermaid@12.0.0/dist/mermaid.esm.min.mjs').then(module => {
          module.default.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, suppressErrorRendering: true, theme: 'default' });
          return module;
        });
        const { default: mermaid } = await mermaidLibrary;
        if (current !== revision) return;
        for (const code of diagrams) {
          if (current !== revision) return;
          try {
            const { svg } = await mermaid.render('diagram-' + ++diagramId, code.textContent);
            if (current !== revision) return;
            const img = document.createElement('img');
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
            img.alt = 'Mermaid diagram';
            img.className = 'd-block mx-auto';
            code.parentElement.replaceWith(img);
          } catch { /* Invalid or incomplete diagrams remain readable as source. */ }
        }
      } catch { mermaidLibrary = null; }
    }
    if (current !== revision) return;
    if (preview.scrollTop !== scroll) preview.scrollTop = scroll;
    return preview.innerHTML;
  };
  cm.on('change', _.debounce(update, 200));

  const preference = matchMedia('(prefers-color-scheme: dark)');
  let theme;
  try { theme = localStorage.getItem('low-latte-theme'); } catch {}
  const styles = [...document.head.querySelectorAll('link[data-dark]')];
  styles.forEach(link => { link.dataset.light = link.href; });
  const applyTheme = () => {
    const dark = theme ? theme === 'dark' : preference.matches;
    document.documentElement.dataset.bsTheme = dark ? 'dark' : 'light';
    cm.setOption('theme', dark ? 'material-darker' : 'default');
    $('theme').firstElementChild.className = 'fa ' + (dark ? 'fa-sun-o' : 'fa-moon-o');
    styles.forEach(link => { link.href = dark ? link.dataset.dark : link.dataset.light; });
    picker.classList.toggle('dark', dark);
    picker.classList.toggle('light', !dark);
  };
  $('theme').onclick = () => {
    theme = document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('low-latte-theme', theme); } catch {}
    applyTheme();
  };
  preference.addEventListener('change', applyTheme);
  applyTheme();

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
    // Render diagrams even when the mobile editor tab is active.
    const hidden = !preview.getClientRects().length;
    const pane = $('preview-pane');
    if (hidden) pane.classList.add('d-block', 'position-fixed', 'invisible', 'top-0', 'start-0', 'w-100');
    try {
      const content = await update();
      if (content === undefined) return notify('編集中のため、もう一度保存してほしい。');
      const exportStyles = [...document.head.querySelectorAll('link[data-export]')].map(link => '<link rel="stylesheet" href="' + (link.dataset.light || link.href) + '">').join('\n');
      save('<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Markdown Document</title>' + exportStyles + '</head><body class="markdown-body"><main>' + content + '</main></body></html>', 'html', 'text/html');
    } finally {
      if (hidden) pane.classList.remove('d-block', 'position-fixed', 'invisible', 'top-0', 'start-0', 'w-100');
    }
  };
  update();
} catch (error) {
  $('load-error').classList.remove('d-none');
  console.error(error);
}

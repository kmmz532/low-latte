const ratio = (position, range) => range > 0 ? Math.min(1, Math.max(0, position / range)) : 0;
const near = (position, expected) => expected !== null && Math.abs(position - expected) < 2;

export function initScrollSync(cm, preview) {
  const desktop = matchMedia('(min-width: 992px)');
  desktop.addEventListener('change', () => cm.refresh());
  let expectedEditor = null, expectedPreview = null;
  const canSync = () => desktop.matches && !cm.getWrapperElement().classList.contains('CodeMirror-fullscreen');
  const editorRange = info => Math.max(0, info.height - info.clientHeight);
  const previewRange = () => Math.max(0, preview.scrollHeight - preview.clientHeight);

  cm.on('scroll', () => {
    const info = cm.getScrollInfo();
    if (near(info.top, expectedEditor)) return;
    expectedEditor = null;
    if (!canSync() || !editorRange(info)) return;
    preview.scrollTop = ratio(info.top, editorRange(info)) * previewRange();
    expectedPreview = preview.scrollTop;
  });
  preview.addEventListener('scroll', () => {
    if (near(preview.scrollTop, expectedPreview)) return;
    expectedPreview = null;
    if (!canSync() || !previewRange()) return;
    expectedEditor = ratio(preview.scrollTop, previewRange()) * editorRange(cm.getScrollInfo());
    cm.scrollTo(null, expectedEditor);
    expectedEditor = cm.getScrollInfo().top;
  });
}

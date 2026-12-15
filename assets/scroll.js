export function initScrollSync(cm, preview) {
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
}

const ratio = (position, range) => range > 0 ? Math.min(1, Math.max(0, position / range)) : 0;
const isExpectedPosition = (position, expected) => expected !== null && Math.abs(position - expected) < 2;

export function initScrollSync(cm, preview) {
  const desktop = matchMedia('(min-width: 992px)');
  desktop.addEventListener('change', () => cm.refresh());
  let expectedEditorTop = null, expectedPreviewTop = null;
  const canSyncScroll = () => desktop.matches && !cm.getWrapperElement().classList.contains('CodeMirror-fullscreen');
  const editorScrollRange = scrollInfo => Math.max(0, scrollInfo.height - scrollInfo.clientHeight);
  const previewScrollRange = () => Math.max(0, preview.scrollHeight - preview.clientHeight);

  cm.on('scroll', () => {
    const scrollInfo = cm.getScrollInfo();
    if (isExpectedPosition(scrollInfo.top, expectedEditorTop)) return;
    expectedEditorTop = null;
    if (!canSyncScroll() || !editorScrollRange(scrollInfo)) return;
    preview.scrollTop = ratio(scrollInfo.top, editorScrollRange(scrollInfo)) * previewScrollRange();
    expectedPreviewTop = preview.scrollTop;
  });
  preview.addEventListener('scroll', () => {
    if (isExpectedPosition(preview.scrollTop, expectedPreviewTop)) return;
    expectedPreviewTop = null;
    if (!canSyncScroll() || !previewScrollRange()) return;
    expectedEditorTop = ratio(preview.scrollTop, previewScrollRange()) * editorScrollRange(cm.getScrollInfo());
    cm.scrollTo(null, expectedEditorTop);
    expectedEditorTop = cm.getScrollInfo().top;
  });
}

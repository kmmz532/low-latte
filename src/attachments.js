export const MAX_CHAT_ATTACHMENTS = 5;
export const MAX_CHAT_ATTACHMENT_BYTES = 20 * 1024 * 1024;

export function getAttachmentSizeLimit(file) {
  if (file?.type?.startsWith('image/')) return 8 * 1024 * 1024;
  if (file?.type === 'application/pdf' || /\\.pdf$/i.test(file?.name || '')) return 5 * 1024 * 1024;
  return 1 * 1024 * 1024;
}

export function validateChatAttachments(attachments) {
  if (attachments.length > MAX_CHAT_ATTACHMENTS) return '添付は一度に5ファイルまでです。';
  const totalSize = attachments.reduce((sum, item) => sum + (item.file?.size || 0), 0);
  if (totalSize > MAX_CHAT_ATTACHMENT_BYTES) return '添付ファイルの合計は20MB以下にしてください。';
  for (const { file } of attachments) {
    const limit = getAttachmentSizeLimit(file);
    if (file.size > limit) return file.name + ': ' + Math.round(limit / (1024 * 1024)) + 'MB以下にしてください。';
  }
  return '';
}

export function isMobileDevice(navigatorLike = {}) {
  return /Android|iPhone|iPad|iPod/i.test(navigatorLike.userAgent || '')
    || (navigatorLike.platform === 'MacIntel' && (navigatorLike.maxTouchPoints || 0) > 1);
}

export async function readTextAttachment(file) {
  const text = await file.text();
  return text.charCodeAt(0) === 0xFEFF ? text.slice(1) : text;
}

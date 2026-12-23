/**
 * 会話履歴を新しいメッセージから優先してコンテキスト上限に収める。
 * モデルへ渡す順序は元の会話順を維持する。
 */
export function buildChatContext(messages, contextLimit, messageLimit) {
  const limit = Math.max(0, Number(contextLimit) || 0);
  const count = Math.max(0, Number(messageLimit) || 0);
  if (!limit || !count) return [];

  let remaining = limit;
  const selected = [];

  for (const message of messages.slice(-count).reverse()) {
    if (remaining <= 0) break;
    const content = String(message.text || '');
    const kept = content.length > remaining ? content.slice(-remaining) : content;
    if (kept) selected.push({ role: message.role, content: kept });
    remaining -= kept.length;
  }

  return selected.reverse();
}

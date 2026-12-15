import { $, notify } from './ui.js?v=9';

export function createEmojiTool() {
  const modal = () => bootstrap.Modal.getOrCreateInstance($('emoji-modal'));
  const picker = document.querySelector('emoji-picker');
  let library;
  const load = () => library ||= import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1.29.1/index.js').catch(error => { library = null; throw error; });
  const toolbar = {
    name: 'emoji', className: 'fa fa-smile-o', title: '絵文字',
    action: async () => {
      try { await load(); modal().show(); }
      catch { notify('絵文字一覧を読み込めなかった'); }
    }
  };
  function attach(cm) {
    picker.addEventListener('emoji-click', event => {
      if (event.detail.unicode) cm.replaceSelection(event.detail.unicode);
      modal().hide();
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
        await load();
        const emoji = await picker.database.getEmojiByShortcode(match[2]);
        const cursor = cm.getCursor();
        if (emoji?.unicode && cursor.line === to.line && cursor.ch === to.ch && cm.getRange(from, to) === match[1]) {
          cm.replaceRange(emoji.unicode, from, to, '+input');
        }
      } catch { /* Keep the original shortcode if the database is unavailable. */ }
    });
  }
  return { toolbar, picker, attach };
}

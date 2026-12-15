import { $, notify } from './ui.js?v=9';

export function createEmojiTool() {
  const modal = () => bootstrap.Modal.getOrCreateInstance($('emoji-modal'));
  const picker = document.querySelector('emoji-picker');
  let pickerModule;
  const loadEmojiPicker = () => pickerModule ||= import('https://cdn.jsdelivr.net/npm/emoji-picker-element@1.29.1/index.js').catch(error => { pickerModule = null; throw error; });
  const toolbar = {
    name: 'emoji', className: 'fa fa-smile-o', title: '絵文字',
    action: async () => {
      try { await loadEmojiPicker(); modal().show(); }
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
      const shortcodeMatch = cm.getLine(to.line).slice(0, to.ch).match(/(?:^|\s)(:([\w+-]{2,}):)$/);
      if (!shortcodeMatch) return;
      const from = { line: to.line, ch: to.ch - shortcodeMatch[1].length };
      if (/\b(?:code|comment)\b/.test(cm.getTokenTypeAt(from) || '')) return;
      try {
        await loadEmojiPicker();
        const emoji = await picker.database.getEmojiByShortcode(shortcodeMatch[2]);
        const currentCursor = cm.getCursor();
        if (emoji?.unicode && currentCursor.line === to.line && currentCursor.ch === to.ch && cm.getRange(from, to) === shortcodeMatch[1]) {
          cm.replaceRange(emoji.unicode, from, to, '+input');
        }
      } catch (error) {
        notify('絵文字データを読み込めなかった');
        console.warn('Emoji lookup', error);
      }
    });
  }
  return { toolbar, picker, attach };
}

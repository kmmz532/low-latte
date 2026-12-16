// Keep EasyMDE's original commands; only their presentation changes on mobile.
const primary = new Set(['bold', 'italic', 'heading', 'unordered-list', 'undo']);
const labels = {
  strikethrough: '取り消し線', quote: '引用', 'ordered-list': '番号付きリスト',
  table: '表', link: 'リンク', image: '画像', code: 'コード',
  math: '数式', emoji: '絵文字', redo: 'やり直し'
};

export function initToolbar(editor) {
  const toolbar = editor.toolbar_div;
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', '編集ツール');
  const dropdown = document.createElement('div');
  dropdown.className = 'dropdown toolbar-more';
  dropdown.innerHTML = '<button type="button" class="toolbar-more-button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="その他の編集ツール" title="その他の編集ツール"><i class="fa fa-ellipsis-h" aria-hidden="true"></i></button><div class="dropdown-menu dropdown-menu-end"></div>';
  const menu = dropdown.lastElementChild;
  for (const button of toolbar.querySelectorAll(':scope > button')) {
    button.tabIndex = 0;
    if ([...primary].some(name => button.classList.contains(name))) continue;
    button.classList.add('mobile-extra');
    const name = Object.keys(labels).find(key => button.classList.contains(key));
    if (!name) continue;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'dropdown-item';
    item.dataset.tool = name;
    const icon = document.createElement('i');
    icon.className = [...button.classList].filter(cls => cls === 'fa' || cls.startsWith('fa-')).join(' ') + ' fa-fw me-2';
    icon.setAttribute('aria-hidden', 'true');
    item.append(icon, document.createTextNode(labels[name]));
    item.onclick = () => {
      bootstrap.Dropdown.getOrCreateInstance(dropdown.firstElementChild).hide();
      button.click();
    };
    menu.append(item);
  }
  toolbar.append(dropdown);
}

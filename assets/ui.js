export const $ = id => document.getElementById(id);

export function initHelp() {
  if (typeof window.tippy === 'function') {
    tippy('[data-tippy-content]', { placement: 'bottom', trigger: 'mouseenter focus click', touch: true });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') tippy.hideAll(); });
  } else if (window.bootstrap?.Tooltip) {
    document.querySelectorAll('[data-tippy-content]').forEach(button => new bootstrap.Tooltip(button, {
      title: button.dataset.tippyContent, trigger: 'hover focus click'
    }));
  }
}

export function notify(message) {
  $('status').textContent = message;
  if (window.bootstrap?.Toast) bootstrap.Toast.getOrCreateInstance($('notice')).show();
  else console.warn(message);
}

export function initTheme(cm, picker) {
  const button = $('theme');
  const preference = matchMedia('(prefers-color-scheme: dark)');
  let theme;
  try { theme = localStorage.getItem('low-latte-theme'); } catch {}
  const styles = [...document.head.querySelectorAll('link[data-dark]')];
  styles.forEach(link => { link.dataset.light = link.href; });
  const applyTheme = () => {
    const dark = theme ? theme === 'dark' : preference.matches;
    document.documentElement.dataset.bsTheme = dark ? 'dark' : 'light';
    cm.setOption('theme', dark ? 'material-darker' : 'default');
    button.firstElementChild.className = 'fa ' + (dark ? 'fa-sun-o' : 'fa-moon-o');
    styles.forEach(link => { link.href = dark ? link.dataset.dark : link.dataset.light; });
    picker?.classList.toggle('dark', dark);
    picker?.classList.toggle('light', !dark);
    button.setAttribute('aria-pressed', String(dark));
  };
  button.onclick = () => {
    theme = document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('low-latte-theme', theme); } catch {}
    applyTheme();
  };
  preference.addEventListener('change', applyTheme);
  applyTheme();
}

import { $, notify } from './ui.js?v=9';

export function initOffline() {
  const button = $('offline-setup');
  const status = $('offline-status');
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'この環境ではオフライン準備不可';
    return;
  }
  const setStatus = (message, disabled = false) => {
    status.textContent = message;
    button.disabled = disabled;
  };
  let registration;
  const ready = () => setStatus('オフライン準備済み・更新を確認');
  const waiting = () => {
    setStatus('更新あり・タブを閉じて再起動', true);
    notify('更新の準備ができた。文章を保存して、すべての編集タブを閉じてから開き直してほしい。');
  };
  const failed = error => {
    if (registration?.active) {
      ready();
      notify('更新を確認できなかった。現在のオフライン版は維持される。');
    } else {
      setStatus('オフライン準備に失敗・再試行');
      notify('オフライン利用の準備に失敗した');
    }
    console.error('Service worker', error);
  };
  const observed = new WeakSet();
  const observe = worker => {
    if (!worker || observed.has(worker)) return;
    observed.add(worker);
    const check = () => {
      if (worker.state === 'installed' && registration.active) waiting();
      else if (worker.state === 'activated') ready();
      else if (worker.state === 'redundant' && !registration.waiting) failed(new Error('Installation failed'));
    };
    worker.addEventListener('statechange', check);
    check();
  };
  const attach = reg => {
    registration = reg;
    reg.addEventListener('updatefound', () => {
      setStatus('オフライン資産を準備中…', true);
      observe(reg.installing);
    });
    if (reg.waiting && reg.active) waiting();
    else if (reg.installing) {
      setStatus('オフライン資産を準備中…', true);
      observe(reg.installing);
    } else if (reg.active) ready();
    else setStatus('オフライン利用を準備');
  };
  navigator.serviceWorker.getRegistration(new URL('./', location.href)).then(reg => {
    if (reg) attach(reg);
    else setStatus('オフライン利用を準備');
  }).catch(failed);
  button.onclick = async () => {
    setStatus(registration?.active ? '更新を確認中…' : 'オフライン利用を準備中…', true);
    try {
      if (registration?.active) {
        await registration.update();
        if (registration.waiting) waiting();
        else if (registration.installing) observe(registration.installing);
        else { ready(); notify('オフライン版は最新の状態だ'); }
      } else {
        attach(await navigator.serviceWorker.register('./sw.js'));
      }
    } catch (error) { failed(error); }
  };
}

import { $, notify } from './ui.js?v=9';

export function initOffline() {
  const button = $('offline-setup');
  const status = $('offline-status');
  if (!('serviceWorker' in navigator)) {
    status.textContent = 'この環境ではオフライン準備不可';
    return;
  }
  const ready = () => {
    status.textContent = 'オフライン利用の準備済み';
    button.disabled = true;
  };
  const failed = error => {
    status.textContent = 'オフライン準備に失敗・再試行';
    button.disabled = false;
    notify('オフライン利用の準備に失敗した');
    console.error('Service worker', error);
  };
  navigator.serviceWorker.getRegistration().then(registration => {
    if (registration?.active) ready();
    else button.disabled = false;
  }).catch(failed);
  button.onclick = async () => {
    button.disabled = true;
    status.textContent = 'オフライン利用を準備中…';
    try {
      const registration = await navigator.serviceWorker.register('./sw.js');
      if (registration.active) { ready(); return; }
      const worker = registration.installing || registration.waiting;
      if (!worker) throw new Error('Service worker is unavailable');
      const check = () => {
        if (worker.state === 'activated') ready();
        if (worker.state === 'redundant') failed(new Error('Installation failed'));
      };
      worker.addEventListener('statechange', check);
      check();
    } catch (error) { failed(error); }
  };
}

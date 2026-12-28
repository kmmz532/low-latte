import React, { Component, useEffect, useId, useMemo, useRef, useState } from 'react';
import packageJson from '../package.json';
import { createRoot, createPortal } from 'react-dom/client';
import './style.css';
import DebugTool from './debug-tool.jsx';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
import { parseToolCall, executeTool, TOOL_DEFINITIONS } from './tools.js';
import { startGitHubOAuth, completeGitHubOAuth, getGitHubProfile, disconnectGitHub, hasGitHubSession } from './github.js';
import { buildChatContext } from './chat.js';
import { validateChatAttachments, isMobileDevice, readTextAttachment } from './attachments.js';
import { WorkerClient } from './worker-client.js';
import { TASKS, MODEL_OPTIONS, GROUPS, getTaskModelDetails, getChatModelProfile } from './models.js';
import { getDeviceProfile, getModelRuntimeAdvice } from './device-capabilities.js';

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  textarea.style.pointerEvents = 'none';
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  let copied = false;
  try { copied = document.execCommand('copy'); } catch {}
  textarea.remove();
  return copied;
}

const APP_VERSION = packageJson.version;
const LUMO_RUNTIME_LOG_LIMIT = 80;
const lumoRuntimeLogs = [];
function recordLumoRuntimeLog(type, detail) {
  let serialized;
  try { serialized = typeof detail === 'string' ? detail : JSON.stringify(detail); }
  catch { serialized = String(detail); }
  const entry = { at: new Date().toISOString(), type, detail: String(serialized ?? '').slice(0, 3000) };
  lumoRuntimeLogs.push(entry);
  if (lumoRuntimeLogs.length > LUMO_RUNTIME_LOG_LIMIT) lumoRuntimeLogs.shift();
}
function serializeConsoleArgs(args) {
  return args.map(value => {
    if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack || null };
    if (value == null || ['string', 'number', 'boolean'].includes(typeof value)) return value;
    try { return JSON.parse(JSON.stringify(value)); } catch { return String(value); }
  });
}

function formatElapsed(startedAt, now = Date.now()) {
  if (!startedAt) return '0s';
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  if (seconds < 60) return seconds + 's';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes + 'm ' + (seconds % 60) + 's';
  return Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
}

function Icon({ name, className = '' }) { return <i className={`fa-solid ${name} ${className}`} aria-hidden="true" />; }
function HelpTip({ children, label = '説明を表示' }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const tooltipId = useId();
  const triggerRef = useRef(null);
  const contentRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const cancelHoverClose = () => {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
  };
  const scheduleHoverClose = () => {
    cancelHoverClose();
    hoverTimerRef.current = window.setTimeout(() => {
      const triggerHovered = triggerRef.current?.matches(':hover');
      const contentHovered = contentRef.current?.matches(':hover');
      if (!triggerHovered && !contentHovered) setOpen(false);
      hoverTimerRef.current = null;
    }, 140);
  };
  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const anchor = triggerRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = Math.min(300, window.innerWidth - 24);
      const height = contentRef.current?.offsetHeight || 120;
      const above = anchor.top >= height + 14;
      const left = Math.max(12, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - 12));
      const nextPosition = { left, width, top: above ? Math.max(12, anchor.top - height - 9) : Math.min(window.innerHeight - height - 12, anchor.bottom + 9) };
      setPosition(current => current && current.left === nextPosition.left && current.width === nextPosition.width && current.top === nextPosition.top ? current : nextPosition);
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const closeOutside = event => {
      if (!triggerRef.current?.contains(event.target) && !contentRef.current?.contains(event.target)) setOpen(false);
    };
    const closeEscape = event => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open, position]);
  useEffect(() => () => cancelHoverClose(), []);
  return <span className={'help-tip' + (open ? ' is-open' : '')}>
    <button ref={triggerRef} type="button" className="help-tip-trigger" aria-label={label} aria-expanded={open} aria-describedby={open ? tooltipId : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') { cancelHoverClose(); setOpen(true); } }}
      onPointerLeave={event => { if (event.pointerType === 'mouse' || event.pointerType === 'pen') scheduleHoverClose(); }}
      onFocus={() => { cancelHoverClose(); setOpen(true); }}
      onBlur={event => { if (!contentRef.current?.contains(event.relatedTarget)) scheduleHoverClose(); }}
      onClick={() => setOpen(true)}>
      <Icon name="fa-question" />
    </button>
    {open && position && createPortal(
      <span ref={contentRef} id={tooltipId} role="tooltip" className="help-tip-content is-portaled"
        style={{ position: 'fixed', left: position.left, top: position.top, width: position.width, zIndex: 10000 }}
        onMouseEnter={cancelHoverClose}
        onMouseLeave={scheduleHoverClose}>
        {children}
      </span>,
      document.body
    )}
  </span>;
}


async function clearLumoCaches() {
  const cacheNames = typeof caches !== 'undefined' ? await caches.keys() : [];
  const ownedCache = name => /^(lumo-|transformers-cache$|workbox-precache-|workbox-runtime-)/i.test(name);
  const targets = cacheNames.filter(ownedCache);
  const deleted = await Promise.all(targets.map(name => caches.delete(name)));
  let unregistered = 0;
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const appPath = new URL('.', document.baseURI).pathname;
    const scoped = registrations.filter(registration => {
      try { return new URL(registration.scope).pathname.startsWith(appPath); }
      catch { return false; }
    });
    const results = await Promise.all(scoped.map(registration => registration.unregister()));
    unregistered = results.filter(Boolean).length;
  }
  return { caches: deleted.filter(Boolean).length, serviceWorkers: unregistered };
}

async function listCachedModels() {
  if (typeof caches === 'undefined') return [];
  const cache = await caches.open('transformers-cache');
  const requests = await cache.keys();
  const models = new Map();
  for (const request of requests) {
    try {
      const url = new URL(request.url);
      const parts = decodeURIComponent(url.pathname).split('/').filter(Boolean);
      const resolveIndex = parts.indexOf('resolve');
      if (resolveIndex < 2) continue;
      const model = parts.slice(resolveIndex - 2, resolveIndex).join('/');
      const entry = models.get(model) || { id: model, files: 0, bytes: 0, sizedFiles: 0 };
      entry.files += 1;
      const response = await cache.match(request);
      const contentLength = Number(response?.headers?.get('content-length'));
      if (Number.isFinite(contentLength) && contentLength > 0) {
        entry.bytes += contentLength;
        entry.sizedFiles += 1;
      }
      models.set(model, entry);
    } catch {}
  }
  return [...models.values()].sort((a, b) => a.id.localeCompare(b.id));
}

function formatStorageBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '不明';
  if (bytes < 1024 ** 2) return Math.round(bytes / 1024) + ' KB';
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
  return (bytes / 1024 ** 3).toFixed(2) + ' GB';
}

async function getBrowserStorageInfo() {
  if (!navigator.storage?.estimate) return null;
  const estimate = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted().catch(() => null) : null;
  return { usage: estimate.usage ?? null, quota: estimate.quota ?? null, persisted };
}

async function deleteCachedModel(modelId) {
  if (typeof caches === 'undefined') return 0;
  const cache = await caches.open('transformers-cache');
  const requests = await cache.keys();
  const matches = requests.filter(request => {
    try {
      const parts = decodeURIComponent(new URL(request.url).pathname).split('/').filter(Boolean);
      const index = parts.indexOf('resolve');
      return index >= 2 && parts.slice(index - 2, index).join('/') === modelId;
    } catch { return false; }
  });
  const deleted = await Promise.all(matches.map(request => cache.delete(request)));
  return deleted.filter(Boolean).length;
}

async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return false;
  return navigator.storage.persist();
}


function App() {
  const deviceProfile = useMemo(() => getDeviceProfile(navigator), []);
  const [active, setActive] = useState('home');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('すべて');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [error, setError] = useState('');
  const [loadedModels, setLoadedModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState([]);
  const [modelQuery, setModelQuery] = useState('');
  const [modelGroup, setModelGroup] = useState('すべて');
  const [device, setDevice] = useState('確認中');
  const [runtimeStatus, setRuntimeStatus] = useState('GPUの利用可否を確認しています');
  const [preferredDevice, setPreferredDevice] = useState(() => localStorage.getItem('Lumo-runtime') || 'auto');
  const [history, setHistory] = useState([]);
  const [messages, setMessages] = useState([]);
  const [copiedDiagnosticId, setCopiedDiagnosticId] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [chatPlusOpen, setChatPlusOpen] = useState(false);
  const [chatAttachments, setChatAttachments] = useState([]);
  const chatAttachmentsRef = useRef([]);
  const [voiceListening, setVoiceListening] = useState(false);
  const chatFileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const [selectedModels, setSelectedModels] = useState({});
  const [chatModelPickerOpen, setChatModelPickerOpen] = useState(false);
  const [chatModelQuery, setChatModelQuery] = useState('');
  const [chatModelFilter, setChatModelFilter] = useState('おすすめ');
  const [thinkingMode, setThinkingMode] = useState(() => localStorage.getItem('Lumo-thinking') !== 'false');
  const [toolsEnabled, setToolsEnabled] = useState(() => localStorage.getItem('Lumo-tools-enabled') === 'true');
  const [githubUser, setGithubUser] = useState(null);
  const [githubStatus, setGithubStatus] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioPreview, setAudioPreview] = useState('');
  const [generationLyrics, setGenerationLyrics] = useState('');
  const [imageResolution, setImageResolution] = useState(512);
  const [generationSeed, setGenerationSeed] = useState('');
  const [generationDiagnostic, setGenerationDiagnostic] = useState(null);
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [appRelease, setAppRelease] = useState(null);
  const [appUpdateStatus, setAppUpdateStatus] = useState('更新情報を確認していません');
  const [checkingAppUpdate, setCheckingAppUpdate] = useState(false);
  const [appUpdateAvailable, setAppUpdateAvailable] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [cachedModels, setCachedModels] = useState([]);
  const [browserStorageInfo, setBrowserStorageInfo] = useState(null);
  const [refreshingModels, setRefreshingModels] = useState(false);
  const [deletingModel, setDeletingModel] = useState('');
  const [storagePersistence, setStoragePersistence] = useState('');
  const [chatContextLimit, setChatContextLimit] = useState(() => Number(localStorage.getItem('Lumo-chat-context')) || 6000);
  const [chatMessageLimit, setChatMessageLimit] = useState(() => Number(localStorage.getItem('Lumo-chat-turns')) || 8);
  const workerClientRef = useRef(null);
  const diffusionWorkerClientRef = useRef(null);
  const activeRequestRef = useRef(null);
  const operationAbortRef = useRef(null);
  const ocrWorkerRef = useRef(null);
  const activeTaskBase = TASKS.find(t => t.id === active);
  const activeTask = activeTaskBase ? { ...activeTaskBase, model: selectedModels[activeTaskBase.id] || activeTaskBase.model } : null;


  const applyReleaseInfo = release => {
    setAppRelease(release);
    const current = APP_VERSION.split('.').map(Number);
    const latest = String(release.version || APP_VERSION).split('.').map(Number);
    const newer = latest.some((part, index) => part > (current[index] || 0) && latest.slice(0, index).every((value, i) => value === (current[i] || 0)));
    setAppUpdateAvailable(newer);
    setAppUpdateStatus(newer ? `新しいバージョン v${release.version} を利用できます。` : `最新です（v${APP_VERSION}）`);
  };

  useEffect(() => {
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}app-release.json?ts=${Date.now()}`, { cache: 'no-store' })
      .then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
      .then(release => { if (!cancelled) applyReleaseInfo(release); })
      .catch(() => { if (!cancelled) setAppUpdateStatus('更新情報を取得できませんでした。通信状態を確認してください。'); });
    return () => { cancelled = true; };
  }, []);

  async function checkAppUpdate() {
    setCheckingAppUpdate(true);
    setAppUpdateStatus('更新を確認しています…');
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      if (registration) await registration.update();
      const response = await fetch(`${import.meta.env.BASE_URL}app-release.json?ts=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyReleaseInfo(await response.json());
    } catch (updateError) {
      setAppUpdateStatus('更新確認に失敗しました: ' + (updateError?.message || String(updateError)));
    } finally {
      setCheckingAppUpdate(false);
    }
  }

  async function applyAppUpdate() {
    setAppUpdateStatus('アプリの更新を適用しています…');
    try {
      const serviceWorker = navigator.serviceWorker;
      const previousController = serviceWorker?.controller;
      const registration = await serviceWorker?.getRegistration();
      await registration?.update();
      if (!serviceWorker || !previousController) {
        window.location.reload();
        return;
      }
      const controllerChanged = await new Promise(resolve => {
        let settled = false;
        const finish = value => {
          if (settled) return;
          settled = true;
          serviceWorker.removeEventListener('controllerchange', onControllerChange);
          window.clearTimeout(timeout);
          resolve(value);
        };
        const onControllerChange = () => finish(true);
        const timeout = window.setTimeout(() => finish(false), 15000);
        serviceWorker.addEventListener('controllerchange', onControllerChange);
        if (serviceWorker.controller !== previousController) finish(true);
      });
      if (controllerChanged || serviceWorker.controller !== previousController) {
        window.location.reload();
      } else {
        setAppUpdateStatus('更新を要求しました。新しいService Workerの準備ができると自動で反映されます。');
      }
    } catch (updateError) {
      setAppUpdateStatus('更新の適用に失敗しました: ' + (updateError?.message || String(updateError)));
    }
  }

  useEffect(() => {
    if (!settingsOpen) return;
    let cancelled = false;
    setRefreshingModels(true);
    Promise.all([listCachedModels(), getBrowserStorageInfo()]).then(([models, storageInfo]) => { if (!cancelled) { setCachedModels(models); setBrowserStorageInfo(storageInfo); } })
      .catch(cacheError => { if (!cancelled) setStoragePersistence('モデル一覧を取得できませんでした: ' + (cacheError?.message || String(cacheError))); })
      .finally(() => { if (!cancelled) setRefreshingModels(false); });
    return () => { cancelled = true; };
  }, [settingsOpen]);

  useEffect(() => { chatAttachmentsRef.current = chatAttachments; }, [chatAttachments]);
  useEffect(() => {
    const url = output?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [output?.url]);
  useEffect(() => {
    if (!progress || progress.finishedAt) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [Boolean(progress), progress?.finishedAt]);

  useEffect(() => () => {
    operationAbortRef.current?.abort();
    workerClientRef.current?.dispose();
    workerClientRef.current = null;
    diffusionWorkerClientRef.current?.dispose();
    diffusionWorkerClientRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    recognitionRef.current?.stop();
    for (const item of chatAttachmentsRef.current) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
  }, []);

  useEffect(() => {
    const original = {
      error: console.error.bind(console),
      warn: console.warn.bind(console)
    };
    console.error = (...args) => {
      recordLumoRuntimeLog('console.error', serializeConsoleArgs(args));
      original.error(...args);
    };
    console.warn = (...args) => {
      recordLumoRuntimeLog('console.warn', serializeConsoleArgs(args));
      original.warn(...args);
    };
    const onError = event => recordLumoRuntimeLog('window.error', {
      message: event.message || null, filename: event.filename || null,
      lineno: event.lineno || null, colno: event.colno || null,
      error: event.error ? { name: event.error.name, message: event.error.message, stack: event.error.stack || null } : null
    });
    const onRejection = event => recordLumoRuntimeLog('unhandledrejection', serializeConsoleArgs([event.reason]));
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      console.error = original.error;
      console.warn = original.warn;
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => { window.__LUMO_MARK_READY__?.(); }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const callbackUser = await completeGitHubOAuth();
        const user = callbackUser || (hasGitHubSession() ? await getGitHubProfile() : null);
        if (!cancelled && user) { setGithubUser(user); setGithubStatus('接続済み'); }
      } catch (error) {
        if (!cancelled) setGithubStatus(error.message || 'GitHub連携に失敗しました。');
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function detectRuntime() {
      if (!navigator.gpu) {
        if (!cancelled) { setDevice('WASM'); setRuntimeStatus('WebGPU非対応のためWASMで実行します'); }
        return;
      }
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) throw new Error('WebGPU adapter unavailable');
        if (!cancelled) { setDevice('WebGPU'); setRuntimeStatus('WebGPUを利用できます。モデルごとに実行環境を判定します'); }
      } catch {
        if (!cancelled) { setDevice('WASM'); setRuntimeStatus('GPU adapterを取得できないためWASMで実行します'); }
      }
    }
    detectRuntime();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => { localStorage.setItem('Lumo-runtime', preferredDevice); }, [preferredDevice]);
  useEffect(() => { localStorage.setItem('Lumo-chat-context', String(chatContextLimit)); }, [chatContextLimit]);
  useEffect(() => { localStorage.setItem('Lumo-chat-turns', String(chatMessageLimit)); }, [chatMessageLimit]);
  useEffect(() => { localStorage.setItem('Lumo-tools-enabled', String(toolsEnabled)); }, [toolsEnabled]);
  useEffect(() => { localStorage.setItem('Lumo-thinking', String(thinkingMode)); }, [thinkingMode]);

  const filteredChatModels = useMemo(() => MODEL_OPTIONS.chat.filter(model => {
    const profile = getChatModelProfile(model);
    const compatibility = getModelRuntimeAdvice(model.id, deviceProfile);
    const loaded = loadedModels.includes('chat:' + model.id);
    const matchesFilter = chatModelFilter === 'すべて'
      || (chatModelFilter === 'おすすめ' && profile.recommended)
      || (chatModelFilter === '超軽量' && profile.tier === '超軽量')
      || (chatModelFilter === '軽量' && profile.tier === '軽量')
      || (chatModelFilter === '標準' && profile.tier === '標準')
      || (chatModelFilter === '日本語' && profile.japanese)
      || (chatModelFilter === '実験' && profile.experimental)
      || (chatModelFilter === '利用可能' && compatibility.compatible)
      || (chatModelFilter === '読込済み' && loaded);
    const haystack = [model.label, model.id, profile.origin, profile.focus, profile.quant, profile.size, profile.developer, profile.country, profile.description].join(' ').toLowerCase();
    return matchesFilter && haystack.includes(chatModelQuery.toLowerCase());
  }), [chatModelFilter, chatModelQuery, loadedModels, deviceProfile]);

  const chatModelFilterCounts = useMemo(() => {
    const filters = ['おすすめ', 'すべて', '利用可能', '読込済み', '超軽量', '軽量', '標準', '日本語', '実験'];
    const query = chatModelQuery.trim().toLocaleLowerCase();
    const counts = {};
    for (const filter of filters) {
      counts[filter] = MODEL_OPTIONS.chat.filter(model => {
        const profile = getChatModelProfile(model);
        const compatibility = getModelRuntimeAdvice(model.id, deviceProfile);
        const loaded = loadedModels.includes('chat:' + model.id);
        const matches = filter === 'すべて'
          || (filter === 'おすすめ' && profile.recommended)
          || (filter === '利用可能' && compatibility.compatible)
          || (filter === '読込済み' && loaded)
          || (filter === '超軽量' && profile.tier === '超軽量')
          || (filter === '軽量' && profile.tier === '軽量')
          || (filter === '標準' && profile.tier === '標準')
          || (filter === '日本語' && profile.japanese)
          || (filter === '実験' && profile.experimental);
        const searchable = [model.label, model.id, profile.origin, profile.focus, profile.quant, profile.size, profile.developer, profile.country, profile.description].join(' ').toLocaleLowerCase();
        return matches && searchable.includes(query);
      }).length;
    }
    return counts;
  }, [chatModelQuery, loadedModels, deviceProfile]);

  const selectedChatModel = MODEL_OPTIONS.chat.find(model => model.id === (selectedModels.chat || TASKS[0].model)) || MODEL_OPTIONS.chat[0];
  const selectedChatProfile = getChatModelProfile(selectedChatModel);

  const filteredTasks = useMemo(() => TASKS.filter(t =>
    (modelGroup === 'すべて' || t.group === modelGroup) &&
    (t.name + t.desc + t.model + t.task).toLowerCase().includes(modelQuery.toLowerCase())
  ), [modelGroup, modelQuery]);

  function workerRequest(action, task, data = {}, transfer = [], onChunk) {
    if (!workerClientRef.current) {
      workerClientRef.current = new WorkerClient({
        createWorker: () => new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' }),
        onMessage: (message, pending) => {
          if (message.type === 'unloaded') {
            setLoadedModels(prev => prev.filter(key => key !== message.pipelineKey));
          } else if (message.type === 'phase') {
            setProgress(previous => ({
              ...(previous || {}),
              stage: message.stage,
              status: message.status,
              device: message.device || previous?.device,
              startedAt: previous?.startedAt || Date.now(),
              value: message.stage === 'ready' ? 100 : previous?.value ?? null
            }));
          } else if (message.type === 'progress') {
            const p = message.progress || {};
            setProgress(previous => ({
              ...(previous || {}),
              stage: message.stage || previous?.stage || (p.status === 'progress' || p.status === 'initiate' ? 'download' : 'loading'),
              status: p.status === 'progress' ? 'モデルファイルをダウンロード中' : p.status === 'ready' ? 'モデル準備完了' : p.status === 'done' ? 'モデルを初期化中' : previous?.status || 'モデルを準備しています',
              value: p.status === 'progress' && Number.isFinite(p.progress) ? Math.round(p.progress) : p.status === 'ready' ? 100 : previous?.value ?? null,
              startedAt: previous?.startedAt || Date.now()
            }));
          } else if (message.type === 'loaded' && pending) {
            setProgress(previous => ({
              ...(previous || {}),
              stage: pending.action === 'load' ? 'ready' : 'generating',
              status: pending.action === 'load' ? 'モデルの読み込みが完了しました' : 'AIが処理・生成しています',
              value: pending.action === 'load' ? 100 : null,
              device: message.device,
              startedAt: previous?.startedAt || Date.now()
            }));
            setDevice(message.device === 'webgpu' ? 'WebGPU' : 'WASM');
            setRuntimeStatus(`${pending.task.name} は ${message.device.toUpperCase()} で実行します`);
            setLoadedModels(prev => prev.includes(message.pipelineKey) ? prev : [...prev, message.pipelineKey]);
          }
        },
        onFailure: () => {
          setLoadedModels([]);
          setLoadingModels([]);
          setProgress(null);
        }
      });
    }
    return workerClientRef.current.request(action, task, data, transfer, onChunk, preferredDevice);
  }

  function diffusionRequest(task, data = {}) {
    if (!diffusionWorkerClientRef.current) {
      diffusionWorkerClientRef.current = new WorkerClient({
        createWorker: () => new Worker(new URL('./generation.worker.js', import.meta.url), { type: 'module' }),
        timeoutMs: 30 * 60 * 1000,
        onMessage: message => {
          if (message.type === 'phase') {
            setProgress(previous => ({
              ...(previous || {}),
              stage: message.stage || 'generating',
              status: message.status || '生成処理中',
              device: 'webgpu',
              startedAt: previous?.startedAt || Date.now()
            }));
          } else if (message.type === 'progress') {
            const p = message.progress || {};
            setProgress(previous => ({
              ...(previous || {}),
              stage: message.stage || 'loading',
              status: p.status === 'progress'
                ? (p.file || 'モデル') + ' をダウンロード中'
                : p.status === 'ready' ? 'モデルコンポーネントを準備中' : previous?.status || '生成モデルを準備しています',
              value: p.status === 'progress' && Number.isFinite(p.progress) ? Math.round(p.progress) : previous?.value ?? null,
              device: 'webgpu',
              startedAt: previous?.startedAt || Date.now()
            }));
          }
        },
        onFailure: () => setProgress(null)
      });
    }
    return diffusionWorkerClientRef.current.request('infer', task, data);
  }

  function cancelCurrentOperation() {
    if (activeRequestRef.current === 'chat') setMessages(prev => prev.filter(message => message.role !== 'assistant' || message.text));
    operationAbortRef.current?.abort();
    const ocrWorker = ocrWorkerRef.current;
    ocrWorkerRef.current = null;
    ocrWorker?.terminate().catch(() => {});
    if (workerClientRef.current?.worker) workerClientRef.current.cancel();
    if (diffusionWorkerClientRef.current?.worker) diffusionWorkerClientRef.current.cancel();
    activeRequestRef.current = null;
    setLoading(false);
    setProgress(null);
    setError('処理をキャンセルしました。');
  }

  function throwIfAborted(signal) {
    if (signal?.aborted) throw new DOMException('処理をキャンセルしました。', 'AbortError');
  }

  async function loadModel(task) {
    const key = task.id + ':' + task.model;
    if (loadedModels.includes(key)) return;
    setLoadingModels(prev => prev.includes(task.id) ? prev : [...prev, task.id]);
    setProgress({ stage: 'loading', status: 'モデルを準備しています', value: null, startedAt: Date.now() });
    try {
      await workerRequest('load', task);
      setProgress(previous => ({ ...(previous || {}), stage: 'complete', status: 'モデル準備完了', value: 100, finishedAt: Date.now() }));
    } finally {
      setLoadingModels(prev => prev.filter(id => id !== task.id));
    }
  }

  async function runTask() {
    if (!activeTask || loading) return;
    const isImageInputTask = ['image-classify', 'image-caption'].includes(activeTask.id);
    const isGenerationTask = ['image-generate', 'video-generate', 'music-generate'].includes(activeTask.id);
    const isAudioTask = activeTask.group === '音声AI';
    if (isGenerationTask ? !input.trim() : isImageInputTask ? !imageFile : isAudioTask && activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) return;
    const controller = new AbortController();
    operationAbortRef.current = controller;
    setLoading(true); setError(''); setOutput(null); setGenerationDiagnostic(null); setProgress({ stage: 'loading', status: '実行を準備しています', value: null, startedAt: Date.now() });
    try {
      if (activeTask.id === 'audio-speech' && activeTask.model === 'native-ja') {
        const result = { mode: 'native-ja', text: input };
        setOutput(result);
        setProgress({ status: '読み上げ準備完了', value: 100 });
        setHistory(prev => [{ task: activeTask.name, input: input.slice(0, 64), at: new Date() }, ...prev].slice(0, 8));
        return;
      }
      let data = { input };
      let transfer = [];
      if (isImageInputTask) data.image = imageFile;
      if (isGenerationTask) {
        data.prompt = input;
        if (activeTask.id === 'image-generate') {
          data.resolution = imageResolution;
          data.seed = generationSeed;
        }
        if (activeTask.id === 'music-generate') data.lyrics = generationLyrics;
      }
      if (activeTask.id === 'audio-transcribe') {
        const context = new AudioContext({ sampleRate: 16000 });
        try {
          const decoded = await context.decodeAudioData(await audioFile.arrayBuffer());
          data.audio = new Float32Array(decoded.getChannelData(0));
          transfer = [data.audio.buffer];
        } finally { await context.close(); }
      }
      throwIfAborted(controller.signal);
      activeRequestRef.current = isGenerationTask ? 'generation' : 'infer';
      const result = isGenerationTask
        ? await diffusionRequest(activeTask, data)
        : await workerRequest('infer', activeTask, data, transfer);
      throwIfAborted(controller.signal);
      if (isGenerationTask && result?.blob) {
        setOutput({ ...result, url: URL.createObjectURL(result.blob) });
      } else {
        setOutput(result);
      }
      const historyInput = isImageInputTask ? imageFile.name
        : isAudioTask && activeTask.id === 'audio-transcribe' ? audioFile.name
          : input.slice(0, 64);
      setHistory(prev => [{ task: activeTask.name, input: historyInput, at: new Date() }, ...prev].slice(0, 8));
      setProgress(previous => ({ ...(previous || {}), stage: 'complete', status: '完了', value: 100, finishedAt: Date.now() }));
    } catch (e) {
      if (e?.diagnostic) setGenerationDiagnostic(e.diagnostic);
      if (e?.name !== 'AbortError') setError(e?.message || '処理に失敗しました。モデルやブラウザの対応状況を確認してください。');
      setProgress(null);
    } finally {
      if (operationAbortRef.current === controller) operationAbortRef.current = null;
      activeRequestRef.current = null;
      setLoading(false);
    }
  }

  async function sendChat() {
    const attachments = chatAttachments;
    const typedText = chatInput.trim();
    if ((!typedText && !attachments.length) || loading) return;
    const attachmentError = validateChatAttachments(attachments);
    if (attachmentError) { setError(attachmentError); return; }
    const attachmentNames = attachments.map(item => item.file.name);
    setChatInput('');
    setChatAttachments([]);
    attachments.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); });
    setMessages(prev => [...prev, { role: 'user', text: [typedText, ...attachmentNames.map(name => '📎 ' + name)].filter(Boolean).join('\n') }]);
    const controller = new AbortController();
    operationAbortRef.current = controller;
    setLoading(true); setError('');
    setProgress({ stage: 'preparing', status: '入力を処理しています', value: null, startedAt: Date.now() });
    let ocrWorker = null;
    try {
      const extracted = [];
      const recognize = async blob => {
        if (!ocrWorker) {
          setProgress({ status: 'OCRエンジンを準備しています（初回は言語データを取得します）', value: null });
          const { createWorker } = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js');
          ocrWorker = await createWorker('jpn+eng', 1, {
            workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',
            corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',
            langPath: 'https://tessdata.projectnaptha.com/4.0.0'
          });
          ocrWorkerRef.current = ocrWorker;
          throwIfAborted(controller.signal);
        }
        throwIfAborted(controller.signal);
        const result = await ocrWorker.recognize(blob);
        throwIfAborted(controller.signal);
        return result.data.text.trim();
      };
      for (let index = 0; index < attachments.length; index++) {
        throwIfAborted(controller.signal);
        const file = attachments[index].file;
        const prefix = '【添付ファイル: ' + file.name + '】';
        let content = '';
        if (file.type.startsWith('image/')) {
          setProgress({ status: (index + 1) + '/' + attachments.length + ': 画像を解析しています', value: null });
          const captionTask = TASKS.find(item => item.id === 'image-caption');
          const captionModel = selectedModels['image-caption'] || captionTask.model;
          let ocrResult;
          let captionResult;
          if (isMobileDevice(navigator)) {
            // モバイルではOCRと画像説明モデルを同時に動かさず、メモリ使用量を抑える。
            ocrResult = (await Promise.allSettled([recognize(file)]))[0];
            await ocrWorker?.terminate().catch(() => {});
            if (ocrWorkerRef.current === ocrWorker) ocrWorkerRef.current = null;
            ocrWorker = null;
            throwIfAborted(controller.signal);
            captionResult = (await Promise.allSettled([
              workerRequest('run', { ...captionTask, model: captionModel }, { image: file })
            ]))[0];
          } else {
            [ocrResult, captionResult] = await Promise.allSettled([
              recognize(file),
              workerRequest('run', { ...captionTask, model: captionModel }, { image: file })
            ]);
          }
          throwIfAborted(controller.signal);
          if (captionResult.status === 'rejected') throw captionResult.reason;
          const ocrText = ocrResult.status === 'fulfilled' ? ocrResult.value : '';
          const captionData = captionResult.value;
          const caption = Array.isArray(captionData) ? captionData[0]?.generated_text : captionData?.generated_text || captionData?.[0]?.generated_text || '';
          content = [
            ocrText ? '【画像内の文字】\n' + ocrText : '【画像内の文字】検出できませんでした。' + (ocrResult.status === 'rejected' ? ' OCRライブラリを読み込めませんでした。' : ''),
            caption ? '【画像のAI説明】\n' + caption : ''
          ].filter(Boolean).join('\n\n');          if (!content) throw new Error(file.name + ': 画像を解析できませんでした。');
        } else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
          setProgress({ status: (index + 1) + '/' + attachments.length + ': PDFを解析しています', value: null });
          const loadingTask = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
          const abortPdfLoading = () => { loadingTask.destroy().catch(() => {}); };
          controller.signal.addEventListener('abort', abortPdfLoading, { once: true });
          let pdf = null;
          try {
            pdf = await loadingTask.promise;
            throwIfAborted(controller.signal);
            if (pdf.numPages > 20) throw new Error(file.name + ': PDFは20ページまで対応しています。');
            const pages = [];
            let ocrPages = 0;
            for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
              throwIfAborted(controller.signal);
              const page = await pdf.getPage(pageNumber);
              try {
                throwIfAborted(controller.signal);
                const textContent = await page.getTextContent();
                throwIfAborted(controller.signal);
                let pageText = textContent.items.map(item => item.str || '').join(' ').trim();
                if (!pageText && ocrPages < 10) {
                  ocrPages++;
                  const viewport = page.getViewport({ scale: 1.5 });
                  const canvas = document.createElement('canvas');
                  canvas.width = Math.ceil(viewport.width);
                  canvas.height = Math.ceil(viewport.height);
                  let imageBlob = null;
                  try {
                    const context = canvas.getContext('2d', { willReadFrequently: true });
                    await page.render({ canvasContext: context, viewport }).promise;
                    throwIfAborted(controller.signal);
                    imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
                  } finally {
                    canvas.width = 0;
                    canvas.height = 0;
                  }
                  if (imageBlob) pageText = await recognize(imageBlob);
                  throwIfAborted(controller.signal);
                }
                if (pageText) pages.push('[ページ ' + pageNumber + ']\n' + pageText);
              } finally {
                page.cleanup();
              }
            }
            content = pages.join('\n\n');
            if (!content) throw new Error(file.name + ': PDFから文字を抽出できませんでした。');
            if (ocrPages === 10 && pdf.numPages > 10) content += '\n\n（OCRは最大10ページまで実行しました）';
          } finally {
            controller.signal.removeEventListener('abort', abortPdfLoading);
            try {
              if (pdf) await pdf.destroy();
              else await loadingTask.destroy();
            } catch {}
          }
        } else {
          content = await readTextAttachment(file);
        }
        extracted.push(prefix + '\n' + content);
      }
      throwIfAborted(controller.signal);
      const combinedContent = extracted.join('\n\n');
      const attachmentContent = combinedContent.slice(0, 50000) + (combinedContent.length > 50000 ? '\n\n（文字数上限のため、以降を省略しました）' : '');
      const text = [typedText, attachmentContent].filter(Boolean).join('\n\n');
      const task = { ...TASKS[0], model: selectedModels.chat || TASKS[0].model };
      const conversation = [...messages, { role: 'user', text }];
      const toolGuide = toolsEnabled
        ? '\n利用可能なツール:\n' + TOOL_DEFINITIONS.filter(tool => !tool.name.startsWith('github_') || githubUser).map(tool => JSON.stringify(tool)).join('\n') +
          '\n必要な場合だけ <tool_call>{"name":"ツール名","arguments":{...}}</tool_call> の形式で1件だけ出力してください。ツール要求以外の文章は付けずに終了してください。github_commit_file は書き込み前に必ずユーザー確認が入ります。GitHub未接続ならGitHubツールは使用しないでください。不要なら通常回答してください。'
        : '';
      const prompt = [
        { role: 'system', content: 'あなたは親切で正確な日本語アシスタントです。簡潔で正確に回答してください。' + toolGuide },
        ...buildChatContext(conversation, chatContextLimit, chatMessageLimit)
      ];
      throwIfAborted(controller.signal);
      activeRequestRef.current = 'chat';
      const assistantIndex = messages.length + 1;
      setMessages(prev => [...prev, { role: 'assistant', text: '', thinking: '' }]);
      let streamedText = '';
      const streamIntoMessage = chunk => {
        streamedText += chunk;
        setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: message.text + chunk } : message));
      };
      if (toolsEnabled) {
        const first = await workerRequest('chat', task, { messages: prompt, thinkingMode: thinkingMode && selectedChatProfile.thinking });
        throwIfAborted(controller.signal);
        const call = parseToolCall(first.answer || '');
        if (call) {
          const approved = call.name !== 'github_commit_file' || window.confirm('GitHubへファイルを保存してコミットします。\\n\\nリポジトリ: ' + call.arguments.owner + '/' + call.arguments.repo + '\\nファイル: ' + call.arguments.path + '\\nブランチ: ' + (call.arguments.branch || '既定ブランチ') + '\\nコミット: ' + call.arguments.message + '\\n\\n--- 保存内容 ---\\n' + call.arguments.content + '\\n\\nこの内容で実行しますか？');
          if (!approved) {
            setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: 'GitHubへの変更はキャンセルしました。' } : message));
            return;
          }
          throwIfAborted(controller.signal);
          const toolResult = await executeTool(call, { approved });
          setMessages(prev => prev.map((message, index) => index === assistantIndex
            ? { ...message, text: 'ローカルツール「' + call.name + '」を実行しました。結果を整理しています…' }
            : message));
          const followup = [
            ...prompt,
            { role: 'assistant', content: first.answer },
            { role: 'user', content: '【ローカルツール実行結果】\n' + JSON.stringify(toolResult) + '\nこの結果を使って、ユーザーへの回答を日本語で簡潔に作成してください。ツールは追加実行しないでください。' }
          ];
          throwIfAborted(controller.signal);
          const finalResult = await workerRequest('chat', task, { messages: followup, thinkingMode: thinkingMode && selectedChatProfile.thinking }, [], streamIntoMessage);
          if (!streamedText && finalResult.answer) {
            setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: finalResult.answer, thinking: finalResult.thinking || '' } : message));
          }
        } else {
          setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: first.answer || '回答を生成できませんでした。', thinking: first.thinking || '' } : message));
        }
      } else {
        const result = await workerRequest('chat', task, { messages: prompt, thinkingMode: thinkingMode && selectedChatProfile.thinking }, [], streamIntoMessage);
        if (!streamedText) {
          const answer = typeof result?.answer === 'string' ? result.answer.trim() : '';
          setMessages(prev => prev.map((message, index) => index === assistantIndex
            ? { ...message, text: answer || 'モデルから空の回答が返されました。別のモデルを選ぶか、もう一度お試しください。', thinking: result.thinking || '' }
            : message));
        }
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        const detail = e?.message || '原因不明のエラー';
        const diagnostic = e?.diagnostic || {
          source: 'chat-main-thread',
          error: { name: e?.name || 'Error', message: detail, code: e?.code ?? null, stack: typeof e?.stack === 'string' ? e.stack : null },
          request: { task: 'chat', model: selectedChatModel.id, phase: progress?.stage || null, status: progress?.status || null },
          runtimeLogs: lumoRuntimeLogs.slice(-LUMO_RUNTIME_LOG_LIMIT),
          environment: {
            userAgent: navigator.userAgent || null,
            platform: navigator.platform || null,
            maxTouchPoints: navigator.maxTouchPoints ?? null,
            hardwareConcurrency: navigator.hardwareConcurrency ?? null,
            deviceMemory: navigator.deviceMemory ?? null,
            secureContext: window.isSecureContext ?? null,
            crossOriginIsolated: window.crossOriginIsolated ?? null,
            webAssembly: typeof WebAssembly !== 'undefined'
          }
        };
        const failureCategory = diagnostic?.failure?.category;
        const isUnsupportedBackend = failureCategory === 'unsupported-backend';
        const isOnnxInitFailure = ['onnx-runtime-initialization', 'onnx-model-session-create'].includes(failureCategory)
          || (diagnostic?.phase === 'loading'
            && diagnostic?.webgpu?.thrownType === 'number'
            && diagnostic?.wasm?.thrownType === 'number');
        const userFacingDetail = isUnsupportedBackend
          ? 'このモデルは現在の実行環境に対応していません。別のモデルを選んでください。'
          : diagnostic?.failure?.summary
            || (isOnnxInitFailure
              ? 'モデルは取得できましたが、AIエンジンの初期化に失敗しました。別のモデルを試してください。'
              : 'モデルの読み込みに失敗しました。別のモデルを試すか、技術的な診断情報を確認してください。');
        const recoveryModel = selectedChatModel.id === 'onnx-community/Qwen3-0.6B-DQ-ONNX'
          ? 'onnx-community/LFM2.5-350M-ONNX' : null;
        diagnostic.runtimeLogs = [
          ...lumoRuntimeLogs.slice(-LUMO_RUNTIME_LOG_LIMIT),
          ...(Array.isArray(diagnostic.runtimeLogs) ? diagnostic.runtimeLogs : [])
        ].slice(-LUMO_RUNTIME_LOG_LIMIT);
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant' && !last.text) {
            return [...prev.slice(0, -1), { ...last, text: '回答を生成できませんでした。\n\n' + userFacingDetail + '\n\n詳しい原因は「技術的な診断情報」を確認してください。', diagnostic, recoveryModel }];
          }
          return [...prev, { role: 'assistant', text: '回答を生成できませんでした。\n\n' + userFacingDetail + '\n\n詳しい原因は「技術的な診断情報」を確認してください。', diagnostic, recoveryModel }];
        });
      }
    } finally {
      await ocrWorker?.terminate().catch(() => {});
      if (ocrWorkerRef.current === ocrWorker) ocrWorkerRef.current = null;
      if (operationAbortRef.current === controller) operationAbortRef.current = null;
      activeRequestRef.current = null;
      setProgress(null);
      setLoading(false);
    }
  }

  function clearChat() {
    if (loading) return;
    setMessages([]);
    setChatInput('');
    setChatAttachments(current => { current.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); }); return []; });
    setChatPlusOpen(false);
    setError('');
  }

  function openTask(id) { setActive(id); setOutput(null); setInput(''); setGenerationLyrics(''); setImageFile(null); setImagePreview(''); setAudioFile(null); setAudioPreview('');  setError(''); setProgress(null); setSidebarOpen(false); }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><img src="./lumo-icon.svg" alt="" /></div><div><strong>Lumo</strong><small>AI WORKSPACE</small></div></div>
      <button className={`nav-item ${active === 'home' ? 'active' : ''}`} onClick={() => {setActive('home');setSidebarOpen(false);}}><Icon name="fa-house" />ホーム</button>
      <div className="nav-label">ワークスペース</div>
      <button className={`nav-item ${active === 'chat' ? 'active' : ''}`} onClick={() => openTask('chat')}><Icon name="fa-comments" />AIチャット <span className="nav-badge">AI</span></button>
      <button className="nav-item" onClick={() => {setActive('models');setSidebarOpen(false);}}><Icon name="fa-cubes" />モデルライブラリ</button>
      <div className="nav-label">ツール</div>
      <button className={'nav-item ' + (active === 'debug' ? 'active' : '')} onClick={() => {setActive('debug');setSidebarOpen(false);}}><Icon name="fa-bug" />デバッグツール</button>
      {TASKS.slice(1).map(t => <button key={t.id} className={`nav-item ${active === t.id ? 'active' : ''}`} onClick={() => openTask(t.id)}><Icon name={t.icon} />{t.name}{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="loaded-dot" />}</button>)}
      <div className="sidebar-spacer" />
      
      <div className="sidebar-footer"><span>Lumo</span><span>v{APP_VERSION}</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu" onClick={() => setSidebarOpen(v => !v)} aria-label="メニュー"><Icon name="fa-bars" /></button><div className="breadcrumb">ワークスペース <Icon name="fa-chevron-right" /> <strong>{active === 'home' ? 'ホーム' : active === 'models' ? 'モデルライブラリ' : active === 'debug' ? 'デバッグツール' : activeTask?.name}</strong></div><div className="top-actions"><button className="avatar" title="設定" aria-label="設定を開く" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(true)}><Icon name="fa-sliders" /></button></div></header>
      {active === 'debug' && <DebugTool />}
      {active === 'home' && <section className="page">
        <div className="hero"><div className="hero-copy"><div className="eyebrow"><span className="pulse" /> YOUR PRIVATE AI STUDIO</div><h1>AIを、もっと自由に。<br/><span>ブラウザの中に。</span></h1><p>モデルを選んで、すぐに実行。データを外に送らない、あなただけのAIワークスペース。</p><button className="primary-button" onClick={() => openTask('chat')}>AIチャットを始める <Icon name="fa-arrow-right" /></button></div><div className="hero-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="core"><Icon name="fa-brain" /></div><span className="orbit-chip chip-one"><Icon name="fa-comment-dots" /></span><span className="orbit-chip chip-two"><Icon name="fa-image" /></span><span className="orbit-chip chip-three"><Icon name="fa-wave-square" /></span><span className="orbit-chip chip-four"><Icon name="fa-language" /></span></div><div className="hero-glow" /></div>
        <div className="section-title"><div><span className="eyebrow muted-eyebrow">EXPLORE TOOLS</span><h2>AIツール</h2><p>目的に合わせて、AI機能を選択できます。</p></div><button className="text-link" onClick={() => setActive('models')}>モデル一覧 <Icon name="fa-arrow-right" /></button></div>
        <div className="tool-grid">{TASKS.map(t => <button key={t.id} className="tool-card" onClick={() => openTask(t.id)}><div className={`tool-icon ${t.color}`}><Icon name={t.icon} /></div><div className="tool-card-title"><strong>{t.name}</strong>{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="ready-tag">準備済み</span>}</div><p>{t.desc}</p><div className="tool-card-foot"><span>{t.group}</span><Icon name="fa-arrow-up-right-from-square" /></div></button>)}</div>
        <div className="bottom-grid"><div className="info-panel"><div className="info-icon"><Icon name="fa-lock" /></div><div><strong>プライバシーを、デフォルトに。</strong><p>入力したテキストやファイルはブラウザ内で処理。AIモデルも端末にキャッシュされます。</p></div></div><div className="info-panel"><div className="info-icon blue"><Icon name="fa-microchip" /></div><div><strong>オープンなAIモデル</strong><p>Hugging Face Hubで公開されているモデルを活用。必要なモデルだけを読み込みます。</p></div></div></div>
      </section>}
      {active === 'models' && <section className="page"><div className="page-heading models-page-heading"><h1>モデル</h1><div className="model-summary"><strong>{TASKS.filter(t => loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model))).length}<small> / {TASKS.length}</small></strong></div></div><div className="model-toolbar"><div className="model-search"><Icon name="fa-magnifying-glass"/><input value={modelQuery} onChange={e => setModelQuery(e.target.value)} placeholder="モデルを検索"/></div><div className="model-filters">{GROUPS.map(g => <button key={g} className={modelGroup === g ? 'selected' : ''} onClick={() => setModelGroup(g)}>{g}</button>)}</div></div><div className="model-list">{filteredTasks.map(t => <div className="model-row" key={t.id}><div className={`tool-icon small ${t.color}`}><Icon name={t.icon}/></div><div className="model-info"><strong>{t.name}</strong><select className="model-row-select" value={selectedModels[t.id] || t.model} onChange={e => setSelectedModels(prev => ({...prev,[t.id]:e.target.value}))}>{(MODEL_OPTIONS[t.id] || [{id:t.model,label:t.model}]).map(m => <option key={m.id} value={m.id} disabled={t.id === 'chat' && !getModelRuntimeAdvice(m.id, deviceProfile).compatible}>{m.label}{t.id === 'chat' && !getModelRuntimeAdvice(m.id, deviceProfile).compatible ? '（この実行環境では未対応）' : ''}</option>)}</select>{(() => { const details = getTaskModelDetails(selectedModels[t.id] || t.model, t.id); return <div className="model-meta" aria-label="モデル情報"><span>開発元：{details.developer}</span><span>開発国：{details.country}{details.country === '日本' ? ' · 国産モデル' : ''}</span><span>容量：{details.size}</span>{details.quant && <span>形式：{details.quant}</span>}</div>; })()}</div><span className={loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? 'model-state ready' : loadingModels.includes(t.id) ? 'model-state loading' : 'model-state'}>{t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '● 端末音声' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '● 読み込み済み' : loadingModels.includes(t.id) ? '準備中…' : '未読み込み'}</span><button className="secondary-button" disabled={loadingModels.includes(t.id) || ['image-generate','video-generate','music-generate'].includes(t.id) || (t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja')} onClick={async () => {try {await loadModel({...t,model:selectedModels[t.id] || t.model});} catch(e) {setError(e?.message || 'モデルの読み込みに失敗しました');} }}>{['image-generate','video-generate','music-generate'].includes(t.id) ? '実行時に準備' : t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '追加モデル不要' : loadingModels.includes(t.id) ? '読込中' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '準備済み' : '読み込む'}</button><button className="model-open" onClick={() => openTask(t.id)} aria-label={t.name + 'を開く'}><Icon name="fa-arrow-up-right-from-square"/></button></div>)}{filteredTasks.length === 0 && <div className="model-empty">該当するモデルがありません。</div>}</div><p className="model-note"><HelpTip label="モデルの読み込みについて">モデルは初回読み込み時にHugging Faceから取得され、ブラウザキャッシュに保存されます。読み込み済み表示は現在のタブ内で有効です。</HelpTip></p>{error && <div className="error-box">{error}</div>}</section>}
      {activeTask && active !== 'home' && active !== 'models' && active !== 'chat' && <section className="page tool-page"><div className="tool-toolbar"><div className="tool-toolbar-title"><h1>{activeTask.name}</h1></div><div className="tool-toolbar-model"><label><span>モデル</span><select value={activeTask.model} onChange={e => {setSelectedModels(prev => ({...prev,[activeTask.id]:e.target.value}));setOutput(null);}}>{(MODEL_OPTIONS[activeTask.id] || [{id:activeTask.model,label:activeTask.model}]).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>{(() => { const details = getTaskModelDetails(activeTask.model, activeTask.id); return <HelpTip label="モデル情報">{details.country} / {details.developer}<br/>{details.focus}<br/>{details.quant} ・ {details.size}<br/>{details.description}<br/>{details.estimateNote}</HelpTip>; })()}</div></div><div className="workbench">{activeTask.id === 'image-generate' || activeTask.id === 'video-generate' || activeTask.id === 'music-generate' ? <div className="generation-input-area">
          <label className="generation-prompt-label">{activeTask.id === 'image-generate' ? '画像のイメージ' : activeTask.id === 'video-generate' ? '動画のシーン・動き' : '音楽のスタイル・雰囲気'}
            <textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder={activeTask.id === 'image-generate' ? '例：雨上がりの京都の路地、夕暮れの柔らかな光、映画のワンシーンのような写真' : activeTask.id === 'video-generate' ? '例：桜の花びらが舞う京都の川沿いを、カメラがゆっくり進む' : '例：日本語のシティポップ、明るいシンセ、懐かしい夏の夜の雰囲気'}/>
          </label>
          {activeTask.id === 'image-generate' && <label className="generation-prompt-label">画像サイズ
            <select className="translate-language-select" value={imageResolution} onChange={e => setImageResolution(Number(e.target.value))}>
              <option value={512}>512 × 512（軽量・推奨）</option>
              <option value={768}>768 × 768（標準）</option>
              <option value={1024}>1024 × 1024（高解像度）</option>
            </select>
          </label>}
          {activeTask.id === 'image-generate' && <label className="generation-prompt-label">シード値（任意・再現用）
            <input className="translate-language-select" type="number" min="0" max="2147483647" step="1" value={generationSeed} onChange={e => setGenerationSeed(e.target.value)} placeholder="空欄ならランダム"/>
            <small>同じモデル・プロンプト・サイズ・シード値なら、同じ画像を再生成しやすくなります。</small>
          </label>}
          {activeTask.id === 'music-generate' && <label className="generation-prompt-label">歌詞（任意）
            <textarea className="generation-lyrics" value={generationLyrics} onChange={e => setGenerationLyrics(e.target.value)} placeholder={'[Verse]\nここに歌詞を入力\n\n[Chorus]\nサビの歌詞'}/>
          </label>}
          <p className="generation-notice">{activeTask.id === 'image-generate' ? '初回は約3.9GBを取得します。GPUの対応確認後にモデルを取得し、CPU offloadでGPUメモリ使用量を抑えます。生成サイズを大きくすると失敗しやすくなります。' : activeTask.id === 'video-generate' ? '実験機能です。モデル約6.7GB。短い低解像度クリップでもGPU負荷が非常に高くなります。' : '実験機能です。モデル約10.8GB。20秒の音楽を生成するため、十分なGPUメモリが必要です。'}</p>
        </div> : activeTask.id === 'audio-transcribe' ? <div className="audio-input-area"><label className="image-dropzone"><Icon name="fa-file-audio"/><strong>{audioFile ? audioFile.name : '音声ファイルを選択'}</strong><span>WAV・MP3・M4A・WebMなど</span><input type="file" accept="audio/*" onChange={e => {const file=e.target.files?.[0];if(file){setAudioFile(file);setAudioPreview(URL.createObjectURL(file));setOutput(null);}}}/></label><div className="record-controls"><button className="secondary-button" disabled={recording} onClick={async () => {try {const stream=await navigator.mediaDevices.getUserMedia({audio:true});streamRef.current=stream;const recorder=new MediaRecorder(stream);recorderRef.current=recorder;const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType || 'audio/webm'});setAudioFile(blob);setAudioPreview(URL.createObjectURL(blob));stream.getTracks().forEach(t=>t.stop());streamRef.current=null;setRecording(false);};recorder.start();setRecording(true);}catch(e){setError('マイクを開始できませんでした。HTTPS接続とマイク権限を確認してください。 '+e.message);}}}><Icon name="fa-microphone"/> 録音開始</button><button className="secondary-button" disabled={!recording} onClick={()=>recorderRef.current?.stop()}><Icon name="fa-stop"/> 録音停止</button><span>{recording ? '録音中…' : 'マイク録音も利用できます'}</span></div>{audioPreview && <audio controls src={audioPreview} className="audio-player"/>}</div> : activeTask.id === 'audio-speech' ? <div className="tts-input-area"><textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="読み上げたい文章を入力してください..."/><HelpTip label="音声合成について">端末・ブラウザに搭載された日本語音声を使用します。追加モデルのダウンロードは不要です。</HelpTip></div> : ['image-classify', 'image-caption'].includes(activeTask.id) ? <div className="image-input-area"><label className="image-dropzone"><Icon name="fa-cloud-arrow-up"/><strong>{imageFile ? imageFile.name : '画像を選択'}</strong><span>JPG・PNG・WebPに対応</span><input type="file" accept="image/*" onChange={e => {const file=e.target.files?.[0];if(file){setImageFile(file);setImagePreview(URL.createObjectURL(file));setOutput(null);}}}/></label>{imagePreview && <img className="image-preview" src={imagePreview} alt="選択した画像"/>}</div> : <textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="ここに文章を入力してください..." />}<div className="workbench-actions"><span className="char-count">{activeTask.id === 'audio-transcribe' ? (audioFile ? audioFile.name : '音声未選択') : ['image-classify', 'image-caption'].includes(activeTask.id) ? (imageFile ? imageFile.name : '画像未選択') : input.length.toLocaleString() + ' 文字'}</span><button className="text-link workbench-clear" onClick={() => {setInput('');setGenerationLyrics('');setOutput(null);setGenerationDiagnostic(null);setError('');setImageFile(null);setImagePreview('');setAudioFile(null);setAudioPreview('');}}>クリア</button>{loading && <button className="secondary-button" onClick={cancelCurrentOperation}><Icon name="fa-stop"/> キャンセル</button>}<button className="primary-button" disabled={(['image-classify', 'image-caption'].includes(activeTask.id) ? !imageFile : activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) || loading} onClick={runTask}>{loading ? <><Icon name="fa-spinner" className="spin"/> 処理中...</> : <><Icon name="fa-play"/> 実行する</>}</button></div></div>
        {(progress || error || output) && <div className="result-panel"><div className="result-heading"><strong><Icon name="fa-wand-magic-sparkles"/> 結果</strong>{output && <button className="text-link" onClick={() => navigator.clipboard?.writeText(JSON.stringify(output,null,2))}><Icon name="fa-copy"/> コピー</button>}</div>{progress && <div className="progress-wrap"><div className="progress-label"><span>{progress.status}</span><span>{progress.value == null ? '' : progress.value + '%'}</span></div><div className="progress-track"><span className={progress.value == null ? 'is-indeterminate' : ''} style={{width: progress.value == null ? '35%' : progress.value + '%'}} /></div><div className="progress-meta"><span>{progress.device ? progress.device.toUpperCase() : 'AI'}</span><span>{formatElapsed(progress.startedAt, clockNow)}</span></div></div>}{error && <div className="error-box">{error}</div>}{generationDiagnostic && <details className="message-error-details"><summary>技術的な診断情報</summary><div className="diagnostic-toolbar"><span>生成エラー（JSON）</span><button type="button" className="diagnostic-copy-button" onClick={() => copyText(JSON.stringify(generationDiagnostic, null, 2))}><Icon name="fa-copy"/>全文をコピー</button></div><pre>{JSON.stringify(generationDiagnostic, null, 2)}</pre></details>}{output?.kind === 'image' && <div className="generated-media"><img src={output.url} alt="AIが生成した画像"/><a className="secondary-button" href={output.url} download={output.filename}>画像を保存</a>{Number.isInteger(output.seed) && <p className="generation-seed">シード値: <code>{output.seed}</code> <button type="button" className="secondary-button" onClick={() => setGenerationSeed(String(output.seed))}>このシードを再利用</button></p>}</div>}
        {output?.kind === 'video' && <div className="generated-media"><video controls playsInline src={output.url}/><a className="secondary-button" href={output.url} download={output.filename}>動画を保存</a></div>}
        {output?.kind === 'audio' && <div className="generated-audio"><audio controls src={output.url} className="audio-player"/><a className="secondary-button" href={output.url} download={output.filename}>音楽を保存</a></div>}
        {output?.mode === 'native-ja' && <div className="generated-audio"><button className="primary-button" onClick={()=>{const utterance=new SpeechSynthesisUtterance(output.text);utterance.lang='ja-JP';speechSynthesis.cancel();speechSynthesis.speak(utterance);}}><Icon name="fa-volume-high"/> 読み上げる</button><button className="secondary-button" onClick={()=>speechSynthesis.cancel()}>停止</button></div>}{output?.text && output.mode !== 'generated-audio' && output.mode !== 'native-ja' && <pre className="output">{output.text}</pre>}{output && !output.text && !output.kind && <pre className="output">{JSON.stringify(output,null,2)}</pre>}</div>}
        <div className="model-footnote"><HelpTip label="使用モデルの詳細">使用モデル: {activeTask.model === 'native-ja' ? '端末・ブラウザ標準の日本語音声' : <a href={`https://huggingface.co/${activeTask.model}`} target="_blank" rel="noreferrer">{activeTask.model}</a>}</HelpTip></div>
      </section>}
      {active === 'chat' && <section className="page chat-page"><div className="chat-toolbar"><div className="chat-model-picker"><button type="button" className="chat-model-trigger" aria-expanded={chatModelPickerOpen} aria-haspopup="dialog" onPointerDown={() => document.activeElement instanceof HTMLElement && document.activeElement.blur()} onClick={() => setChatModelPickerOpen(value => !value)}><span className="chat-model-trigger-copy"><strong>{selectedChatModel.label}</strong></span><Icon name={chatModelPickerOpen ? 'fa-chevron-up' : 'fa-chevron-down'}/></button>{chatModelPickerOpen && <><button type="button" className="chat-model-backdrop" aria-label="モデル選択を閉じる" onClick={() => setChatModelPickerOpen(false)}/><div className="chat-model-popover" role="dialog" aria-label="チャットモデルを選択"><div className="chat-model-search"><Icon name="fa-magnifying-glass"/><input value={chatModelQuery} onChange={e => setChatModelQuery(e.target.value)} placeholder="モデル名・開発元・特徴で検索"/><span>{filteredChatModels.length}件</span></div><div className="chat-model-filters">{['おすすめ','すべて','利用可能','読込済み','超軽量','軽量','標準','日本語','実験'].map(filter => <button type="button" key={filter} className={chatModelFilter === filter ? 'selected' : ''} aria-pressed={chatModelFilter === filter} onClick={() => setChatModelFilter(filter)}><span>{filter}</span><small>{chatModelFilterCounts[filter]}</small></button>)}</div><div className="chat-model-results">{filteredChatModels.map(model => { const profile = getChatModelProfile(model); const compatibility = getModelRuntimeAdvice(model.id, deviceProfile); const selected = model.id === selectedChatModel.id; const loaded = loadedModels.includes('chat:' + model.id); return <button type="button" key={model.id} className={`chat-model-option ${selected ? 'selected' : ''}`} disabled={!compatibility.compatible} onClick={() => {setSelectedModels(prev => ({...prev,chat:model.id}));setChatModelPickerOpen(false);setChatModelQuery('');}}><span className="chat-model-option-main"><strong>{model.label}</strong><small>{profile.focus}</small>{profile.description && <small className="chat-model-description">{profile.description}</small>}<small className="chat-model-option-size">容量目安: {profile.size}</small>{compatibility.level === 'unsupported' ? <small className="chat-model-compatibility is-unsupported">この端末では利用できません: {compatibility.reason}</small> : compatibility.level === 'caution' ? <small className="chat-model-compatibility is-caution">メモリ使用量に注意</small> : null}<span className="chat-model-option-metadata"><span>開発元: {profile.developer}</span><span>開発国: {profile.country}{profile.country === '日本' ? ' · 国産モデル' : ''}</span><span>容量: {profile.size}</span><span>形式: {profile.quant}</span></span></span><span className="chat-model-option-tags">{profile.recommended && <em>おすすめ</em>}{profile.thinking && <em>Thinking</em>}{profile.japanese && <em>日本語</em>}{loaded && <em className="loaded">読込済み</em>}{selected && <Icon name="fa-check"/>}</span></button>; })}{filteredChatModels.length === 0 && <div className="chat-model-empty">条件に一致するモデルがありません。</div>}</div><div className="chat-model-footer">利用可能: 端末の実行環境に対応 · 読込済み: このブラウザにモデルのキャッシュあり · 初回実行時にダウンロードされます。</div></div></>}</div><div className="chat-toolbar-actions">{selectedChatProfile.thinking && <button type="button" className={`secondary-button chat-thinking-toggle ${thinkingMode ? "active" : ""}`} aria-pressed={thinkingMode} onClick={() => setThinkingMode(value => !value)} title="Thinkingモード">{thinkingMode ? "Thinking ON" : "Thinking OFF"}</button>}<button className="secondary-button chat-clear" onClick={clearChat} disabled={!messages.length || loading} aria-label="会話をクリア" title="会話をクリア"><Icon name="fa-trash-can"/></button></div></div>{progress && <div className="chat-operation-status"><span className="chat-operation-indicator"/><span>{progress.status}</span><strong>{formatElapsed(progress.startedAt, clockNow)}</strong>{progress.value != null && <span>{progress.value}%</span>}</div>}{error && <div className="error-box chat-error-banner">{error}</div>}<div className="chat-window"><div className="chat-messages">{messages.length === 0 && <div className="chat-empty"><div className="chat-empty-icon"><Icon name="fa-comments"/></div><h2>何から始めますか？</h2><div className="prompt-suggestions">{['アイデアを3つ提案して','Transformerモデルについて教えて','今日のタスクを整理したい'].map(s => <button key={s} onClick={() => setChatInput(s)}>{s}<Icon name="fa-arrow-up-right-from-square"/></button>)}</div></div>}{messages.map((m,i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar"><Icon name={m.role === 'user' ? 'fa-user' : 'fa-wand-magic-sparkles'}/></div><div className="message-body"><span>{m.role === 'user' ? 'あなた' : 'Lumo AI'}</span>{m.thinking && <details className="message-thinking"><summary>Thinkingの内容</summary><p>{m.thinking}</p></details>}<p>{m.text || (loading && m.role === 'assistant' ? '考えています...' : '')}</p>{m.recoveryModel && <div className="message-recovery-actions"><button type="button" className="secondary-button" onClick={() => { setSelectedModels(prev => ({ ...prev, chat: m.recoveryModel })); setError('軽量モデル LFM2.5 350M に切り替えました。入力欄からもう一度送信してください。'); }}><i className="fa-solid fa-arrow-right" aria-hidden="true"/> 軽量モデル LFM2.5 350Mに切り替える</button><small>日本語を含む9言語対応。Q4量子化モデルで、取得する重みは約294MBです。</small></div>}{m.diagnostic && <details className="message-error-details"><summary>技術的な診断情報</summary><div className="diagnostic-toolbar"><span>エラー情報（JSON）</span><button type="button" className="diagnostic-copy-button" onClick={async () => { const copied = await copyText(JSON.stringify(m.diagnostic, null, 2)); setCopiedDiagnosticId(copied ? i : null); if (copied) window.setTimeout(() => setCopiedDiagnosticId(current => current === i ? null : current), 1800); }}><Icon name={copiedDiagnosticId === i ? 'fa-check' : 'fa-copy'}/>{copiedDiagnosticId === i ? 'コピーしました' : '全文をコピー'}</button></div><pre>{JSON.stringify(m.diagnostic, null, 2)}</pre></details>}</div></div>)}</div><div className="chat-composer">
          <div className="chat-plus-wrap">
            <button type="button" className={`chat-plus-button${chatPlusOpen ? ' is-open' : ''}`} aria-label="追加機能" aria-expanded={chatPlusOpen} onClick={() => setChatPlusOpen(value => !value)}><Icon name="fa-plus"/></button>
            {chatPlusOpen && <><button className="chat-plus-backdrop" aria-label="メニューを閉じる" onClick={() => setChatPlusOpen(false)}/><div className="chat-plus-menu" role="menu">
              <button type="button" role="menuitem" onClick={() => {setToolsEnabled(value => !value);setChatPlusOpen(false);}}><Icon name="fa-wrench"/><span>ローカルツール</span><small>{toolsEnabled ? 'ON' : 'OFF'}</small></button>
              <button type="button" role="menuitem" onClick={() => chatFileInputRef.current?.click()}><Icon name="fa-paperclip"/><span>画像・PDF・ファイルを添付</span></button>
              <input ref={chatFileInputRef} type="file" multiple accept=".txt,.md,.csv,.json,.log,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,text/plain,text/markdown,text/csv,application/json,application/pdf,image/*" hidden onChange={e => {
                const incoming = Array.from(e.target.files || []);
                setChatAttachments(current => {
                  const unique = incoming.filter(file => !current.some(item => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified));
                  const accepted = unique.filter(file => file.type.startsWith('image/') || file.type === 'application/pdf' || /\.(txt|md|csv|json|log)$/i.test(file.name));
                  const rejected = unique.filter(file => !accepted.includes(file));
                  if (rejected.length) setError('対応していないファイル形式があります。');
                  if (current.length + accepted.length > 5) { setError('添付は一度に5ファイルまでです。'); return current; }
                  if ([...current.map(item => item.file), ...accepted].reduce((sum, file) => sum + file.size, 0) > 20 * 1024 * 1024) { setError('添付ファイルの合計は20MB以下にしてください。'); return current; }
                  return [...current, ...accepted.map(file => ({ file, previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '' }))];
                });
                e.target.value = '';
                setChatPlusOpen(false);
              }}/>
            </div></>}
          </div>
          <textarea value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => {if(e.key === 'Enter' && !e.shiftKey){e.preventDefault();sendChat();}}} placeholder="メッセージを入力..." rows="1"/>
          <button type="button" className={`chat-mic-button${voiceListening ? ' is-listening' : ''}`} aria-label={voiceListening ? '音声入力を停止' : '音声入力'} title="音声入力" onClick={() => {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRecognition) { setError('このブラウザは音声入力に対応していません。'); return; }
            if (voiceListening) { recognitionRef.current?.stop(); return; }
            const recognition = new SpeechRecognition();
            const draftBeforeSpeech = chatInput;
            recognition.lang = 'ja-JP'; recognition.continuous = true; recognition.interimResults = true;
            recognition.onresult = event => {
              const transcript = Array.from(event.results).map(result => result[0]?.transcript || '').join('');
              const draft = draftBeforeSpeech.trimEnd();
              setChatInput(draft ? draft + (transcript ? ' ' + transcript : '') : transcript);
            };
            recognition.onerror = event => { setVoiceListening(false); if(event.error !== 'aborted') setError('音声入力に失敗しました: ' + event.error); };
            recognition.onend = () => setVoiceListening(false);
            recognitionRef.current = recognition;
            try { recognition.start(); setVoiceListening(true); setError(''); } catch(error) { setVoiceListening(false); setError(error.message); }
          }}><Icon name={voiceListening ? 'fa-stop' : 'fa-microphone'}/></button>
          <button type="button" className={'send-button' + (loading ? ' is-loading' : '')} disabled={!loading && !chatInput.trim() && !chatAttachments.length} onClick={loading ? cancelCurrentOperation : sendChat} aria-label={loading ? '生成を停止' : '送信'} title={loading ? '生成を停止' : '送信'}><Icon name={loading ? 'fa-stop' : 'fa-arrow-up'}/></button>
          {chatAttachments.length > 0 && <div className="chat-attachments" aria-label="添付ファイル">{chatAttachments.map(({ file, previewUrl }, index) => <div className="chat-attachment-chip" key={file.name + file.size + file.lastModified}>{previewUrl && <img src={previewUrl} alt=""/>}<Icon name={file.type.startsWith('image/') ? 'fa-image' : file.type === 'application/pdf' || /\.pdf$/i.test(file.name) ? 'fa-file-pdf' : 'fa-file-lines'}/><span>{file.name}</span><button type="button" onClick={() => setChatAttachments(current => { const removed = current[index]; if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl); return current.filter((_, itemIndex) => itemIndex !== index); })} aria-label={file.name + 'を削除'}><Icon name="fa-xmark"/></button></div>)}</div>}
        </div></div></section>}
      {settingsOpen && <div className="settings-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="settings-title"><div><span className="eyebrow muted-eyebrow">PREFERENCES</span><h2 id="settings-title">設定</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="閉じる"><Icon name="fa-xmark"/></button></div>
<div className="settings-section app-update-section"><strong>アプリの更新</strong><p>AIモデルとは別に、Lumo本体・画面・機能の更新を確認できます。更新はService Worker経由で適用されます。</p><div className="settings-current"><span>現在のバージョン</span><strong>v{APP_VERSION}</strong><small>{appRelease?.publishedAt ? `公開日: ${appRelease.publishedAt}` : 'バージョン情報'}</small></div><div className="settings-current"><span>最新バージョン</span><strong>{appRelease?.version ? `v${appRelease.version}` : '確認待ち'}</strong><small role="status">{appUpdateStatus}</small></div>{appRelease?.changes?.length > 0 && <div className="app-release-notes"><strong>最近の更新内容</strong><ul>{appRelease.changes.map((change, index) => <li key={index}>{change}</li>)}</ul></div>}<div className="settings-model-actions"><button className="secondary-button" disabled={checkingAppUpdate} onClick={checkAppUpdate}>{checkingAppUpdate ? '確認中…' : '更新を確認'}</button>{appUpdateAvailable && <button className="primary-button" onClick={applyAppUpdate}>今すぐ更新</button>}</div><small>通常は自動更新されます。「更新を確認」で配信状況を再確認できます。</small></div><div className="settings-section"><strong>AIの実行環境</strong><p>モデルを実行する環境を選択します。</p><div className="settings-options"><label><input type="radio" name="runtime" checked={preferredDevice === 'auto'} onChange={() => setPreferredDevice('auto')}/> 自動 <small>利用可能な環境を自動選択</small></label><label><input type="radio" name="runtime" checked={preferredDevice === 'webgpu'} onChange={() => setPreferredDevice('webgpu')}/> WebGPU <small>対応GPUで高速に実行</small></label><label><input type="radio" name="runtime" checked={preferredDevice === 'wasm'} onChange={() => setPreferredDevice('wasm')}/> WASM <small>GPUを使わずCPUで実行</small></label></div><div className="settings-current"><span>現在の検出状態</span><strong>{device}</strong><small>{runtimeStatus}</small></div></div><div className="settings-section"><strong>チャットのコンテキスト</strong><p>過去の会話からモデルに渡す量を調整します。画面上の履歴は消えません。</p><label className="settings-field">直近のメッセージ数<select value={chatMessageLimit} onChange={e => setChatMessageLimit(Number(e.target.value))}><option value={4}>4件</option><option value={8}>8件</option><option value={12}>12件</option><option value={16}>16件</option></select></label><label className="settings-field">文字数上限<select value={chatContextLimit} onChange={e => setChatContextLimit(Number(e.target.value))}><option value={3000}>約3,000文字</option><option value={6000}>約6,000文字</option><option value={9000}>約9,000文字</option><option value={12000}>約12,000文字</option></select></label></div><div className="settings-section"><strong>GitHub連携</strong><p>Blogitと同じGitHub OAuth App・認証中継を利用します。トークンはこのタブのセッション内だけに保持します。</p>{githubUser ? <div className="settings-current"><span>接続中</span><strong>{githubUser.login}</strong><button className="secondary-button" onClick={() => { disconnectGitHub(); setGithubUser(null); setGithubStatus('未接続'); }}>接続解除</button></div> : <button className="secondary-button" onClick={startGitHubOAuth}><i className="fa-brands fa-github" aria-hidden="true"/> GitHubに接続</button>}{githubStatus && <small>{githubStatus}</small>}<small>リポジトリ閲覧・検索・ファイル読込に対応。ファイルの作成・更新は実行前に確認します。</small></div><div className="settings-section"><strong>保存済みAIモデル</strong><p>一度ダウンロードしたモデルはこのブラウザのキャッシュから再利用します。モデル本体の登録は残したまま、キャッシュだけを消して次回読み込み時に再取得できます。</p><div className="settings-model-actions"><button className="secondary-button" disabled={refreshingModels} onClick={async () => { setRefreshingModels(true); try { const [models, storageInfo] = await Promise.all([listCachedModels(), getBrowserStorageInfo()]); setCachedModels(models); setBrowserStorageInfo(storageInfo); } finally { setRefreshingModels(false); } }}>{refreshingModels ? '確認中…' : '一覧を更新'}</button><button className="secondary-button" onClick={async () => { try { const persisted = await requestPersistentStorage(); setStoragePersistence(persisted ? 'この端末のストレージ保持が許可されました。' : 'ブラウザが永続保存を許可しませんでした。通常のキャッシュとして保存されます。'); } catch (storageError) { setStoragePersistence('保存設定を変更できませんでした: ' + (storageError?.message || String(storageError))); } }}>この端末で保持する</button></div>{storagePersistence && <small role="status">{storagePersistence}</small>}<div className="storage-overview"><div><small>保存モデル</small><strong>{cachedModels.length}件</strong></div><div><small>確認できたモデル容量</small><strong>{formatStorageBytes(cachedModels.reduce((sum, model) => sum + model.bytes, 0))}</strong></div><div><small>ブラウザ使用量</small><strong>{browserStorageInfo?.usage != null ? formatStorageBytes(browserStorageInfo.usage) : '取得不可'}</strong></div><div><small>利用上限（目安）</small><strong>{browserStorageInfo?.quota != null ? formatStorageBytes(browserStorageInfo.quota) : '取得不可'}</strong></div></div><small>モデル容量はキャッシュ応答のContent-Lengthを取得できたファイルのみの合計です。ブラウザ使用量にはアプリ本体なども含まれます。保存状態: {browserStorageInfo?.persisted == null ? '未確認' : browserStorageInfo.persisted ? '永続保存' : '通常保存（自動削除の可能性あり）'}</small>{refreshingModels && cachedModels.length === 0 ? <small>保存済みモデルを確認しています…</small> : cachedModels.length ? <div className="settings-model-list">{cachedModels.map(model => <div className="settings-model-row" key={model.id}><div><strong>{model.id}</strong><small>{model.files} ファイル · 容量 {formatStorageBytes(model.bytes)}{model.sizedFiles < model.files ? '（容量取得 ' + model.sizedFiles + '/' + model.files + ' ファイル）' : ''}</small><small className="model-runtime-state">{loadingModels.some(item => String(item).includes(model.id)) ? '読み込み中' : loadedModels.some(item => String(item).includes(model.id)) ? 'このセッションで読込済み' : '未読込'}</small></div><div className="settings-model-actions"><button className="secondary-button" disabled={Boolean(deletingModel) || clearingCache} onClick={async () => { if (!window.confirm(model.id + ' のキャッシュを削除して更新しますか？モデル一覧・選択設定は残ります。次回読み込み時にファイルを再ダウンロードします。読み込み中のAIモデルは解放されます。')) return; setDeletingModel(model.id); try { workerClientRef.current?.dispose(); workerClientRef.current = null; const removed = await deleteCachedModel(model.id); setCachedModels(await listCachedModels()); setStoragePersistence(model.id + ' のキャッシュを ' + removed + ' ファイル削除しました。次回読み込み時に再取得します。'); } catch (cacheError) { alert('キャッシュを更新できませんでした: ' + (cacheError?.message || String(cacheError))); } finally { setDeletingModel(''); } }}>{deletingModel === model.id ? '更新中…' : 'キャッシュ更新'}</button><button className="secondary-button" disabled={Boolean(deletingModel) || clearingCache} onClick={async () => { if (!window.confirm(model.id + ' の保存ファイルを削除しますか？次回利用時に再ダウンロードが必要です。')) return; setDeletingModel(model.id); try { workerClientRef.current?.dispose(); workerClientRef.current = null; await deleteCachedModel(model.id); setCachedModels(await listCachedModels()); } catch (cacheError) { alert('モデルを削除できませんでした: ' + (cacheError?.message || String(cacheError))); } finally { setDeletingModel(''); } }}>{deletingModel === model.id ? '処理中…' : '削除'}</button></div></div>)}</div> : <small>保存済みモデルはまだ見つかりません。モデルを一度読み込むとここに表示されます。</small>}<small>保存状況はブラウザの空き容量・自動削除ポリシーに左右されます。「この端末で保持する」で永続ストレージを要求できます。</small></div><div className="settings-section"><strong>アプリキャッシュ管理</strong><p>アプリ本体やService Workerのキャッシュに問題がある場合に使用します。保存済みモデルもすべて削除されます。</p><button className="secondary-button" disabled={clearingCache} onClick={async () => {
          if (clearingCache || !window.confirm('Lumoのアプリ・AIモデルのキャッシュをすべて削除して再読み込みします。よろしいですか？')) return;
          setClearingCache(true);
          try {
            await workerClientRef.current?.dispose();
            workerClientRef.current = null;
            await clearLumoCaches();
            const url = new URL(window.location.href);
            url.searchParams.set('lumo-refresh', String(Date.now()));
            window.location.replace(url.href);
          } catch (cacheError) {
            setClearingCache(false);
            alert('キャッシュを削除できませんでした: ' + (cacheError?.message || String(cacheError)));
          }
        }}>{clearingCache ? 'キャッシュを削除中…' : 'すべて削除して再読み込み'}</button><small>モデル単位の削除ではなく、アプリ関連キャッシュを一括で初期化します。</small></div><div className="settings-footer"><span>設定はこのブラウザに保存されます。</span><button className="primary-button" onClick={() => setSettingsOpen(false)}>完了</button></div></section></div>}
    </main>
  </div>;
}

class AppErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error('Lumo render error:', error); }
  render() {
    if (this.state.error) {
      const details = String(this.state.error?.stack || this.state.error);
      const copy = async () => {
        try {
          if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(details);
          else {
            const field = document.createElement('textarea');
            field.value = details; field.setAttribute('readonly', '');
            field.style.cssText = 'position:fixed;left:-9999px;top:0;font-size:16px';
            document.body.appendChild(field); field.focus(); field.select();
            const ok = document.execCommand('copy'); field.remove();
            if (!ok) throw new Error('コピーできませんでした');
          }
          alert('エラー内容をコピーしました。');
        } catch { alert('コピーできません。エラー欄を長押ししてコピーしてください。'); }
      };
      return <main style={{minHeight:'100dvh',boxSizing:'border-box',background:'#0b0d12',color:'#f2f2f5',padding:'20px',fontFamily:'sans-serif',overflowY:'auto'}}>
        <h1 style={{fontSize:'22px'}}>Lumo の画面表示でエラーが発生しました</h1>
        <p>下のエラー内容をコピーして共有してください。</p>
        <button onClick={copy} style={{position:'sticky',top:'8px',padding:'12px 18px',border:0,borderRadius:'10px',background:'#8b7cff',color:'white',fontSize:'16px',fontWeight:700}}>エラー内容をコピー</button>
        <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',wordBreak:'break-word',userSelect:'text',WebkitUserSelect:'text',touchAction:'pan-y',padding:'16px',background:'#211820',borderRadius:'8px',color:'#ffb8c0',fontSize:'12px',lineHeight:1.55}}>{details}</pre>
        <button onClick={() => location.reload()} style={{padding:'12px 18px',borderRadius:'10px',background:'transparent',border:'1px solid #777',color:'white'}}>ページを再読み込み</button>
      </main>;
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (rootElement) { rootElement.replaceChildren(); createRoot(rootElement).render(<AppErrorBoundary><App /></AppErrorBoundary>); }

import React, { Component, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createRoot, createPortal } from 'react-dom/client';
import './style.css';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
import { parseToolCall, executeTool, TOOL_DEFINITIONS } from './tools.js';
import { startGitHubOAuth, completeGitHubOAuth, getGitHubProfile, disconnectGitHub, hasGitHubSession } from './github.js';

const TASKS = [
  { id: 'chat', name: 'AIチャット', desc: 'ローカルモデルと自由に会話', icon: 'fa-comments', group: '生成AI', color: 'violet', model: 'onnx-community/Qwen3-0.6B-DQ-ONNX', task: 'text-generation', status: '準備中' },
  { id: 'summarize', name: '文章要約', desc: '長い文章を短く整理', icon: 'fa-align-left', group: '文章AI', color: 'blue', model: 'Xenova/distilbart-cnn-6-6', task: 'summarization' },
  { id: 'sentiment', name: '感情分析', desc: '文章のポジティブ・ネガティブを判定', icon: 'fa-face-smile', group: '文章AI', color: 'amber', model: 'Xenova/distilbert-base-uncased-finetuned-sst-2-english', task: 'sentiment-analysis' },
  { id: 'translate', name: '翻訳', desc: '日本語から英語へ翻訳', icon: 'fa-language', group: '文章AI', color: 'green', model: 'Xenova/opus-mt-ja-en', task: 'translation' },
  { id: 'embedding', name: '特徴量抽出', desc: '文章をベクトルに変換', icon: 'fa-vector-square', group: '解析', color: 'pink', model: 'Xenova/all-MiniLM-L6-v2', task: 'feature-extraction' },
  { id: 'image-classify', name: '画像分類', desc: '画像に写っているものをAIが判定', icon: 'fa-camera', group: '画像AI', color: 'blue', model: 'Xenova/vit-base-patch16-224', task: 'image-classification' },
  { id: 'image-caption', name: '画像説明', desc: '画像の内容を自然な文章で説明', icon: 'fa-image', group: '画像AI', color: 'pink', model: 'Xenova/vit-gpt2-image-captioning', task: 'image-to-text' },
  { id: 'audio-transcribe', name: '音声文字起こし', desc: '音声ファイルやマイク録音をテキスト化', icon: 'fa-file-audio', group: '音声AI', color: 'green', model: 'Xenova/whisper-tiny', task: 'automatic-speech-recognition' },
  { id: 'audio-speech', name: '音声合成', desc: 'テキストを音声に変換して再生・保存', icon: 'fa-volume-high', group: '音声AI', color: 'amber', model: 'native-ja', task: 'text-to-speech' },
];

const MODEL_OPTIONS = {
 chat: [
  {id:'onnx-community/SmolLM-135M-Instruct-ONNX',label:'SmolLM 135M（超軽量・実験）'},
  {id:'Xenova/OpenELM-270M-Instruct',label:'OpenELM 270M（超軽量・珍しい）'},
  {id:'onnx-community/LFM2.5-350M-ONNX',label:'Liquid LFM2.5 350M（軽量・多言語）'},
  {id:'onnx-community/SmolLM2-360M-Instruct',label:'SmolLM2 360M（軽量）'},
  {id:'onnx-community/Qwen2.5-0.5B-Instruct',label:'Qwen2.5 0.5B（軽量・日本語向け）'},
  {id:'onnx-community/Qwen3-0.6B-ONNX',label:'Qwen3 0.6B（軽量・新世代）'},
  {id:'onnx-community/Qwen3-0.6B-DQ-ONNX',label:'Qwen3 0.6B DQ（スマホ向け・日本語対応・推奨）'},
  {id:'onnx-community/Qwen3-0.6B-Instruct-ONNX',label:'Qwen3 0.6B Instruct（実験）'},
  {id:'onnx-community/Qwen2.5-1.5B-Instruct',label:'Qwen2.5 1.5B（標準）'},
  {id:'onnx-community/SmolLM2-1.7B-Instruct',label:'SmolLM2 1.7B（標準）'},
  {id:'onnx-community/Llama-3.2-1B-Instruct-q4f16',label:'Llama 3.2 1B（多言語・量子化）'},
  {id:'onnx-community/granite-4.0-1b-ONNX-web',label:'IBM Granite 4.0 1B（多言語・珍しい）'},
  {id:'onnx-community/Apertus-v1.1-1.5B-Instruct-ONNX',label:'Apertus 1.5B（多言語・研究向け）'},
  {id:'onnx-community/LFM2-2.6B-ONNX',label:'Liquid LFM2 2.6B（高性能・大容量）'},
  {id:'onnx-community/sarashina2.2-0.5b-instruct-v0.1-ONNX',label:'Sarashina 2.2 0.5B（日本製・日本語特化）'},
  {id:'onnx-community/TinySwallow-1.5B-Instruct-ONNX',label:'TinySwallow 1.5B（日本発・日本語強化）'},
  {id:'onnx-community/Qwen2-0.5B-Instruct-ONNX',label:'Qwen2 0.5B（軽量・旧世代）'}
],
 summarize: [
  {id:'Xenova/distilbart-cnn-6-6',label:'DistilBART CNN（軽量）'},
  {id:'Xenova/distilbart-cnn-12-6',label:'DistilBART CNN 12-6'},
  {id:'Xenova/bart-large-cnn',label:'BART Large CNN（大容量）'}
],
 sentiment: [
  {id:'Xenova/distilbert-base-uncased-finetuned-sst-2-english',label:'DistilBERT SST-2（英語）'},
  {id:'lxyuan/distilbert-base-multilingual-cased-sentiments-student',label:'Multilingual Sentiment'},
  {id:'Xenova/bert-base-multilingual-uncased-sentiment',label:'BERT Multilingual 5段階評価'},
  {id:'Xenova/twitter-roberta-base-sentiment-latest',label:'Twitter RoBERTa Sentiment'}
],
 translate: [
  {id:'Xenova/opus-mt-ja-en',label:'OPUS-MT 日本語→英語'},
  {id:'Xenova/opus-mt-en-ja',label:'OPUS-MT 英語→日本語'}
],
 embedding: [
  {id:'Xenova/all-MiniLM-L6-v2',label:'MiniLM L6（軽量・英語）'},
  {id:'Xenova/multilingual-e5-small',label:'Multilingual E5 Small（多言語）'},
  {id:'Xenova/paraphrase-multilingual-MiniLM-L12-v2',label:'Multilingual MiniLM L12'},
  {id:'Xenova/bge-small-en-v1.5',label:'BGE Small（英語検索向け）'}
],
 'image-classify': [
  {id:'Xenova/mobilenet_v4_conv_small',label:'MobileNet V4 Small（軽量）'},
  {id:'Xenova/vit-base-patch16-224',label:'ViT Base'},
  {id:'Xenova/convnext-tiny-224',label:'ConvNeXt Tiny'},
  {id:'Xenova/resnet-50',label:'ResNet-50'}
],
 'image-caption': [
  {id:'Xenova/vit-gpt2-image-captioning',label:'ViT-GPT2（軽量）'},
  {id:'Xenova/blip-image-captioning-base',label:'BLIP Base'}
],
 'audio-transcribe': [
  {id:'Xenova/whisper-tiny',label:'Whisper Tiny（超軽量）'},
  {id:'Xenova/whisper-base',label:'Whisper Base（標準）'},
  {id:'Xenova/whisper-small',label:'Whisper Small（高精度）'},
  {id:'Xenova/whisper-medium',label:'Whisper Medium（高精度・大容量）'}
],
 'audio-speech': [{id:'native-ja',label:'端末の日本語音声（追加モデル不要）'}]
};

const GROUPS = ['すべて', '生成AI', '文章AI', '解析', '画像AI', '音声AI'];


function getModelDetails(modelId) {
  const catalog = {
    'onnx-community/SmolLM-135M-Instruct-ONNX': {country:'アメリカ',developer:'Hugging Face',focus:'超軽量。短い質問や簡単な文章生成向け。',description:'メモリを抑えて動かしたい端末向けの小型モデル。複雑な指示には不向き。'},
    'Xenova/OpenELM-270M-Instruct': {country:'アメリカ',developer:'Apple',focus:'研究・軽量推論',description:'Appleが公開した効率重視の小型言語モデル。実験的な用途にも。'},
    'onnx-community/LFM2.5-350M-ONNX': {country:'アメリカ',developer:'Liquid AI',focus:'軽量・多言語',description:'Liquid AIの小型モデル。応答速度や端末内実行を重視。'},
    'onnx-community/SmolLM2-360M-Instruct': {country:'フランス',developer:'Hugging Face',focus:'軽量・日常的な指示',description:'小型ながら要約や簡単な会話などを狙ったモデル。'},
    'onnx-community/Qwen2.5-0.5B-Instruct': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'軽量・多言語',description:'小型Qwen。日本語を含む多言語の簡単な会話や指示に。'},
    'onnx-community/Qwen3-0.6B-ONNX': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'軽量・推論',description:'Qwen3世代の小型モデル。短い質問や推論タスクを試したい場合に。'},
    'onnx-community/Qwen3-0.6B-DQ-ONNX': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'スマホ向け・日本語を含む多言語',description:'Qwen3 0.6Bを4bit系に量子化した軽量版。ONNX一式は約370MB。スマホでの日本語チャットを優先する場合の推奨候補。'},
    'onnx-community/Qwen3-0.6B-Instruct-ONNX': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'軽量・指示追従（実験）',description:'Qwen3 0.6BのONNX派生版。変換形式や動作互換性は要検証。'},
    'onnx-community/Qwen2.5-1.5B-Instruct': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'汎用・多言語',description:'小型モデルの中では比較的余裕があり、会話や文章作成向け。'},
    'onnx-community/SmolLM2-1.7B-Instruct': {country:'フランス',developer:'Hugging Face',focus:'汎用・文章生成',description:'SmolLM2シリーズの上位サイズ。軽さと応答品質のバランス型。'},
    'onnx-community/Llama-3.2-1B-Instruct-q4f16': {country:'アメリカ',developer:'Meta',focus:'汎用・多言語',description:'Llama 3.2の小型指示モデル。幅広い会話タスク向け。'},
    'onnx-community/granite-4.0-1b-ONNX-web': {country:'アメリカ',developer:'IBM',focus:'汎用・業務タスク',description:'IBM Graniteシリーズの小型モデル。業務文書や指示処理の候補。'},
    'onnx-community/Apertus-v1.1-1.5B-Instruct-ONNX': {country:'スイス',developer:'Swiss AI Initiative（ETH Zürich・EPFL等）',focus:'多言語・研究',description:'スイスの研究機関を中心に開発されたオープンな多言語モデル。'},
    'onnx-community/LFM2-2.6B-ONNX': {country:'アメリカ',developer:'Liquid AI',focus:'汎用・高容量',description:'Liquid AIの大きめのモデル。端末メモリに余裕がある場合向け。'},
    'onnx-community/sarashina2.2-0.5b-instruct-v0.1-ONNX': {country:'日本',developer:'SB Intuitions',focus:'日本語特化',description:'日本語タスクを重視して学習された国産の小型モデル。'},
    'onnx-community/TinySwallow-1.5B-Instruct-ONNX': {country:'日本',developer:'Sakana AI・Swallowチーム',focus:'日本語強化',description:'Qwen系を土台に日本語データで強化した小型モデル。'},
    'onnx-community/Qwen2-0.5B-Instruct-ONNX': {country:'中国',developer:'Alibaba Cloud（Qwenチーム）',focus:'軽量・多言語（旧世代）',description:'Qwen2世代の小型モデル。新しいQwen系との比較用にも。'}
  };
  const known = catalog[modelId] || {country:'要確認',developer:'モデルカード参照',focus:'用途はモデルカードを確認',description:'開発元・用途の詳細は配布元のモデルカードを確認してください。'};
  const match = modelId.match(/(\d+(?:\.\d+)?)([BM])/i);
  const params = match ? Number(match[1]) * (match[2].toUpperCase() === 'M' ? 0.001 : 1) : null;
  const estimate = params == null ? null : params * 0.72 + 0.08;
  const format = n => n >= 1 ? n.toFixed(1) + ' GB' : Math.round(n * 1024) + ' MB';
  const size = modelId.includes('TinySwallow') ? '約1.06 GB' : estimate == null ? '要確認' : format(Math.max(0.08, estimate * 0.82)) + '〜' + format(estimate * 1.18);
  const quant = modelId.includes('q4f16') || modelId.includes('Qwen3-0.6B-ONNX') ? 'Q4 + FP16（設定）' : 'Q4（設定）';
  return { ...known, origin:known.country + '・' + known.developer, quant, size, estimateNote:'推定値。実際のダウンロード容量は配布ファイルにより異なります。' };
}


function getTaskModelDetails(modelId, taskId) {
  if (taskId === 'chat') return getModelDetails(modelId);
  const profiles = {
    summarize: { focus:'文章の要約', description:'入力文の要点を抽出して短くまとめます。長文ではモデルごとの入力上限に注意してください。' },
    sentiment: { focus:'感情・評価の分類', description:'文章の極性や感情ラベルを推定します。英語専用モデルと多言語モデルがあります。' },
    translate: { focus:'機械翻訳', description:'学習済みの言語方向に翻訳します。モデル名の ja-en / en-ja を確認してください。' },
    embedding: { focus:'文章ベクトル・意味検索', description:'文章を数値ベクトルへ変換します。類似検索やクラスタリングの前処理に利用できます。' },
    'image-classify': { focus:'画像分類', description:'画像全体を学習済みカテゴリへ分類します。物体の位置検出ではありません。' },
    'image-caption': { focus:'画像の説明文生成', description:'画像の内容を自然文で説明します。細部や文字の読み取りは保証されません。' },
    'audio-transcribe': { focus:'音声認識・文字起こし', description:'音声をテキストへ変換します。音質・話者・言語によって精度が変わります。' },
    'audio-speech': { focus:'端末標準の音声合成', description:'OS・ブラウザに搭載された音声エンジンを使います。追加のAIモデルは取得しません。' }
  };
  const profile = profiles[taskId] || { focus:'モデルカードを確認', description:'用途や対応言語は配布元のモデルカードで確認してください。' };
  const developer = modelId.startsWith('Xenova/') ? 'Xenova（Transformers.js向け配布）' : modelId.split('/')[0] || 'モデルカード参照';
  let originalDeveloper = 'モデルカード参照';
  let country = '要確認';
  if (/opus-mt/.test(modelId)) { originalDeveloper = 'Helsinki-NLP'; country = 'フィンランド'; }
  else if (/whisper-/.test(modelId)) { originalDeveloper = 'OpenAI'; country = 'アメリカ'; }
  else if (/blip-image-captioning/.test(modelId)) { originalDeveloper = 'Salesforce Research'; country = 'アメリカ'; }
  else if (/vit-base-patch16/.test(modelId)) { originalDeveloper = 'Google'; country = 'アメリカ'; }
  else if (/mobilenet_v4/.test(modelId)) { originalDeveloper = 'Google'; country = 'アメリカ'; }
  else if (/convnext/.test(modelId)) { originalDeveloper = 'Meta AI'; country = 'アメリカ'; }
  else if (/multilingual-e5/.test(modelId)) { originalDeveloper = 'Microsoft'; country = 'アメリカ'; }
  else if (/bge-small/.test(modelId)) { originalDeveloper = 'BAAI'; country = '中国'; }
  else if (/resnet-50/.test(modelId)) { originalDeveloper = 'Microsoft Research'; country = 'アメリカ'; }
  if (taskId === 'audio-speech') { originalDeveloper = 'OS・ブラウザ標準音声エンジン'; country = '端末依存'; }
  const params = modelId.match(/(\d+(?:\.\d+)?)([BM])/i);
  const amount = params ? Number(params[1]) * (params[2].toUpperCase() === 'M' ? 0.001 : 1) : null;
  const size = taskId === 'audio-speech' ? '追加DLなし' : amount == null ? 'モデルカードで要確認' : '約' + (amount * 1.05 + 0.12).toFixed(2) + ' GB（概算）';
  return {
    country, developer: originalDeveloper, distribution: developer,
    origin: country + '・' + originalDeveloper, focus: profile.focus,
    description: profile.description,
    quant: taskId === 'audio-speech' ? '端末標準' : 'Q8（Worker設定）',
    size,
    estimateNote: '容量は概算です。実際の取得サイズはONNX構成・追加ファイル・量子化方式により異なります。'
  };
}

function getChatModelProfile(model) {
  const id = model.id;
  const japanese = /sarashina|tinyswallow|qwen/i.test(id);
  const experimental = /Instruct-ONNX|DQ-ONNX|OpenELM|Apertus|granite/i.test(id);
  const params = id.match(/(\d+(?:\.\d+)?)([BM])/i);
  const size = params ? Number(params[1]) * (params[2].toUpperCase() === 'M' ? 1 : 1000) : 9999;
  const tier = size <= 400 ? '超軽量' : size <= 1000 ? '軽量' : '標準';
  const recommended = /Qwen3-0\.6B-DQ-ONNX|Qwen2\.5-0\.5B|sarashina2\.2|TinySwallow/i.test(id);
  const details = getModelDetails(id);
  return { tier, japanese, experimental, recommended, ...details };
}

function buildChatContext(messages, contextLimit, messageLimit) {
  let remaining = contextLimit;
  const selected = [];
  for (const message of messages.slice(-messageLimit).reverse()) {
    if (remaining <= 0) break;
    const content = String(message.text || '');
    const kept = content.length > remaining ? content.slice(-remaining) : content;
    if (kept) selected.push({ role: message.role, content: kept });
    remaining -= kept.length;
  }
  return selected.reverse();
}

function Icon({ name, className = '' }) { return <i className={`fa-solid ${name} ${className}`} aria-hidden="true" />; }
function HelpTip({ children, label = '説明を表示' }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const tooltipId = useId();
  const triggerRef = useRef(null);
  const contentRef = useRef(null);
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
  return <span className={'help-tip' + (open ? ' is-open' : '')}>
    <button ref={triggerRef} type="button" className="help-tip-trigger" aria-label={label} aria-expanded={open} aria-describedby={open ? tooltipId : undefined}
      onClick={() => setOpen(value => !value)}>
      <Icon name="fa-question" />
    </button>
    {open && position && createPortal(
      <span ref={contentRef} id={tooltipId} role="tooltip" className="help-tip-content is-portaled"
        style={{ position: 'fixed', left: position.left, top: position.top, width: position.width, zIndex: 10000 }}>
        {children}
      </span>,
      document.body
    )}
  </span>;
}


function App() {
  const [active, setActive] = useState('home');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('すべて');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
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
  const [chatInput, setChatInput] = useState('');
  const [chatPlusOpen, setChatPlusOpen] = useState(false);
  const [chatAttachments, setChatAttachments] = useState([]);
  const [voiceListening, setVoiceListening] = useState(false);
  const chatFileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const [selectedModels, setSelectedModels] = useState({});
  const [chatModelPickerOpen, setChatModelPickerOpen] = useState(false);
  const [chatModelQuery, setChatModelQuery] = useState('');
  const [chatModelFilter, setChatModelFilter] = useState('おすすめ');
  const [toolsEnabled, setToolsEnabled] = useState(() => localStorage.getItem('Lumo-tools-enabled') === 'true');
  const [githubUser, setGithubUser] = useState(null);
  const [githubStatus, setGithubStatus] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioPreview, setAudioPreview] = useState('');
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatContextLimit, setChatContextLimit] = useState(() => Number(localStorage.getItem('Lumo-chat-context')) || 6000);
  const [chatMessageLimit, setChatMessageLimit] = useState(() => Number(localStorage.getItem('Lumo-chat-turns')) || 8);
  const workerRef = useRef(null);
  const pendingWorkerRequestsRef = useRef(new Map());
  const activeRequestRef = useRef(null);
  const workerRequestIdRef = useRef(0);
  const activeTaskBase = TASKS.find(t => t.id === active);
  const activeTask = activeTaskBase ? { ...activeTaskBase, model: selectedModels[activeTaskBase.id] || activeTaskBase.model } : null;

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

  const filteredChatModels = useMemo(() => MODEL_OPTIONS.chat.filter(model => {
    const profile = getChatModelProfile(model);
    const matchesFilter = chatModelFilter === 'すべて'
      || (chatModelFilter === 'おすすめ' && profile.recommended)
      || (chatModelFilter === '超軽量' && profile.tier === '超軽量')
      || (chatModelFilter === '軽量' && profile.tier === '軽量')
      || (chatModelFilter === '標準' && profile.tier === '標準')
      || (chatModelFilter === '日本語' && profile.japanese)
      || (chatModelFilter === '実験' && profile.experimental);
    const haystack = [model.label, model.id, profile.origin, profile.focus, profile.quant, profile.size].join(' ').toLowerCase();
    return matchesFilter && haystack.includes(chatModelQuery.toLowerCase());
  }), [chatModelFilter, chatModelQuery]);
  const selectedChatModel = MODEL_OPTIONS.chat.find(model => model.id === (selectedModels.chat || TASKS[0].model)) || MODEL_OPTIONS.chat[0];
  const selectedChatProfile = getChatModelProfile(selectedChatModel);

  const filteredTasks = useMemo(() => TASKS.filter(t =>
    (modelGroup === 'すべて' || t.group === modelGroup) &&
    (t.name + t.desc + t.model + t.task).toLowerCase().includes(modelQuery.toLowerCase())
  ), [modelGroup, modelQuery]);

  function workerRequest(action, task, data = {}, transfer = [], onChunk) {
    return new Promise((resolve, reject) => {
      if (typeof Worker === 'undefined') {
        reject(new Error('このブラウザではWeb Workerを利用できません。'));
        return;
      }
      if (!workerRef.current) {
        const worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = event => {
          const message = event.data || {};
          if (message.type === 'unloaded') {
            setLoadedModels(prev => prev.filter(key => key !== message.pipelineKey));
            return;
          }
          const pending = pendingWorkerRequestsRef.current.get(message.requestId);
          if (!pending) return;
          if (message.type === 'chunk') {
            pending.onChunk?.(message.text || '');
            return;
          }
          if (message.type === 'progress') {
            const p = message.progress || {};
            setProgress({
              status: p.status === 'progress' ? 'モデルをダウンロード中' : p.status === 'ready' ? 'モデル準備完了' : 'モデルを準備しています',
              value: p.status === 'progress' ? Math.round(p.progress || 0) : p.status === 'ready' ? 100 : null
            });
            return;
          }
          if (message.type === 'loaded') {
            setDevice(message.device === 'webgpu' ? 'WebGPU' : 'WASM');
            setRuntimeStatus(`${pending.task.name} は ${message.device.toUpperCase()} で実行します`);
            setLoadedModels(prev => prev.includes(message.pipelineKey) ? prev : [...prev, message.pipelineKey]);
            if (pending.action === 'load') {
              clearTimeout(pending.timeoutId);
              pending.resolve(message);
              pendingWorkerRequestsRef.current.delete(message.requestId);
            }
          } else if (message.type === 'result') {
            clearTimeout(pending.timeoutId);
            pending.resolve(message.result);
            pendingWorkerRequestsRef.current.delete(message.requestId);
          } else if (message.type === 'error') {
            clearTimeout(pending.timeoutId);
            pending.reject(new Error(message.error || 'Workerで処理に失敗しました。'));
            pendingWorkerRequestsRef.current.delete(message.requestId);
          }
        };
        const failWorker = error => {
          for (const [id, item] of pendingWorkerRequestsRef.current) {
            clearTimeout(item.timeoutId);
            item.reject(error);
            pendingWorkerRequestsRef.current.delete(id);
          }
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          setLoadedModels([]);
          setLoadingModels([]);
          setProgress(null);
        };
        worker.onerror = event => {
          const location = event.filename ? ` (${event.filename}:${event.lineno || 0}:${event.colno || 0})` : '';
          failWorker(new Error((event.message || 'AI Workerで予期しないエラーが発生しました。') + location));
        };
        worker.onmessageerror = () => {
          failWorker(new Error('AI Workerとのデータ通信に失敗しました。ページを再読み込みしてお試しください。'));
        };
        workerRef.current = worker;
      }
      const requestId = ++workerRequestIdRef.current;
      const timeoutId = setTimeout(() => {
        const pending = pendingWorkerRequestsRef.current.get(requestId);
        if (!pending) return;
        const error = new Error('AI処理の応答が10分間ありませんでした。モデルの読み込みやメモリ不足で停止した可能性があります。');
        for (const [id, item] of pendingWorkerRequestsRef.current) {
          clearTimeout(item.timeoutId);
          item.reject(error);
          pendingWorkerRequestsRef.current.delete(id);
        }
        workerRef.current?.terminate();
        workerRef.current = null;
        setLoadedModels([]);
        setLoadingModels([]);
        setProgress(null);
      }, 10 * 60 * 1000);
      pendingWorkerRequestsRef.current.set(requestId, { resolve, reject, task, action, onChunk, timeoutId });
      try {
        workerRef.current.postMessage({ requestId, action, task, data, preferredDevice }, transfer);
      } catch (error) {
        clearTimeout(timeoutId);
        pendingWorkerRequestsRef.current.delete(requestId);
        reject(error);
      }
    });
  }

  function cancelCurrentOperation() {
    if (activeRequestRef.current === 'chat') setMessages(prev => prev.filter(message => message.role !== 'assistant' || message.text));
    const worker = workerRef.current;
    if (!worker) return;
    worker.terminate();
    workerRef.current = null;
    for (const pending of pendingWorkerRequestsRef.current.values()) {
      clearTimeout(pending.timeoutId);
      pending.reject(new DOMException('処理をキャンセルしました。', 'AbortError'));
    }
    pendingWorkerRequestsRef.current.clear();
    activeRequestRef.current = null;
    setLoadedModels([]);
    setLoadingModels([]);
    setLoading(false);
    setProgress(null);
    setError('処理をキャンセルしました。必要なモデルは次回の実行時に再読み込みされます。');
  }

  async function loadModel(task) {
    const key = task.id + ':' + task.model;
    if (loadedModels.includes(key)) return;
    setLoadingModels(prev => prev.includes(task.id) ? prev : [...prev, task.id]);
    setProgress({ status: 'モデルを準備しています', value: 0 });
    try {
      await workerRequest('load', task);
    } finally {
      setLoadingModels(prev => prev.filter(id => id !== task.id));
    }
  }

  async function runTask() {
    if (!activeTask || loading) return;
    const isImageTask = activeTask.group === '画像AI';
    const isAudioTask = activeTask.group === '音声AI';
    if (isImageTask ? !imageFile : isAudioTask && activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) return;
    setLoading(true); setError(''); setOutput(null); setProgress({ status: '実行を準備しています', value: null });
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
      if (isImageTask) data.image = imageFile;
      if (activeTask.id === 'audio-transcribe') {
        const context = new AudioContext({ sampleRate: 16000 });
        try {
          const decoded = await context.decodeAudioData(await audioFile.arrayBuffer());
          data.audio = new Float32Array(decoded.getChannelData(0));
          transfer = [data.audio.buffer];
        } finally { await context.close(); }
      }
      activeRequestRef.current = 'infer';
      const result = await workerRequest('infer', activeTask, data, transfer);
      setOutput(result);
      setHistory(prev => [{ task: activeTask.name, input: isImageTask ? imageFile.name : isAudioTask && activeTask.id === 'audio-transcribe' ? audioFile.name : input.slice(0, 64), at: new Date() }, ...prev].slice(0, 8));
      setProgress({ status: '完了', value: 100 });
    } catch (e) {
      if (e?.name !== 'AbortError') setError(e?.message || '処理に失敗しました。モデルやブラウザの対応状況を確認してください。');
      setProgress(null);
    } finally { activeRequestRef.current = null; setLoading(false); }
  }

  async function sendChat() {
    const attachments = chatAttachments;
    const typedText = chatInput.trim();
    if ((!typedText && !attachments.length) || loading) return;
    const totalSize = attachments.reduce((sum, item) => sum + item.file.size, 0);
    if (attachments.length > 5) { setError('添付は一度に5ファイルまでです。'); return; }
    if (totalSize > 20 * 1024 * 1024) { setError('添付ファイルの合計は20MB以下にしてください。'); return; }
    for (const { file } of attachments) {
      const limit = file.type.startsWith('image/') ? 8 : file.type === 'application/pdf' || /\.pdf$/i.test(file.name) ? 5 : 1;
      if (file.size > limit * 1024 * 1024) { setError(file.name + ': ' + limit + 'MB以下にしてください。'); return; }
    }
    const attachmentNames = attachments.map(item => item.file.name);
    setChatInput('');
    setChatAttachments([]);
    attachments.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); });
    setMessages(prev => [...prev, { role: 'user', text: [typedText, ...attachmentNames.map(name => '📎 ' + name)].filter(Boolean).join('\n') }]);
    setLoading(true); setError('');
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
        }
        const result = await ocrWorker.recognize(blob);
        return result.data.text.trim();
      };
      for (let index = 0; index < attachments.length; index++) {
        const file = attachments[index].file;
        const prefix = '【添付ファイル: ' + file.name + '】';
        let content = '';
        if (file.type.startsWith('image/')) {
          setProgress({ status: (index + 1) + '/' + attachments.length + ': 画像を解析しています', value: null });
          const captionTask = TASKS.find(item => item.id === 'image-caption');
          const captionModel = selectedModels['image-caption'] || captionTask.model;
          let ocrResult;
          let captionResult;
          const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
            || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
          if (isMobileDevice) {
            // モバイルではOCRと画像説明モデルを同時に動かさず、メモリ使用量を抑える。
            ocrResult = (await Promise.allSettled([recognize(file)]))[0];
            await ocrWorker?.terminate().catch(() => {});
            ocrWorker = null;
            captionResult = (await Promise.allSettled([
              workerRequest('run', { ...captionTask, model: captionModel }, { image: file })
            ]))[0];
          } else {
            [ocrResult, captionResult] = await Promise.allSettled([
              recognize(file),
              workerRequest('run', { ...captionTask, model: captionModel }, { image: file })
            ]);
          }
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
          const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
          if (pdf.numPages > 20) throw new Error(file.name + ': PDFは20ページまで対応しています。');
          const pages = [];
          let ocrPages = 0;
          for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
            const page = await pdf.getPage(pageNumber);
            const textContent = await page.getTextContent();
            let pageText = textContent.items.map(item => item.str || '').join(' ').trim();
            if (!pageText && ocrPages < 10) {
              ocrPages++;
              const viewport = page.getViewport({ scale: 1.5 });
              const canvas = document.createElement('canvas');
              canvas.width = Math.ceil(viewport.width);
              canvas.height = Math.ceil(viewport.height);
              const context = canvas.getContext('2d', { willReadFrequently: true });
              await page.render({ canvasContext: context, viewport }).promise;
              const imageBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
              if (imageBlob) pageText = await recognize(imageBlob);
              canvas.width = 0;
              canvas.height = 0;
            }
            if (pageText) pages.push('[ページ ' + pageNumber + ']\n' + pageText);
            page.cleanup();
          }
          content = pages.join('\n\n');
          if (!content) throw new Error(file.name + ': PDFから文字を抽出できませんでした。');
          if (ocrPages === 10 && pdf.numPages > 10) content += '\n\n（OCRは最大10ページまで実行しました）';
        } else {
          content = await file.text();
        }
        extracted.push(prefix + '\n' + content);
      }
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
      activeRequestRef.current = 'chat';
      const assistantIndex = messages.length + 1;
      setMessages(prev => [...prev, { role: 'assistant', text: '' }]);
      let streamedText = '';
      const streamIntoMessage = chunk => {
        streamedText += chunk;
        setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: message.text + chunk } : message));
      };
      if (toolsEnabled) {
        const first = await workerRequest('chat', task, { messages: prompt });
        const call = parseToolCall(first.answer || '');
        if (call) {
          const approved = call.name !== 'github_commit_file' || window.confirm('GitHubへファイルを保存してコミットします。\\n\\nリポジトリ: ' + call.arguments.owner + '/' + call.arguments.repo + '\\nファイル: ' + call.arguments.path + '\\nブランチ: ' + (call.arguments.branch || '既定ブランチ') + '\\nコミット: ' + call.arguments.message + '\\n\\n--- 保存内容 ---\\n' + call.arguments.content + '\\n\\nこの内容で実行しますか？');
          if (!approved) {
            setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: 'GitHubへの変更はキャンセルしました。' } : message));
            return;
          }
          const toolResult = await executeTool(call, { approved });
          setMessages(prev => prev.map((message, index) => index === assistantIndex
            ? { ...message, text: 'ローカルツール「' + call.name + '」を実行しました。結果を整理しています…' }
            : message));
          const followup = [
            ...prompt,
            { role: 'assistant', content: first.answer },
            { role: 'user', content: '【ローカルツール実行結果】\n' + JSON.stringify(toolResult) + '\nこの結果を使って、ユーザーへの回答を日本語で簡潔に作成してください。ツールは追加実行しないでください。' }
          ];
          const finalResult = await workerRequest('chat', task, { messages: followup }, [], streamIntoMessage);
          if (!streamedText && finalResult.answer) {
            setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: finalResult.answer } : message));
          }
        } else {
          setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: first.answer || '回答を生成できませんでした。' } : message));
        }
      } else {
        const result = await workerRequest('chat', task, { messages: prompt }, [], streamIntoMessage);
        if (!streamedText && result.answer) setMessages(prev => prev.map((message, index) => index === assistantIndex ? { ...message, text: result.answer } : message));
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        const detail = e?.message || '原因不明のエラー';
        setError('チャットに失敗しました: ' + detail);
        setMessages(prev => {
          const last = prev[prev.length - 1];
          if (last?.role === 'assistant' && !last.text) {
            return [...prev.slice(0, -1), { ...last, text: '回答を生成できませんでした。\n\n原因: ' + detail + '\n\nモデルを小さくするか、ページを再読み込みしてもう一度お試しください。' }];
          }
          return [...prev, { role: 'assistant', text: '回答を生成できませんでした。\n\n原因: ' + detail + '\n\nモデルを小さくするか、ページを再読み込みしてもう一度お試しください。' }];
        });
      }
    } finally {
      await ocrWorker?.terminate().catch(() => {});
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

  function openTask(id) { setActive(id); setOutput(null); setInput(''); setImageFile(null); setImagePreview(''); setAudioFile(null); setAudioPreview('');  setError(''); setProgress(null); setSidebarOpen(false); }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><img src="./lumo-icon.svg" alt="" /></div><div><strong>Lumo</strong><small>AI WORKSPACE</small></div></div>
      <button className={`nav-item ${active === 'home' ? 'active' : ''}`} onClick={() => {setActive('home');setSidebarOpen(false);}}><Icon name="fa-house" />ホーム</button>
      <div className="nav-label">ワークスペース</div>
      <button className={`nav-item ${active === 'chat' ? 'active' : ''}`} onClick={() => openTask('chat')}><Icon name="fa-comments" />AIチャット <span className="nav-badge">AI</span></button>
      <button className="nav-item" onClick={() => {setActive('models');setSidebarOpen(false);}}><Icon name="fa-cubes" />モデルライブラリ</button>
      <div className="nav-label">ツール</div>
      {TASKS.slice(1).map(t => <button key={t.id} className={`nav-item ${active === t.id ? 'active' : ''}`} onClick={() => openTask(t.id)}><Icon name={t.icon} />{t.name}{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="loaded-dot" />}</button>)}
      <div className="sidebar-spacer" />
      
      <div className="sidebar-footer"><span>Lumo</span><span>v1.0.0</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu" onClick={() => setSidebarOpen(v => !v)} aria-label="メニュー"><Icon name="fa-bars" /></button><div className="breadcrumb">ワークスペース <Icon name="fa-chevron-right" /> <strong>{active === 'home' ? 'ホーム' : active === 'models' ? 'モデルライブラリ' : activeTask?.name}</strong></div><div className="top-actions"><button className="avatar" title="設定" aria-label="設定を開く" aria-expanded={settingsOpen} onClick={() => setSettingsOpen(true)}><Icon name="fa-sliders" /></button></div></header>
      {active === 'home' && <section className="page">
        <div className="hero"><div className="hero-copy"><div className="eyebrow"><span className="pulse" /> YOUR PRIVATE AI STUDIO</div><h1>AIを、もっと自由に。<br/><span>ブラウザの中に。</span></h1><p>モデルを選んで、すぐに実行。データを外に送らない、あなただけのAIワークスペース。</p><button className="primary-button" onClick={() => openTask('chat')}>AIチャットを始める <Icon name="fa-arrow-right" /></button></div><div className="hero-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="core"><Icon name="fa-brain" /></div><span className="orbit-chip chip-one"><Icon name="fa-comment-dots" /></span><span className="orbit-chip chip-two"><Icon name="fa-image" /></span><span className="orbit-chip chip-three"><Icon name="fa-wave-square" /></span><span className="orbit-chip chip-four"><Icon name="fa-language" /></span></div><div className="hero-glow" /></div>
        <div className="section-title"><div><span className="eyebrow muted-eyebrow">EXPLORE TOOLS</span><h2>AIツール</h2><p>目的に合わせて、AI機能を選択できます。</p></div><button className="text-link" onClick={() => setActive('models')}>モデル一覧 <Icon name="fa-arrow-right" /></button></div>
        <div className="tool-grid">{TASKS.map(t => <button key={t.id} className="tool-card" onClick={() => openTask(t.id)}><div className={`tool-icon ${t.color}`}><Icon name={t.icon} /></div><div className="tool-card-title"><strong>{t.name}</strong>{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="ready-tag">準備済み</span>}</div><p>{t.desc}</p><div className="tool-card-foot"><span>{t.group}</span><Icon name="fa-arrow-up-right-from-square" /></div></button>)}</div>
        <div className="bottom-grid"><div className="info-panel"><div className="info-icon"><Icon name="fa-lock" /></div><div><strong>プライバシーを、デフォルトに。</strong><p>入力したテキストやファイルはブラウザ内で処理。AIモデルも端末にキャッシュされます。</p></div></div><div className="info-panel"><div className="info-icon blue"><Icon name="fa-microchip" /></div><div><strong>オープンなAIモデル</strong><p>Hugging Face Hubで公開されているモデルを活用。必要なモデルだけを読み込みます。</p></div></div></div>
      </section>}
      {active === 'models' && <section className="page"><div className="page-heading models-page-heading"><h1>モデル</h1><div className="model-summary"><strong>{TASKS.filter(t => loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model))).length}<small> / {TASKS.length}</small></strong></div></div><div className="model-toolbar"><div className="model-search"><Icon name="fa-magnifying-glass"/><input value={modelQuery} onChange={e => setModelQuery(e.target.value)} placeholder="モデルを検索"/></div><div className="model-filters">{GROUPS.map(g => <button key={g} className={modelGroup === g ? 'selected' : ''} onClick={() => setModelGroup(g)}>{g}</button>)}</div></div><div className="model-list">{filteredTasks.map(t => <div className="model-row" key={t.id}><div className={`tool-icon small ${t.color}`}><Icon name={t.icon}/></div><div className="model-info"><strong>{t.name}</strong><select className="model-row-select" value={selectedModels[t.id] || t.model} onChange={e => setSelectedModels(prev => ({...prev,[t.id]:e.target.value}))}>{(MODEL_OPTIONS[t.id] || [{id:t.model,label:t.model}]).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select>{(() => { const details = getTaskModelDetails(selectedModels[t.id] || t.model, t.id); return <HelpTip label={t.name + 'のモデル情報'}>モデルID: {selectedModels[t.id] || t.model}<br/>開発地域: {details.country}<br/>開発元: {details.developer}<br/>配布元: {details.distribution || details.developer}<br/>用途: {details.focus}<br/>量子化: {details.quant}<br/>容量目安: {details.size}<br/>{details.description}<br/>{details.estimateNote}</HelpTip>; })()}</div><span className={loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? 'model-state ready' : loadingModels.includes(t.id) ? 'model-state loading' : 'model-state'}>{t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '● 端末音声' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '● 読み込み済み' : loadingModels.includes(t.id) ? '準備中…' : '未読み込み'}</span><button className="secondary-button" disabled={loadingModels.includes(t.id) || (t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja')} onClick={async () => {try {await loadModel({...t,model:selectedModels[t.id] || t.model});} catch(e) {setError(e?.message || 'モデルの読み込みに失敗しました');} }}>{t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '追加モデル不要' : loadingModels.includes(t.id) ? '読込中' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '準備済み' : '読み込む'}</button><button className="model-open" onClick={() => openTask(t.id)} aria-label={t.name + 'を開く'}><Icon name="fa-arrow-up-right-from-square"/></button></div>)}{filteredTasks.length === 0 && <div className="model-empty">該当するモデルがありません。</div>}</div><p className="model-note"><HelpTip label="モデルの読み込みについて">モデルは初回読み込み時にHugging Faceから取得され、ブラウザキャッシュに保存されます。読み込み済み表示は現在のタブ内で有効です。</HelpTip></p>{error && <div className="error-box">{error}</div>}</section>}
      {activeTask && active !== 'home' && active !== 'models' && active !== 'chat' && <section className="page tool-page"><div className="tool-toolbar"><div className="tool-toolbar-title"><h1>{activeTask.name}</h1></div><div className="tool-toolbar-model"><label><span>モデル</span><select value={activeTask.model} onChange={e => {setSelectedModels(prev => ({...prev,[activeTask.id]:e.target.value}));setOutput(null);}}>{(MODEL_OPTIONS[activeTask.id] || [{id:activeTask.model,label:activeTask.model}]).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label>{(() => { const details = getTaskModelDetails(activeTask.model, activeTask.id); return <HelpTip label="モデル情報">{details.country} / {details.developer}<br/>{details.focus}<br/>{details.quant} ・ {details.size}<br/>{details.description}<br/>{details.estimateNote}</HelpTip>; })()}</div></div><div className="workbench">{activeTask.id === 'audio-transcribe' ? <div className="audio-input-area"><label className="image-dropzone"><Icon name="fa-file-audio"/><strong>{audioFile ? audioFile.name : '音声ファイルを選択'}</strong><span>WAV・MP3・M4A・WebMなど</span><input type="file" accept="audio/*" onChange={e => {const file=e.target.files?.[0];if(file){setAudioFile(file);setAudioPreview(URL.createObjectURL(file));setOutput(null);}}}/></label><div className="record-controls"><button className="secondary-button" disabled={recording} onClick={async () => {try {const stream=await navigator.mediaDevices.getUserMedia({audio:true});streamRef.current=stream;const recorder=new MediaRecorder(stream);recorderRef.current=recorder;const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType || 'audio/webm'});setAudioFile(blob);setAudioPreview(URL.createObjectURL(blob));stream.getTracks().forEach(t=>t.stop());streamRef.current=null;setRecording(false);};recorder.start();setRecording(true);}catch(e){setError('マイクを開始できませんでした。HTTPS接続とマイク権限を確認してください。 '+e.message);}}}><Icon name="fa-microphone"/> 録音開始</button><button className="secondary-button" disabled={!recording} onClick={()=>recorderRef.current?.stop()}><Icon name="fa-stop"/> 録音停止</button><span>{recording ? '録音中…' : 'マイク録音も利用できます'}</span></div>{audioPreview && <audio controls src={audioPreview} className="audio-player"/>}</div> : activeTask.id === 'audio-speech' ? <div className="tts-input-area"><textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="読み上げたい文章を入力してください..."/><HelpTip label="音声合成について">端末・ブラウザに搭載された日本語音声を使用します。追加モデルのダウンロードは不要です。</HelpTip></div> : activeTask.group === '画像AI' ? <div className="image-input-area"><label className="image-dropzone"><Icon name="fa-cloud-arrow-up"/><strong>{imageFile ? imageFile.name : '画像を選択'}</strong><span>JPG・PNG・WebPに対応</span><input type="file" accept="image/*" onChange={e => {const file=e.target.files?.[0];if(file){setImageFile(file);setImagePreview(URL.createObjectURL(file));setOutput(null);}}}/></label>{imagePreview && <img className="image-preview" src={imagePreview} alt="選択した画像"/>}</div> : <textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="ここに文章を入力してください..." />}<div className="workbench-actions"><span className="char-count">{activeTask.id === 'audio-transcribe' ? (audioFile ? audioFile.name : '音声未選択') : activeTask.group === '画像AI' ? (imageFile ? imageFile.name : '画像未選択') : input.length.toLocaleString() + ' 文字'}</span><button className="text-link workbench-clear" onClick={() => {setInput('');setOutput(null);setError('');setImageFile(null);setImagePreview('');setAudioFile(null);setAudioPreview('');}}>クリア</button>{loading && <button className="secondary-button" onClick={cancelCurrentOperation}><Icon name="fa-stop"/> キャンセル</button>}<button className="primary-button" disabled={(activeTask.group === '画像AI' ? !imageFile : activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) || loading} onClick={runTask}>{loading ? <><Icon name="fa-spinner" className="spin"/> 処理中...</> : <><Icon name="fa-play"/> 実行する</>}</button></div></div>
        {(progress || error || output) && <div className="result-panel"><div className="result-heading"><strong><Icon name="fa-wand-magic-sparkles"/> 結果</strong>{output && <button className="text-link" onClick={() => navigator.clipboard?.writeText(JSON.stringify(output,null,2))}><Icon name="fa-copy"/> コピー</button>}</div>{progress && <div className="progress-wrap"><div className="progress-label"><span>{progress.status}</span><span>{progress.value == null ? '' : progress.value + '%'}</span></div><div className="progress-track"><span style={{width: progress.value == null ? '35%' : progress.value + '%'}} /></div></div>}{error && <div className="error-box">{error}</div>}{output?.mode === 'native-ja' && <div className="generated-audio"><button className="primary-button" onClick={()=>{const utterance=new SpeechSynthesisUtterance(output.text);utterance.lang='ja-JP';speechSynthesis.cancel();speechSynthesis.speak(utterance);}}><Icon name="fa-volume-high"/> 読み上げる</button><button className="secondary-button" onClick={()=>speechSynthesis.cancel()}>停止</button></div>}{output?.text && output.mode !== 'generated-audio' && output.mode !== 'native-ja' && <pre className="output">{output.text}</pre>}{output && !output.text && <pre className="output">{JSON.stringify(output,null,2)}</pre>}</div>}
        <div className="model-footnote"><HelpTip label="使用モデルの詳細">使用モデル: {activeTask.model === 'native-ja' ? '端末・ブラウザ標準の日本語音声' : <a href={`https://huggingface.co/${activeTask.model}`} target="_blank" rel="noreferrer">{activeTask.model}</a>}</HelpTip></div>
      </section>}
      {active === 'chat' && <section className="page chat-page"><div className="chat-toolbar"><div className="chat-model-picker"><button type="button" className="chat-model-trigger" aria-expanded={chatModelPickerOpen} aria-haspopup="dialog" onClick={() => setChatModelPickerOpen(value => !value)}><span className="chat-model-trigger-copy"><strong>{selectedChatModel.label}</strong><small>{selectedChatProfile.focus}</small></span><Icon name={chatModelPickerOpen ? 'fa-chevron-up' : 'fa-chevron-down'}/></button>{chatModelPickerOpen && <><button type="button" className="chat-model-backdrop" aria-label="モデル選択を閉じる" onClick={() => setChatModelPickerOpen(false)}/><div className="chat-model-popover" role="dialog" aria-label="チャットモデルを選択"><div className="chat-model-search"><Icon name="fa-magnifying-glass"/><input autoFocus value={chatModelQuery} onChange={e => setChatModelQuery(e.target.value)} placeholder="モデル名・開発元・特徴で検索"/><span>{filteredChatModels.length}件</span></div><div className="chat-model-filters">{['おすすめ','すべて','超軽量','軽量','標準','日本語','実験'].map(filter => <button type="button" key={filter} className={chatModelFilter === filter ? 'selected' : ''} onClick={() => setChatModelFilter(filter)}>{filter}</button>)}</div><div className="chat-model-results">{filteredChatModels.map(model => { const profile = getChatModelProfile(model); const selected = model.id === selectedChatModel.id; const loaded = loadedModels.includes('chat:' + model.id); return <button type="button" key={model.id} className={`chat-model-option ${selected ? 'selected' : ''}`} onClick={() => {setSelectedModels(prev => ({...prev,chat:model.id}));setChatModelPickerOpen(false);setChatModelQuery('');}}><span className="chat-model-option-main"><strong>{model.label}</strong><small>{profile.focus}</small><HelpTip label={model.label + 'の詳細'}>開発地域: {profile.country}<br/>開発元: {profile.developer}<br/>量子化: {profile.quant}<br/>容量目安: {profile.size}<br/>{profile.description}<br/>{profile.estimateNote}</HelpTip></span><span className="chat-model-option-tags">{profile.recommended && <em>おすすめ</em>}{profile.japanese && <em>日本語</em>}{loaded && <em className="loaded">読込済み</em>}{selected && <Icon name="fa-check"/>}</span></button>; })}{filteredChatModels.length === 0 && <div className="chat-model-empty">条件に一致するモデルがありません。</div>}</div><div className="chat-model-footer">モデルは選択後、初回実行時にダウンロードされます。</div></div></>}</div><div className="chat-toolbar-actions"><button className="secondary-button chat-clear" onClick={clearChat} disabled={!messages.length || loading} aria-label="会話をクリア" title="会話をクリア"><Icon name="fa-trash-can"/></button></div></div><div className="chat-window"><div className="chat-messages">{messages.length === 0 && <div className="chat-empty"><div className="chat-empty-icon"><Icon name="fa-comments"/></div><h2>何から始めますか？</h2><div className="prompt-suggestions">{['アイデアを3つ提案して','Transformerモデルについて教えて','今日のタスクを整理したい'].map(s => <button key={s} onClick={() => setChatInput(s)}>{s}<Icon name="fa-arrow-up-right-from-square"/></button>)}</div></div>}{messages.map((m,i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar"><Icon name={m.role === 'user' ? 'fa-user' : 'fa-wand-magic-sparkles'}/></div><div className="message-body"><span>{m.role === 'user' ? 'あなた' : 'Lumo AI'}</span><p>{m.text || (loading && m.role === 'assistant' ? '考えています...' : '')}</p></div></div>)}</div><div className="chat-composer">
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
            recognition.lang = 'ja-JP'; recognition.continuous = true; recognition.interimResults = true;
            recognition.onresult = event => { const transcript = Array.from(event.results).map(result => result[0]?.transcript || '').join(''); setChatInput(transcript); };
            recognition.onerror = event => { setVoiceListening(false); if(event.error !== 'aborted') setError('音声入力に失敗しました: ' + event.error); };
            recognition.onend = () => setVoiceListening(false);
            recognitionRef.current = recognition;
            try { recognition.start(); setVoiceListening(true); setError(''); } catch(error) { setVoiceListening(false); setError(error.message); }
          }}><Icon name={voiceListening ? 'fa-stop' : 'fa-microphone'}/></button>
          <button className="send-button" disabled={(!chatInput.trim() && !chatAttachments.length) || loading} onClick={sendChat} aria-label="送信"><Icon name="fa-arrow-up"/></button>
          {chatAttachments.length > 0 && <div className="chat-attachments" aria-label="添付ファイル">{chatAttachments.map(({ file, previewUrl }, index) => <div className="chat-attachment-chip" key={file.name + file.size + file.lastModified}>{previewUrl && <img src={previewUrl} alt=""/>}<Icon name={file.type.startsWith('image/') ? 'fa-image' : file.type === 'application/pdf' || /\.pdf$/i.test(file.name) ? 'fa-file-pdf' : 'fa-file-lines'}/><span>{file.name}</span><button type="button" onClick={() => setChatAttachments(current => { const removed = current[index]; if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl); return current.filter((_, itemIndex) => itemIndex !== index); })} aria-label={file.name + 'を削除'}><Icon name="fa-xmark"/></button></div>)}</div>}
        </div>{loading && <button className="secondary-button chat-cancel" onClick={cancelCurrentOperation}><Icon name="fa-stop"/> 生成を停止</button>}</div>{error && <div className="error-box">{error}</div>}</section>}
      {settingsOpen && <div className="settings-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSettingsOpen(false); }}><section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title"><div className="settings-title"><div><span className="eyebrow muted-eyebrow">PREFERENCES</span><h2 id="settings-title">設定</h2></div><button className="icon-button" onClick={() => setSettingsOpen(false)} aria-label="閉じる"><Icon name="fa-xmark"/></button></div><div className="settings-section"><strong>AIの実行環境</strong><p>モデルを実行する環境を選択します。</p><div className="settings-options"><label><input type="radio" name="runtime" checked={preferredDevice === 'auto'} onChange={() => setPreferredDevice('auto')}/> 自動 <small>利用可能な環境を自動選択</small></label><label><input type="radio" name="runtime" checked={preferredDevice === 'webgpu'} onChange={() => setPreferredDevice('webgpu')}/> WebGPU <small>対応GPUで高速に実行</small></label><label><input type="radio" name="runtime" checked={preferredDevice === 'wasm'} onChange={() => setPreferredDevice('wasm')}/> WASM <small>GPUを使わずCPUで実行</small></label></div><div className="settings-current"><span>現在の検出状態</span><strong>{device}</strong><small>{runtimeStatus}</small></div></div><div className="settings-section"><strong>チャットのコンテキスト</strong><p>過去の会話からモデルに渡す量を調整します。画面上の履歴は消えません。</p><label className="settings-field">直近のメッセージ数<select value={chatMessageLimit} onChange={e => setChatMessageLimit(Number(e.target.value))}><option value={4}>4件</option><option value={8}>8件</option><option value={12}>12件</option><option value={16}>16件</option></select></label><label className="settings-field">文字数上限<select value={chatContextLimit} onChange={e => setChatContextLimit(Number(e.target.value))}><option value={3000}>約3,000文字</option><option value={6000}>約6,000文字</option><option value={9000}>約9,000文字</option><option value={12000}>約12,000文字</option></select></label></div><div className="settings-section"><strong>GitHub連携</strong><p>Blogitと同じGitHub OAuth App・認証中継を利用します。トークンはこのタブのセッション内だけに保持します。</p>{githubUser ? <div className="settings-current"><span>接続中</span><strong>{githubUser.login}</strong><button className="secondary-button" onClick={() => { disconnectGitHub(); setGithubUser(null); setGithubStatus('未接続'); }}>接続解除</button></div> : <button className="secondary-button" onClick={startGitHubOAuth}><i className="fa-brands fa-github" aria-hidden="true"/> GitHubに接続</button>}{githubStatus && <small>{githubStatus}</small>}<small>リポジトリ閲覧・検索・ファイル読込に対応。ファイルの作成・更新は実行前に確認します。</small></div><div className="settings-footer"><span>設定はこのブラウザに保存されます。</span><button className="primary-button" onClick={() => setSettingsOpen(false)}>完了</button></div></section></div>}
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

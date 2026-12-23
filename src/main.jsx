import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { pipeline, env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';
import './style.css';

env.allowLocalModels = false;
env.useBrowserCache = true;

const TASKS = [
  { id: 'chat', name: 'AIチャット', desc: 'ローカルモデルと自由に会話', icon: 'fa-comments', group: '生成AI', color: 'violet', model: 'onnx-community/Qwen2.5-0.5B-Instruct', task: 'text-generation', status: '準備中' },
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
 chat: [{id:'onnx-community/Qwen2.5-0.5B-Instruct',label:'Qwen2.5 0.5B'},{id:'onnx-community/SmolLM2-360M-Instruct',label:'SmolLM2 360M'}],
 summarize: [{id:'Xenova/distilbart-cnn-6-6',label:'DistilBART CNN'},{id:'Xenova/bart-large-cnn',label:'BART Large CNN'}],
 sentiment: [{id:'Xenova/distilbert-base-uncased-finetuned-sst-2-english',label:'DistilBERT SST-2 (英語)'},{id:'lxyuan/distilbert-base-multilingual-cased-sentiments-student',label:'Multilingual Sentiment'}],
 translate: [{id:'Xenova/opus-mt-ja-en',label:'OPUS-MT 日本語→英語'}],
 embedding: [{id:'Xenova/all-MiniLM-L6-v2',label:'MiniLM L6'},{id:'Xenova/multilingual-e5-small',label:'Multilingual E5 Small'}],
 'image-classify': [{id:'Xenova/vit-base-patch16-224',label:'ViT Base'},{id:'Xenova/mobilenet_v4_conv_small',label:'MobileNet V4 Small'}],
 'image-caption': [{id:'Xenova/vit-gpt2-image-captioning',label:'ViT-GPT2'}],
 'audio-transcribe': [{id:'Xenova/whisper-tiny',label:'Whisper Tiny（軽量）'},{id:'Xenova/whisper-base',label:'Whisper Base（高精度）'}],
 'audio-speech': [{id:'native-ja',label:'端末の日本語音声（追加モデル不要）'},{id:'Xenova/mms-tts-eng',label:'MMS TTS（英語）'},{id:'onnx-community/Kokoro-82M-v1.0-ONNX',label:'Kokoro（英語・自然な音声）'}]
};

const GROUPS = ['すべて', '生成AI', '文章AI', '解析', '画像AI', '音声AI'];

function Icon({ name, className = '' }) { return <i className={`fa-solid ${name} ${className}`} aria-hidden="true" />; }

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
  const [preferredDevice, setPreferredDevice] = useState('wasm');
  const [history, setHistory] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [selectedModels, setSelectedModels] = useState({});
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [audioFile, setAudioFile] = useState(null);
  const [audioPreview, setAudioPreview] = useState('');
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [ttsVoice, setTtsVoice] = useState('af_heart');
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pipelineRef = useRef({});
  const activeTaskBase = TASKS.find(t => t.id === active);
  const activeTask = activeTaskBase ? { ...activeTaskBase, model: selectedModels[activeTaskBase.id] || activeTaskBase.model } : null;

  useEffect(() => {
    let cancelled = false;
    async function detectRuntime() {
      if (!navigator.gpu) {
        if (!cancelled) { setDevice('WASM'); setPreferredDevice('wasm'); setRuntimeStatus('WebGPU非対応のためWASMで実行します'); }
        return;
      }
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) throw new Error('WebGPU adapter unavailable');
        if (!cancelled) { setDevice('WebGPU'); setPreferredDevice('webgpu'); setRuntimeStatus('WebGPUを利用できます。モデルごとに実行環境を判定します'); }
      } catch {
        if (!cancelled) { setDevice('WASM'); setPreferredDevice('wasm'); setRuntimeStatus('GPU adapterを取得できないためWASMで実行します'); }
      }
    }
    detectRuntime();
    return () => { cancelled = true; };
  }, []);

  const filteredTasks = useMemo(() => TASKS.filter(t =>
    (modelGroup === 'すべて' || t.group === modelGroup) &&
    (t.name + t.desc + t.model + t.task).toLowerCase().includes(modelQuery.toLowerCase())
  ), [modelGroup, modelQuery]);

  async function getPipeline(task) {
    const pipelineKey = task.id + ':' + task.model;
    if (task.id === 'audio-speech' && task.model === 'native-ja') return null;
    if (pipelineRef.current[pipelineKey]) return pipelineRef.current[pipelineKey];
    setLoadingModels(prev => prev.includes(task.id) ? prev : [...prev, task.id]);
    setProgress({ status: 'モデルを準備しています', value: 0 });
    try {
      const isKokoro = task.id === 'audio-speech' && task.model.includes('Kokoro');
      const progress_callback = p => {
        if (p.status === 'progress') setProgress({ status: 'モデルをダウンロード中', value: Math.round(p.progress || 0) });
        else setProgress({ status: p.status === 'ready' ? 'モデル準備完了' : 'モデルを準備しています', value: p.status === 'ready' ? 100 : null });
      };
      const loadWithDevice = targetDevice => isKokoro
        ? KokoroTTS.from_pretrained(task.model, { dtype: 'q8', device: targetDevice })
        : pipeline(task.task, task.model, {
          device: targetDevice,
          dtype: task.id === 'chat' ? 'q4' : 'q8',
          progress_callback
        });
      let actualDevice = preferredDevice;
      let modelPipeline;
      try {
        modelPipeline = await loadWithDevice(actualDevice);
      } catch (gpuError) {
        const gpuFailure = actualDevice === 'webgpu' && /webgpu|gpu|adapter|device|unsupported|not supported|not implemented/i.test(String(gpuError?.message || gpuError));
        if (!gpuFailure) throw gpuError;
        setRuntimeStatus('WebGPUで初期化できなかったため、このモデルはWASMへ切り替えています');
        setProgress({ status: 'GPUでの初期化に失敗。WASMへ切り替え中…', value: null });
        actualDevice = 'wasm';
        modelPipeline = await loadWithDevice(actualDevice);
      }
      setDevice(actualDevice === 'webgpu' ? 'WebGPU' : 'WASM');
      setRuntimeStatus(`${task.name} は ${actualDevice.toUpperCase()} で実行します`);
      pipelineRef.current[pipelineKey] = modelPipeline;
      setLoadedModels(prev => prev.includes(pipelineKey) ? prev : [...prev, pipelineKey]);
      return modelPipeline;
    } catch (e) {
      delete pipelineRef.current[pipelineKey];
      throw e;
    } finally {
      setLoadingModels(prev => prev.filter(id => id !== task.id));
    }
  }

  async function runTask() {
    if (!activeTask || loading) return;
    const isImageTask = activeTask.group === '画像AI';
    const isAudioTask = activeTask.group === '音声AI';
    if (isImageTask ? !imageFile : isAudioTask && activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) return;
    setLoading(true); setError(''); setOutput(null); setAudioUrl(''); setProgress({ status: '実行を準備しています', value: null });
    try {
      let runner;
      let result;
      if (activeTask.id === 'audio-speech' && activeTask.model === 'native-ja') {
        result = { mode: 'native-ja', text: input };
        setOutput(result);
        setProgress({ status: '読み上げ準備完了', value: 100 });
        setHistory(prev => [{ task: activeTask.name, input: input.slice(0, 64), at: new Date() }, ...prev].slice(0, 8));
        return;
      }
      runner = await getPipeline(activeTask);
      if (activeTask.id === 'image-classify' || activeTask.id === 'image-caption') result = await runner(imagePreview);
      else if (activeTask.id === 'audio-transcribe') {
        const context = new AudioContext({ sampleRate: 16000 });
        try {
          const decoded = await context.decodeAudioData(await audioFile.arrayBuffer());
          result = await runner(decoded.getChannelData(0), { language: 'japanese', chunk_length_s: 30, stride_length_s: 5 });
        } finally { await context.close(); }
      } else if (activeTask.id === 'audio-speech') {
        const generated = activeTask.model.includes('Kokoro')
          ? await runner.generate(input, { voice: ttsVoice })
          : await runner(input);
        const blob = generated.toBlob ? generated.toBlob() : null;
        if (!blob) throw new Error('音声データをBlobに変換できませんでした。');
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        result = { mode: 'generated-audio', text: input, duration: generated.audio?.length && generated.sampling_rate ? Math.round(generated.audio.length / generated.sampling_rate) : null };
      }
      else if (activeTask.id === 'summarize') result = await runner(input, { max_length: 130, min_length: 25 });
      else if (activeTask.id === 'translate') result = await runner(input);
      else if (activeTask.id === 'sentiment') result = await runner(input);
      else if (activeTask.id === 'embedding') {
        const vector = await runner(input, { pooling: 'mean', normalize: true });
        result = { vector: Array.from(vector.data).slice(0, 16), dimensions: vector.dims?.at(-1) || vector.data.length };
      } else result = await runner(input, { max_new_tokens: 160 });
      setOutput(result);
      setHistory(prev => [{ task: activeTask.name, input: isImageTask ? imageFile.name : isAudioTask && activeTask.id === 'audio-transcribe' ? audioFile.name : input.slice(0, 64), at: new Date() }, ...prev].slice(0, 8));
      setProgress({ status: '完了', value: 100 });
    } catch (e) {
      setError(e?.message || '処理に失敗しました。モデルやブラウザの対応状況を確認してください。');
      setProgress(null);
    } finally { setLoading(false); }
  }

  async function sendChat() {
    const text = chatInput.trim();
    if (!text || loading) return;
    setChatInput('');
    setMessages(prev => [...prev, { role: 'user', text }]);
    setLoading(true); setError('');
    try {
      const task = { ...TASKS[0], model: selectedModels.chat || TASKS[0].model };
      const runner = await getPipeline(task);
      const prompt = [{ role: 'system', content: 'あなたは親切で正確な日本語アシスタントです。' }, ...messages.slice(-8).map(m => ({ role: m.role, content: m.text })), { role: 'user', content: text }];
      const result = await runner(prompt, { max_new_tokens: 220, temperature: 0.7, do_sample: true });
      const generated = result[0]?.generated_text;
      const answer = Array.isArray(generated) ? generated.at(-1)?.content : String(generated || '');
      setMessages(prev => [...prev, { role: 'assistant', text: answer }]);
    } catch (e) { setError(e?.message || 'チャットを実行できませんでした。'); }
    finally { setLoading(false); }
  }

  function openTask(id) { setActive(id); setOutput(null); setInput(''); setImageFile(null); setImagePreview(''); setAudioFile(null); setAudioPreview(''); setAudioUrl(''); setError(''); setProgress(null); setSidebarOpen(false); }

  return <div className="app-shell">
    <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Icon name="fa-wand-magic-sparkles" /></div><div><strong>low-latte</strong><small>AI WORKSPACE</small></div></div>
      <button className={`nav-item ${active === 'home' ? 'active' : ''}`} onClick={() => {setActive('home');setSidebarOpen(false);}}><Icon name="fa-house" />ホーム</button>
      <div className="nav-label">ワークスペース</div>
      <button className={`nav-item ${active === 'chat' ? 'active' : ''}`} onClick={() => openTask('chat')}><Icon name="fa-comments" />AIチャット <span className="nav-badge">AI</span></button>
      <button className="nav-item" onClick={() => {setActive('models');setSidebarOpen(false);}}><Icon name="fa-cubes" />モデルライブラリ</button>
      <div className="nav-label">ツール</div>
      {TASKS.slice(1).map(t => <button key={t.id} className={`nav-item ${active === t.id ? 'active' : ''}`} onClick={() => openTask(t.id)}><Icon name={t.icon} />{t.name}{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="loaded-dot" />}</button>)}
      <div className="sidebar-spacer" />
      <div className="runtime-card"><div className="runtime-head"><span className="status-dot" />ブラウザAIエンジン</div><strong>{device}</strong><small>{runtimeStatus}</small></div>
      <div className="sidebar-footer"><span>low-latte</span><span>v1.0.0</span></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="mobile-menu" onClick={() => setSidebarOpen(v => !v)} aria-label="メニュー"><Icon name="fa-bars" /></button><div className="breadcrumb">ワークスペース <Icon name="fa-chevron-right" /> <strong>{active === 'home' ? 'ホーム' : active === 'models' ? 'モデルライブラリ' : activeTask?.name}</strong></div><div className="top-actions"><span className="privacy-pill"><Icon name="fa-shield-halved" /> ローカル処理</span><button className="avatar" title="設定"><Icon name="fa-sliders" /></button></div></header>
      {active === 'home' && <section className="page">
        <div className="hero"><div className="hero-copy"><div className="eyebrow"><span className="pulse" /> YOUR PRIVATE AI STUDIO</div><h1>AIを、もっと自由に。<br/><span>ブラウザの中に。</span></h1><p>モデルを選んで、すぐに実行。データを外に送らない、あなただけのAIワークスペース。</p><button className="primary-button" onClick={() => openTask('chat')}>AIチャットを始める <Icon name="fa-arrow-right" /></button></div><div className="hero-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="core"><Icon name="fa-brain" /></div><span className="orbit-chip chip-one"><Icon name="fa-comment-dots" /></span><span className="orbit-chip chip-two"><Icon name="fa-image" /></span><span className="orbit-chip chip-three"><Icon name="fa-wave-square" /></span><span className="orbit-chip chip-four"><Icon name="fa-language" /></span></div><div className="hero-glow" /></div>
        <div className="section-title"><div><span className="eyebrow muted-eyebrow">EXPLORE TOOLS</span><h2>AIツール</h2><p>目的に合わせて、AI機能を選択できます。</p></div><button className="text-link" onClick={() => setActive('models')}>モデル一覧 <Icon name="fa-arrow-right" /></button></div>
        <div className="tool-grid">{TASKS.map(t => <button key={t.id} className="tool-card" onClick={() => openTask(t.id)}><div className={`tool-icon ${t.color}`}><Icon name={t.icon} /></div><div className="tool-card-title"><strong>{t.name}</strong>{loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) && <span className="ready-tag">準備済み</span>}</div><p>{t.desc}</p><div className="tool-card-foot"><span>{t.group}</span><Icon name="fa-arrow-up-right-from-square" /></div></button>)}</div>
        <div className="bottom-grid"><div className="info-panel"><div className="info-icon"><Icon name="fa-lock" /></div><div><strong>プライバシーを、デフォルトに。</strong><p>入力したテキストやファイルはブラウザ内で処理。AIモデルも端末にキャッシュされます。</p></div></div><div className="info-panel"><div className="info-icon blue"><Icon name="fa-microchip" /></div><div><strong>オープンなAIモデル</strong><p>Hugging Face Hubで公開されているモデルを活用。必要なモデルだけを読み込みます。</p></div></div></div>
      </section>}
      {active === 'models' && <section className="page"><div className="page-heading"><div><span className="eyebrow muted-eyebrow">MODEL HUB</span><h1>モデルライブラリ</h1><p>モデルを検索し、必要なものだけを読み込めます。</p></div><div className="model-summary"><strong>{TASKS.filter(t => loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model))).length} <small>/ {TASKS.length}</small></strong><span>読み込み済み</span></div></div><div className="model-toolbar"><div className="model-search"><Icon name="fa-magnifying-glass"/><input value={modelQuery} onChange={e => setModelQuery(e.target.value)} placeholder="モデル名・用途・タスクで検索"/></div><div className="model-filters">{GROUPS.map(g => <button key={g} className={modelGroup === g ? 'selected' : ''} onClick={() => setModelGroup(g)}>{g}</button>)}</div></div><div className="model-list">{filteredTasks.map(t => <div className="model-row" key={t.id}><div className={`tool-icon small ${t.color}`}><Icon name={t.icon}/></div><div className="model-info"><strong>{t.name}</strong><select className="model-row-select" value={selectedModels[t.id] || t.model} onChange={e => setSelectedModels(prev => ({...prev,[t.id]:e.target.value}))}>{(MODEL_OPTIONS[t.id] || [{id:t.model,label:t.model}]).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select><code>{selectedModels[t.id] || t.model}</code><span className="model-task">{t.task}</span></div><span className={loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? 'model-state ready' : loadingModels.includes(t.id) ? 'model-state loading' : 'model-state'}>{t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '● 端末音声' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '● 読み込み済み' : loadingModels.includes(t.id) ? '準備中…' : '未読み込み'}</span><button className="secondary-button" disabled={loadingModels.includes(t.id) || (t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja')} onClick={async () => {try {await getPipeline({...t,model:selectedModels[t.id] || t.model});} catch(e) {setError(e?.message || 'モデルの読み込みに失敗しました');} }}>{t.id === 'audio-speech' && (selectedModels[t.id] || t.model) === 'native-ja' ? '追加モデル不要' : loadingModels.includes(t.id) ? '読込中' : loadedModels.includes(t.id + ':' + (selectedModels[t.id] || t.model)) ? '準備済み' : '読み込む'}</button><button className="model-open" onClick={() => openTask(t.id)} aria-label={t.name + 'を開く'}><Icon name="fa-arrow-up-right-from-square"/></button></div>)}{filteredTasks.length === 0 && <div className="model-empty">該当するモデルがありません。</div>}</div><p className="model-note"><Icon name="fa-circle-info"/> モデルは初回読み込み時にHugging Faceから取得され、ブラウザキャッシュに保存されます。読み込み済み表示は現在のタブ内で有効です。</p>{error && <div className="error-box">{error}</div>}</section>}
      {activeTask && active !== 'home' && active !== 'models' && active !== 'chat' && <section className="page tool-page"><div className="page-heading"><div><span className="eyebrow muted-eyebrow">{activeTask.group.toUpperCase()} TOOL</span><h1>{activeTask.name}</h1><p>{activeTask.desc}</p></div><div className="tool-model-picker"><label>使用モデル<select value={activeTask.model} onChange={e => {setSelectedModels(prev => ({...prev,[activeTask.id]:e.target.value}));setOutput(null);}}>{(MODEL_OPTIONS[activeTask.id] || [{id:activeTask.model,label:activeTask.model}]).map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label><span className="model-chip"><Icon name="fa-cube"/>{activeTask.model}</span></div></div><div className="workbench"><div className="workbench-head"><div><strong><Icon name="fa-pen-to-square"/> 入力</strong><span>ブラウザ内で処理されます</span></div><button className="text-link" onClick={() => {setInput('');setOutput(null);setError('');}}>クリア</button></div>{activeTask.id === 'audio-transcribe' ? <div className="audio-input-area"><label className="image-dropzone"><Icon name="fa-file-audio"/><strong>{audioFile ? audioFile.name : '音声ファイルを選択'}</strong><span>WAV・MP3・M4A・WebMなど</span><input type="file" accept="audio/*" onChange={e => {const file=e.target.files?.[0];if(file){setAudioFile(file);setAudioPreview(URL.createObjectURL(file));setOutput(null);}}}/></label><div className="record-controls"><button className="secondary-button" disabled={recording} onClick={async () => {try {const stream=await navigator.mediaDevices.getUserMedia({audio:true});streamRef.current=stream;const recorder=new MediaRecorder(stream);recorderRef.current=recorder;const chunks=[];recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType || 'audio/webm'});setAudioFile(blob);setAudioPreview(URL.createObjectURL(blob));stream.getTracks().forEach(t=>t.stop());streamRef.current=null;setRecording(false);};recorder.start();setRecording(true);}catch(e){setError('マイクを開始できませんでした。HTTPS接続とマイク権限を確認してください。 '+e.message);}}}><Icon name="fa-microphone"/> 録音開始</button><button className="secondary-button" disabled={!recording} onClick={()=>recorderRef.current?.stop()}><Icon name="fa-stop"/> 録音停止</button><span>{recording ? '録音中…' : 'マイク録音も利用できます'}</span></div>{audioPreview && <audio controls src={audioPreview} className="audio-player"/>}</div> : activeTask.id === 'audio-speech' ? <div className="tts-input-area"><textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="読み上げたい文章を入力してください..."/>{activeTask.model.includes('Kokoro') && <label className="voice-picker">音声スタイル<select value={ttsVoice} onChange={e=>setTtsVoice(e.target.value)}><option value="af_heart">Heart（女性・米国）</option><option value="af_bella">Bella（女性・米国）</option><option value="am_adam">Adam（男性・米国）</option><option value="bf_emma">Emma（女性・英国）</option><option value="bm_george">George（男性・英国）</option></select></label>}{activeTask.model === 'native-ja' && <p className="audio-note">端末・ブラウザに搭載された日本語音声を使用します。AIモデルのダウンロードは不要です。</p>}{activeTask.model.includes('Kokoro') || activeTask.model === 'Xenova/mms-tts-eng' ? <p className="audio-note">このモデルは英語向けです。日本語の読み上げには端末の日本語音声を選んでください。</p> : null}</div> : activeTask.group === '画像AI' ? <div className="image-input-area"><label className="image-dropzone"><Icon name="fa-cloud-arrow-up"/><strong>{imageFile ? imageFile.name : '画像を選択'}</strong><span>JPG・PNG・WebPに対応</span><input type="file" accept="image/*" onChange={e => {const file=e.target.files?.[0];if(file){setImageFile(file);setImagePreview(URL.createObjectURL(file));setOutput(null);}}}/></label>{imagePreview && <img className="image-preview" src={imagePreview} alt="選択した画像"/>}</div> : <textarea className="input-area" value={input} onChange={e => setInput(e.target.value)} placeholder="ここに文章を入力してください..." />}<div className="workbench-actions"><span className="char-count">{activeTask.id === 'audio-transcribe' ? (audioFile ? audioFile.name : '音声未選択') : input.length.toLocaleString() + ' 文字'}</span><button className="primary-button" disabled={(activeTask.group === '画像AI' ? !imageFile : activeTask.id === 'audio-transcribe' ? !audioFile : !input.trim()) || loading} onClick={runTask}>{loading ? <><Icon name="fa-spinner" className="spin"/> 処理中...</> : <><Icon name="fa-play"/> 実行する</>}</button></div></div>
        {(progress || error || output) && <div className="result-panel"><div className="result-heading"><strong><Icon name="fa-wand-magic-sparkles"/> 結果</strong>{output && <button className="text-link" onClick={() => navigator.clipboard?.writeText(JSON.stringify(output,null,2))}><Icon name="fa-copy"/> コピー</button>}</div>{progress && <div className="progress-wrap"><div className="progress-label"><span>{progress.status}</span><span>{progress.value == null ? '' : progress.value + '%'}</span></div><div className="progress-track"><span style={{width: progress.value == null ? '35%' : progress.value + '%'}} /></div></div>}{error && <div className="error-box">{error}</div>}{output?.mode === 'generated-audio' && audioUrl && <div className="generated-audio"><audio controls src={audioUrl} className="audio-player"/><a className="secondary-button" href={audioUrl} download="low-latte-speech.wav"><Icon name="fa-download"/> 音声を保存</a></div>}{output?.mode === 'native-ja' && <div className="generated-audio"><button className="primary-button" onClick={()=>{const utterance=new SpeechSynthesisUtterance(output.text);utterance.lang='ja-JP';speechSynthesis.cancel();speechSynthesis.speak(utterance);}}><Icon name="fa-volume-high"/> 読み上げる</button><button className="secondary-button" onClick={()=>speechSynthesis.cancel()}>停止</button></div>}{output?.text && output.mode !== 'generated-audio' && output.mode !== 'native-ja' && <pre className="output">{output.text}</pre>}{output && !output.text && <pre className="output">{JSON.stringify(output,null,2)}</pre>}</div>}
        <div className="model-footnote"><Icon name="fa-circle-info"/> 使用モデル: {activeTask.model === 'native-ja' ? '端末・ブラウザ標準の日本語音声' : <a href={`https://huggingface.co/${activeTask.model}`} target="_blank" rel="noreferrer">{activeTask.model}</a>}</div>
      </section>}
      {active === 'chat' && <section className="page chat-page"><div className="page-heading"><div><span className="eyebrow muted-eyebrow">LOCAL LANGUAGE MODEL</span><h1>AIチャット</h1><p>会話内容はこのブラウザ内で処理されます。</p></div><div className="tool-model-picker"><label>使用モデル<select value={selectedModels.chat || TASKS[0].model} onChange={e => setSelectedModels(prev => ({...prev,chat:e.target.value}))}>{MODEL_OPTIONS.chat.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}</select></label><span className="model-chip"><Icon name="fa-cube"/>{selectedModels.chat || TASKS[0].model}</span></div></div><div className="chat-window"><div className="chat-messages">{messages.length === 0 && <div className="chat-empty"><div className="chat-empty-icon"><Icon name="fa-comments"/></div><h2>何から始めますか？</h2><p>アイデア出し、文章作成、質問などを気軽にどうぞ。</p><div className="prompt-suggestions">{['アイデアを3つ提案して','Transformerモデルについて教えて','今日のタスクを整理したい'].map(s => <button key={s} onClick={() => setChatInput(s)}>{s}<Icon name="fa-arrow-up-right-from-square"/></button>)}</div></div>}{messages.map((m,i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar"><Icon name={m.role === 'user' ? 'fa-user' : 'fa-wand-magic-sparkles'}/></div><div className="message-body"><span>{m.role === 'user' ? 'あなた' : 'low-latte AI'}</span><p>{m.text}</p></div></div>)}{loading && <div className="message assistant"><div className="message-avatar"><Icon name="fa-wand-magic-sparkles"/></div><div className="message-body"><span>low-latte AI</span><p className="typing">考えています<span>.</span><span>.</span><span>.</span></p></div></div>}</div><div className="chat-composer"><textarea value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => {if(e.key === 'Enter' && !e.shiftKey){e.preventDefault();sendChat();}}} placeholder="メッセージを入力..." rows="1"/><button className="send-button" disabled={!chatInput.trim() || loading} onClick={sendChat} aria-label="送信"><Icon name="fa-arrow-up"/></button></div><div className="chat-disclaimer">AIの回答は不正確な場合があります。初回はモデルのダウンロードに時間がかかります。</div></div>{error && <div className="error-box">{error}</div>}</section>}
    </main>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);

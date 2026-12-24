/**
 * Lumoで利用するタスク・モデル一覧と表示用メタデータ。
 * UIから分離して、モデル情報の変更を単体テストできるようにする。
 */
export const TASKS = [
  { id: 'chat', name: 'AIチャット', desc: 'ローカルモデルと自由に会話', icon: 'fa-comments', group: '生成AI', color: 'violet', model: 'onnx-community/LFM2.5-350M-ONNX', task: 'text-generation', status: '準備中' },
  { id: 'summarize', name: '文章要約', desc: '長い文章を短く整理', icon: 'fa-align-left', group: '文章AI', color: 'blue', model: 'Xenova/distilbart-cnn-6-6', task: 'summarization' },
  { id: 'sentiment', name: '感情分析', desc: '文章のポジティブ・ネガティブを判定', icon: 'fa-face-smile', group: '文章AI', color: 'amber', model: 'Xenova/distilbert-base-uncased-finetuned-sst-2-english', task: 'sentiment-analysis' },
  { id: 'translate', name: '翻訳', desc: '日本語から英語へ翻訳', icon: 'fa-language', group: '文章AI', color: 'green', model: 'Xenova/opus-mt-ja-en', task: 'translation' },
  { id: 'embedding', name: '特徴量抽出', desc: '文章をベクトルに変換', icon: 'fa-vector-square', group: '解析', color: 'pink', model: 'Xenova/all-MiniLM-L6-v2', task: 'feature-extraction' },
  { id: 'image-classify', name: '画像分類', desc: '画像に写っているものをAIが判定', icon: 'fa-camera', group: '画像AI', color: 'blue', model: 'Xenova/vit-base-patch16-224', task: 'image-classification' },
  { id: 'image-caption', name: '画像説明', desc: '画像の内容を自然な文章で説明', icon: 'fa-image', group: '画像AI', color: 'pink', model: 'Xenova/vit-gpt2-image-captioning', task: 'image-to-text' },
  { id: 'image-generate', name: '画像生成', desc: '文章からオリジナル画像を生成', icon: 'fa-wand-magic-sparkles', group: '画像生成', color: 'violet', model: 'prism-ml/bonsai-image-ternary-4B-mlx-2bit', task: 'text-to-image' },
  { id: 'video-generate', name: '動画生成', desc: '文章から短い動画を生成（実験）', icon: 'fa-film', group: '動画生成', color: 'blue', model: 'Wan-AI/Wan2.1-T2V-1.3B-Diffusers', task: 'text-to-video' },
  { id: 'music-generate', name: '音楽生成', desc: '説明文や歌詞から音楽を生成（実験）', icon: 'fa-music', group: '音楽生成', color: 'pink', model: 'ACE-Music/acestep-v15-xl-turbo-diffusers', task: 'text-to-music' },
  { id: 'audio-transcribe', name: '音声文字起こし', desc: '音声ファイルやマイク録音をテキスト化', icon: 'fa-file-audio', group: '音声AI', color: 'green', model: 'Xenova/whisper-tiny', task: 'automatic-speech-recognition' },
  { id: 'audio-speech', name: '音声合成', desc: 'テキストを音声に変換して再生・保存', icon: 'fa-volume-high', group: '音声AI', color: 'amber', model: 'native-ja', task: 'text-to-speech' },
];

export const MODEL_OPTIONS = {
 chat: [
  {id:'onnx-community/SmolLM-135M-Instruct-ONNX',label:'SmolLM 135M（超軽量・実験）'},
  {id:'Xenova/OpenELM-270M-Instruct',label:'OpenELM 270M（超軽量・珍しい）'},
  {id:'onnx-community/LFM2.5-350M-ONNX',label:'Liquid LFM2.5 350M（推奨・日本語対応）'},
  {id:'onnx-community/llm-jp-3-150m-instruct3-ONNX',label:'LLM-jp-3 150M Instruct3（日本語・ONNX）'},
  {id:'WariHima/hourai2.5-90m-base-ja',label:'蓬莱2.5 90M（Base・GGUF変換待ち）'},
  {id:'Sido/makellm-ja-char-75m-chat',label:'makellm 日本語 75M（GGUF・ブラウザ実行）'},
  {id:'Sido/makellm-ja-char-200m-chat',label:'makellm 日本語 200M（GGUF・ブラウザ実行）'},
  {id:'Sido/makellm-ja-spm-200m-2x-8k',label:'makellm 日本語 SPM 238M（GGUF・ブラウザ実行／実験）'},
  {id:'LiquidAI/LFM2.5-1.2B-JP-202606-ONNX',label:'Liquid LFM2.5 1.2B JP（日本語特化・744MB・WebGPU）'},
  {id:'onnx-community/SmolLM2-360M-Instruct',label:'SmolLM2 360M（軽量）'},
  {id:'onnx-community/Qwen2.5-0.5B-Instruct',label:'Qwen2.5 0.5B（軽量・日本語向け）'},
  {id:'onnx-community/Qwen3-0.6B-ONNX',label:'Qwen3 0.6B（軽量・新世代）'},
  {id:'onnx-community/Qwen3-0.6B-DQ-ONNX',label:'Qwen3 0.6B DQ（スマホ向け・日本語対応・実験）'},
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
  {id:'Xenova/opus-mt-en-ja',label:'OPUS-MT 英語→日本語'},
  {id:'RemydreScarlet/plamo-3-translate-0.8b-onnx',label:'PLaMo 3 Translate 0.8B（多言語・実験）'}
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
 'image-generate': [
  {id:'prism-ml/bonsai-image-ternary-4B-mlx-2bit',label:'Bonsai Image 4B（Apache-2.0・約3.9GB）'}
 ],
 'video-generate': [
  {id:'Wan-AI/Wan2.1-T2V-1.3B-Diffusers',label:'Wan 2.1 1.3B（Apache-2.0・約6.7GB）'}
 ],
 'music-generate': [
  {id:'ACE-Music/acestep-v15-xl-turbo-diffusers',label:'ACE-Step 1.5 XL Turbo（MIT・約10.8GB）'}
 ],
 'audio-transcribe': [
  {id:'Xenova/whisper-tiny',label:'Whisper Tiny（超軽量）'},
  {id:'Xenova/whisper-base',label:'Whisper Base（標準）'},
  {id:'Xenova/whisper-small',label:'Whisper Small（高精度）'},
  {id:'Xenova/whisper-medium',label:'Whisper Medium（高精度・大容量）'}
],
 'audio-speech': [
  {id:'native-ja',label:'端末の日本語音声（追加モデル不要）'},
  {id:'irodori-tts-500m-v3',label:'Irodori-TTS 500M-v3（日本語・WebGPU・約1.26GB）'}
 ]
};

export const GROUPS = ['すべて', '生成AI', '文章AI', '解析', '画像AI', '画像生成', '動画生成', '音楽生成', '音声AI'];


export function getModelDetails(modelId) {
  const catalog = {
    'onnx-community/SmolLM-135M-Instruct-ONNX': {country:'アメリカ',developer:'Hugging Face',focus:'超軽量。短い質問や簡単な文章生成向け。',description:'メモリを抑えて動かしたい端末向けの小型モデル。複雑な指示には不向き。'},
    'Xenova/OpenELM-270M-Instruct': {country:'アメリカ',developer:'Apple',focus:'研究・軽量推論',description:'Appleが公開した効率重視の小型言語モデル。実験的な用途にも。'},
    'onnx-community/LFM2.5-350M-ONNX': {country:'アメリカ',developer:'Liquid AI',focus:'エッジ向け・日本語を含む9言語',description:'350Mパラメータの端末向けモデル。WebGPU向けQ4F16は約255MB、CPU fallback向けQ4は約294MB（通常WASMランタイム）。Transformers.js v4で実行します。'},
    'onnx-community/llm-jp-3-150m-instruct3-ONNX': {country:'日本',developer:'LLM-jp（国立情報学研究所・大学等の研究者コミュニティ）',focus:'日本語・軽量な指示追従',description:'150Mパラメータの日本語対応Instruct3モデル。ONNX版のQ4F16重みは約159MB、Q4は約268MB。まずは短い会話・簡単な指示向けに比較します。コンテキスト上限4096。'},
    'WariHima/hourai2.5-90m-base-ja': {country:'日本',developer:'WariHima（個人開発）',focus:'日本語専用・超小型Baseモデル',description:'約92.4Mパラメータ。Qwen3-Next系アーキテクチャのBaseモデルで、チャット形式を採用していますがInstruct調整済みではありません。Safetensors配布のため、現時点ではブラウザ推論用GGUFへの変換が必要です。'},
    'Sido/makellm-ja-char-75m-chat': {country:'日本',developer:'Sido（内田勉・個人開発）',focus:'日本語の雑談・挨拶',description:'約75Mパラメータの文字単位GPT-2チャット調整モデル。wllama/llama.cppでGGUFをブラウザ実行します。事実性は低く、雑談・挨拶の実験向けです。'},
    'Sido/makellm-ja-char-200m-chat': {country:'日本',developer:'Sido（内田勉・個人開発）',focus:'日本語のキャラクター会話',description:'約209.5Mパラメータの文字単位GPT-2チャットモデル。wllama/llama.cppでGGUFをブラウザ実行します。知識回答や計算には不向きな雑談特化モデルです。'},
    'Sido/makellm-ja-spm-200m-2x-8k': {country:'日本',developer:'Sido（内田勉・個人開発）',focus:'日本語チャット・8Kコンテキスト',description:'約238Mパラメータの日本語フルスクラッチモデル。wllama/llama.cppでGGUFをブラウザ実行します。Q8_0を使用しますが、作者の評価用SentencePiece経路とはトークン化が異なる可能性がある実験枠です。'},
    'LiquidAI/LFM2.5-1.2B-JP-202606-ONNX': {country:'アメリカ',developer:'Liquid AI',focus:'日本語特化・汎用チャット',description:'日本語向けに調整された1.17Bモデル。WebGPU向けQ4F16は約744MB。CPU向けの適切な軽量形式がないため自動WASM fallbackは行いません。Transformers.js v4が必要です。'},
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
  const size = modelId.includes('llm-jp-3-150m') ? '約159 MB（WebGPU Q4F16）/ 約268 MB（Q4）' : modelId.includes('hourai2.5-90m') ? '重み形式・容量は要確認' : modelId.includes('makellm-ja-char-75m') ? '約150 MB（GGUF F16）' : modelId.includes('makellm-ja-char-200m') ? '約232 MB（GGUF Q8_0）' : modelId.includes('makellm-ja-spm-200m') ? '約135 MB（GGUF Q4_0）/ 約254 MB（Q8）' : modelId.includes('LFM2.5-350M') ? '約255 MB（WebGPU Q4F16）/ 約294 MB（WASM Q4）' : modelId.includes('LFM2.5-1.2B-JP') ? '約744 MB（WebGPU Q4F16）' : modelId.includes('TinySwallow') ? '約1.06 GB' : estimate == null ? '要確認' : format(Math.max(0.08, estimate * 0.82)) + '〜' + format(estimate * 1.18);
  const quant = modelId.includes('q4f16') || modelId.includes('Qwen3-0.6B-ONNX') ? 'Q4 + FP16（設定）' : 'Q4（設定）';
  return { ...known, origin:known.country + '・' + known.developer, quant, size, estimateNote:'推定値。実際のダウンロード容量は配布ファイルにより異なります。' };
}


export function getTaskModelDetails(modelId, taskId) {
  if (taskId === 'chat') return getModelDetails(modelId);
  const profiles = {
    summarize: { focus:'文章の要約', description:'入力文の要点を抽出して短くまとめます。長文ではモデルごとの入力上限に注意してください。' },
    sentiment: { focus:'感情・評価の分類', description:'文章の極性や感情ラベルを推定します。英語専用モデルと多言語モデルがあります。' },
    translate: { focus:'機械翻訳', description:'学習済みの言語方向に翻訳します。モデル名の ja-en / en-ja を確認してください。' },
    embedding: { focus:'文章ベクトル・意味検索', description:'文章を数値ベクトルへ変換します。類似検索やクラスタリングの前処理に利用できます。' },
    'image-classify': { focus:'画像分類', description:'画像全体を学習済みカテゴリへ分類します。物体の位置検出ではありません。' },
    'image-caption': { focus:'画像の説明文生成', description:'画像の内容を自然文で説明します。細部や文字の読み取りは保証されません。' },
    'image-generate': { focus:'テキストから画像を生成', description:'Bonsai Image 4B。Diffusers.jsのWebGPUパイプラインで画像を生成します。Apache-2.0。初回ダウンロード約3.9GB。PC向けで、GPUの対応確認を通過してから取得します。' },
    'video-generate': { focus:'テキストから短い動画を生成', description:'Wan 2.1 1.3B。Diffusers.js対応のWebGPU動画生成モデル。Apache-2.0。モデル約6.7GB。非常に高負荷な実験機能です。' },
    'music-generate': { focus:'テキストから音楽を生成', description:'ACE-Step 1.5 XL Turbo。Diffusers.js対応の音楽生成モデル。MIT。モデル約10.8GB。非常に高負荷な実験機能です。' },
    'audio-transcribe': { focus:'音声認識・文字起こし', description:'音声をテキストへ変換します。音質・話者・言語によって精度が変わります。' },
    'audio-speech': { focus:'端末標準の音声合成', description:'OS・ブラウザに搭載された音声エンジンを使います。追加のAIモデルは取得しません。' },
    'audio-speech-irodori': { focus:'日本語音声合成・参照音声対応', description:'Irodori-TTS 500M-v3のFP16 ONNX版。参照音声を使った音声合成に対応します。モデルとTokenizerはブラウザ内で処理し、音声データをサーバーへ送信しません。MIT / Apache-2.0。初回ダウンロードは約1.26GB。' }
  };
  const profile = taskId === 'translate' && /plamo-3-translate-0\.8b-onnx/i.test(modelId)
    ? { focus:'53言語対応・翻訳専用', description:'PLaMo 3 Translate 0.8BのONNX変換版。翻訳先の言語を指定でき、入力元の言語は自動判定します。Transformers.js v4を使う実験的な統合です。' }
    : taskId === 'audio-speech' && modelId === 'irodori-tts-500m-v3' ? profiles['audio-speech-irodori']
      : profiles[taskId] || { focus:'モデルカードを確認', description:'用途や対応言語は配布元のモデルカードで確認してください。' };
  const developer = modelId.startsWith('Xenova/') ? 'Xenova（Transformers.js向け配布）' : modelId.split('/')[0] || 'モデルカード参照';
  let originalDeveloper = 'モデルカード参照';
  let country = '要確認';
  if (/plamo-3-translate-0\.8b-onnx/i.test(modelId)) { originalDeveloper = 'Preferred Networks（PFN）'; country = '日本'; }
  else if (/opus-mt/.test(modelId)) { originalDeveloper = 'Helsinki-NLP'; country = 'フィンランド'; }
  else if (/whisper-/.test(modelId)) { originalDeveloper = 'OpenAI'; country = 'アメリカ'; }
  else if (/blip-image-captioning/.test(modelId)) { originalDeveloper = 'Salesforce Research'; country = 'アメリカ'; }
  else if (/vit-base-patch16/.test(modelId)) { originalDeveloper = 'Google'; country = 'アメリカ'; }
  else if (/mobilenet_v4/.test(modelId)) { originalDeveloper = 'Google'; country = 'アメリカ'; }
  else if (/convnext/.test(modelId)) { originalDeveloper = 'Meta AI'; country = 'アメリカ'; }
  else if (/multilingual-e5/.test(modelId)) { originalDeveloper = 'Microsoft'; country = 'アメリカ'; }
  else if (/bge-small/.test(modelId)) { originalDeveloper = 'BAAI'; country = '中国'; }
  else if (/resnet-50/.test(modelId)) { originalDeveloper = 'Microsoft Research'; country = 'アメリカ'; }
  if (taskId === 'image-generate') { originalDeveloper = 'Prism ML'; country = '要確認'; }
  else if (taskId === 'video-generate') { originalDeveloper = 'Wan AI Team'; country = '中国'; }
  else if (taskId === 'music-generate') { originalDeveloper = 'ACE-Step Contributors'; country = '要確認'; }
  else if (taskId === 'audio-speech' && modelId === 'irodori-tts-500m-v3') { originalDeveloper = 'Aratako（Irodori-TTS）'; country = '日本'; }
  else if (taskId === 'audio-speech' && modelId === 'native-ja') { originalDeveloper = 'OS・ブラウザ標準音声エンジン'; country = '端末依存'; }
  const params = modelId.match(/(\d+(?:\.\d+)?)([BM])/i);
  const amount = params ? Number(params[1]) * (params[2].toUpperCase() === 'M' ? 0.001 : 1) : null;
  const size = taskId === 'audio-speech' && modelId === 'native-ja' ? '追加DLなし'
    : taskId === 'audio-speech' && modelId === 'irodori-tts-500m-v3' ? '約1.26 GB（FP16 ONNX一式）'
      : taskId === 'image-generate' ? '約3.9 GB'
      : taskId === 'video-generate' ? '約6.7 GB'
        : taskId === 'music-generate' ? '約10.8 GB'
          : amount == null ? 'モデルカードで要確認' : '約' + (amount * 1.05 + 0.12).toFixed(2) + ' GB（概算）';
  return {
    country, developer: originalDeveloper, distribution: developer,
    origin: country + '・' + originalDeveloper, focus: profile.focus,
    description: profile.description,
    quant: taskId === 'audio-speech' && modelId === 'native-ja' ? '端末標準'
      : taskId === 'audio-speech' && modelId === 'irodori-tts-500m-v3' ? 'FP16 ONNX'
        : taskId === 'image-generate' ? '2-bit MLX形式（Diffusers.js対応）'
        : ['video-generate', 'music-generate'].includes(taskId) ? '配布元のモデル形式'
          : 'Q8（Worker設定）',
    size,
    estimateNote: ['image-generate', 'video-generate', 'music-generate'].includes(taskId)
      ? 'Diffusers.jsの公式対応モデル。実際のGPUメモリ使用量はダウンロード容量とは異なります。'
      : taskId === 'audio-speech' && modelId === 'irodori-tts-500m-v3'
        ? 'モデル一式はHugging FaceのFP16 ONNXディレクトリを固定リビジョンから取得。参照音声の利用には本人の同意が必要です。'
        : '容量は概算です。実際の取得サイズはONNX構成・追加ファイル・量子化方式により異なります。'
  };
}

export function getChatModelProfile(model) {
  const id = model.id;
  const japanese = /sarashina|tinyswallow|qwen|lfm2\.5|llm-jp|hourai|makellm/i.test(id);
  const experimental = /Instruct-ONNX|DQ-ONNX|OpenELM|Apertus|granite|hourai|makellm/i.test(id);
  const params = id.match(/(\d+(?:\.\d+)?)([BM])/i);
  const size = params ? Number(params[1]) * (params[2].toUpperCase() === 'M' ? 1 : 1000) : 9999;
  const tier = size <= 400 ? '超軽量' : size <= 1000 ? '軽量' : '標準';
  const recommended = /LFM2\.5-(?:350M|1\.2B-JP)|Qwen2\.5-0\.5B|sarashina2\.2|TinySwallow/i.test(id);
  const details = getModelDetails(id);
  return { tier, japanese, experimental, recommended, thinking: /^onnx-community\/Qwen3-/i.test(id), ...details };
}

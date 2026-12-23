# Lumo — AI Workspace

Transformers.jsを使った、ブラウザ完結型のAI総合ワークスペースです。Lumoは文章・画像・音声をひとつにまとめ、端末内でAIを動かすプライベートな作業空間です。

## 開発

```bash
npm install
npm run dev
```

## ビルド

```bash
npm run build
npm run preview
```

## 方針

- AI推論は原則ブラウザ内で実行
- モデルは初回利用時に必要なものだけ取得
- Transformers.js / React / Viteを中心にOSSを活用
- ユーザーの入力データをアプリのサーバーへ送信しない
- WebGPUを優先し、WASMも利用可能にする

## AIタスク

- Text generation / chat
- Summarization
- Sentiment analysis
- Translation
- Feature extraction

画像・音声タスクは共通実行基盤の上に順次追加します。


## チャットモデルの選び方

モデル一覧では、チャットモデルごとに開発元・得意分野・量子化方式・初回ダウンロード容量の目安を表示します。容量はパラメータ数と量子化方式から算出した概算で、実際の取得サイズはONNXファイル構成や追加ファイルによって変わります。ブラウザキャッシュに保存されるため、初回のみ通信量が発生します。

### 日本発のオープンウェイトモデル

- **Sarashina 2.2 0.5B Instruct**（SB Intuitions）：日本語特化。MIT Licenseの元モデルをONNX CommunityがTransformers.js向けに変換したもの。
- **TinySwallow 1.5B Instruct**（Sakana AI）：Qwen2.5をベースに日本語能力を強化。ONNX CommunityによるTransformers.js向けONNX版を利用。

どちらもモデルカード上でTransformers.js対応を確認していますが、Lumo内での全端末・全ブラウザの推論動作を保証するものではありません。大きなモデルは端末メモリとGPU性能に依存します。

参考：
- https://huggingface.co/onnx-community/sarashina2.2-0.5b-instruct-v0.1-ONNX
- https://huggingface.co/onnx-community/TinySwallow-1.5B-Instruct-ONNX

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

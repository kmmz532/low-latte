# Lumo AIモデル拡張調査（2026-12）

この文書は、Lumoに追加するモデルを「モデルカードがある」だけで採用せず、公開重み・ライセンス・ブラウザ実行方式・端末負荷を確認するための調査台帳です。ここに記載した候補は、Lumoへの統合・実機動作を完了したことを意味しません。

## チャットモデル

### HinoMoto-100M-v7 — 調査候補、現時点では未統合

- 配布元: `FiShota/hinomoto-100m-v7`
- 開発元: Project HinoMoto（個人開発）
- 規模: 約100M（学習可能パラメータ43.4M）
- ライセンス: Apache-2.0
- 日本語向けの小型モデル。モデルカードには重み `pytorch_model.bin`、独自Tokenizer、独自のモデルクラスを使う手順が記載されている。
- 注意: 標準のTransformers.jsモデルとしてそのまま読み込めるとは確認できていない。独自実装の移植またはGGUF変換とTokenizer互換性の検証が必要。まずは配布ファイルと実行コードを確認し、既存ランタイムへ無理に登録しない。

参照: https://huggingface.co/FiShota/hinomoto-100m-v7

### 既存の日本語候補

- LLM-jp-3 150M Instruct3 ONNX
- makellm-ja-char 75M / 200M GGUF
- makellm-ja-spm 238M GGUF（Tokenizer経路に注意）
- これらは既存カタログ・ランタイムの対応状況を再確認してから比較評価する。

## 画像生成

### SD-Turbo ONNX WebGPU — PC向けの先行候補

- 配布元: `gizza-ai/sd-turbo-web`
- 基盤モデル: Stability AI SD-Turbo
- 実行: ONNX Runtime Web + WebGPU
- 512×512、1ステップの構成。量子化版は約1.65 GiB、FP16版は約2.4 GiB。
- ライセンス: Stability AI Community License。元モデルのAcceptable Use Policyも適用される。
- 注意: 画像分類・画像説明とは別の拡散モデル実行パイプラインが必要。モデル容量とGPUメモリのため、モバイルでは初期対象にしない。

参照: https://huggingface.co/gizza-ai/sd-turbo-web

### Diffusers.js — 将来の画像・動画・音楽生成ランタイム候補

- JavaScript + WebGPUで画像・動画・音楽の拡散モデルを実行するライブラリ。
- 現時点ではpreview扱い。モデルによっては数GB級で、実行可能なGPU・ブラウザ機能に依存する。
- Lumoの既存Transformers.js/ONNX処理へ混ぜず、専用Worker・独立したモデルキャッシュ・GPUメモリ予算を持つ別ランタイムとして評価する。

参照: https://github.com/huggingface/diffusers.js

## 音声生成（TTS）

### Irodori-TTS v4.1 ONNX WebGPU — 日本語TTSの有力候補

- 配布元: `ryusei-46/Irodori-TTS-v4.1-ONNX-WebGPU`
- 日本語専用。テキストと声の雰囲気を表すキャプションから音声を生成する。
- ライセンス: MIT（元モデル・Tokenizer・Codecのライセンス表記を含め、配布時は同梱LICENSEを保持）。
- 標準版の初回取得は約1.7 GB。公開説明ではPCのChrome/Edge + WebGPUを対象とし、iPhone/iPadはメモリ上限のため非対応。
- 参照音声機能を使う場合は、本人の明示的同意なしに他人の声を複製・なりすまししない。誤認させる音声・ディープフェイク用途に使わない。
- 注意: Transformers.jsの汎用TTS pipelineだけでは動かず、専用のONNXセッション構成と推論処理を移植する必要がある。

参照: https://huggingface.co/ryusei-46/Irodori-TTS-v4.1-ONNX-WebGPU

### Irodori-TTS 500M-v3 ONNX FP16 — 軽量化候補

- 配布元: `noguchis/irodori-tts-onnx`
- 日本語TTS。FP16一式は約0.65 GB。
- ライセンス: Irodori-TTSとSemantic-DACVAEはMIT、TokenizerはApache-2.0。配布物のLICENSESを保持する。
- ONNX Runtime Web + WebGPUの利用例と検証コードが公開されている。
- 注意: 専用パイプラインが必要。モバイル対応は未確認。

参照: https://huggingface.co/noguchis/irodori-tts-onnx

### Kokoro-82M — 日本語用としては保留

- Transformers.js / kokoro-jsで動く82MのTTSモデル。Apache-2.0、量子化ONNXも公開。
- ただし確認できたモデルカードは英語モデルとして掲載されている。日本語音声が使えることを確認できていないため、日本語TTSの候補としては採用しない。

参照: https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX

## 音声認識（ASR）

- `onnx-community/whisper-base` はTransformers.jsで使えるONNX配布があり、Apache-2.0表記を確認。
- `onnx-community/whisper-small` もTransformers.js対応ONNX配布がある。容量が大きくなるため、まずbaseを基準に比較する。
- 日本語音声の実データで精度・速度を評価し、既存のWhisper Tinyと選択できるようにする。

参照:
- https://huggingface.co/onnx-community/whisper-base
- https://huggingface.co/onnx-community/whisper-small

## 統合方針

1. タスクカテゴリをチャット・画像生成・音声生成・音声認識に分離する。画像分類や画像説明を画像生成と同じものとして扱わない。
2. 各タスクは専用Worker/ランタイムを使い、既存チャットWorkerのGPUメモリやキャッシュを圧迫しないようにする。
3. モバイルではモデル容量だけでなく、GPUメモリ・最大バッファ・初回ダウンロード量・実測推論時間を見て可否を判定する。
4. 端末標準TTSのフォールバックを残す。WebGPU非対応・メモリ不足でも既存の読み上げを失わない。
5. 採用前にモデルファイルの取得確認、ライセンス・派生元ライセンス確認、ハッシュ検証、Workerでのロード/推論テストを行う。
6. 実機検証が終わるまではUI上で「利用可能」と表示しない。

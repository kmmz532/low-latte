# Lumo AIモデル拡張調査（2026-12）

## 実装状況

- [x] 画像生成（Diffusers.js / Bonsai Image）: UI・専用Worker・GPU事前チェック・進捗・保存を実装。CIのテスト・ビルド成功。Pagesデプロイは該当runでキャンセルされ、公開反映は未確認。
- [x] 動画生成（Wan 2.1）: 実験UI・専用Worker経路を追加。MP4書き出しと実機互換性は未検証。
- [x] 音楽生成（ACE-Step）: 実験UI・専用Worker経路を追加。長時間モデルロードと実機推論は未検証。
- [ ] 日本語AI音声合成（Irodori-TTS）: ONNX一式・専用ランタイム・Tokenizerの分離統合が必要。次段階で実装する。
- [ ] 実機でのGPUメモリ・速度・WebCodecs検証。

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

## 画像・動画・音楽生成 — 初期統合済み

### Diffusers.js

- npm: `@huggingface/diffusers@0.0.1-preview.2`（完全固定）
- ライブラリ: Apache-2.0。プレビュー版のためAPI変更に備えてバージョンを固定。
- 専用Worker `src/generation.worker.js` で実行し、既存Transformers.jsチャットWorkerとは分離。
- 実行前に各Pipelineの `checkAvailability` を呼び、対応しないGPUではモデルをダウンロードしない。
- 初回ロードはユーザー操作時のみ。進捗を表示し、CPU offloadを有効にしてピークGPUメモリを抑える。終了・モデル切替時は `dispose()`。
- 生成重みは数GB規模。現時点の生成機能はPCのWebGPU対応Chromiumブラウザ向けとし、スマートフォンでは実行前にブロックする。

### 画像生成 — Bonsai Image

- モデル: `prism-ml/bonsai-image-ternary-4B-mlx-2bit`
- ライセンス: Apache-2.0
- 初回ダウンロード目安: 約3.9 GB
- 512 / 768 / 1024 の正方形解像度を選択できる4ステップのテキストから画像生成。初期値はGPU負荷を抑える512×512。
- Diffusers.js公式の対応モデル一覧に掲載されているモデルを使用。GPUバッファ上限の事前チェックを利用する。
- 量子化モデルでも実行時GPUメモリはダウンロードサイズと一致しない。Diffusers.jsの `checkAvailability` でモデルとGPUバッファ上限を確認し、`device_map: 'cpu'` とCPU offloadを併用する。GPUメモリ不足時はサイズを下げる案内と診断情報を表示する。実機の負荷検証は引き続き必要。

### 次の画像機能候補 — Kandinsky ImageSR 2.0

- Diffusers.jsの公式対応パイプライン `ModularPipeline` を使う画像高解像度化。2× / 4× の拡大と元解像度の補正に対応。
- GGUF配布 `kandinskylab/Kandinsky-ImageSR-2.0-GGUF` は約4.4 GB、MIT。公式ブログでDiffusers.js対応を確認。
- 既存Bonsaiの512〜1024px生成とは別タスクとして追加する。アップロード画像のプレビュー、入力画像の寸法・ファイルサイズ制限、出力寸法の事前表示、GPU対応確認、CPU offload/破棄、失敗時診断を先に設計する。
- `ModularPipeline` は通常の `DiffusionPipeline` とロード・呼び出し方が異なるため、現行の生成Workerへ単純にモデルIDだけ追加しない。専用経路と実機検証が必要。

参照: https://huggingface.co/blog/diffusersjs

### 動画生成 — Wan 2.1 1.3B

- モデル: `Wan-AI/Wan2.1-T2V-1.3B-Diffusers`
- ライセンス: Apache-2.0
- 初回ダウンロード目安: 約6.7 GB
- 低解像度・短尺の実験設定で追加。非常に高負荷で、PCでもGPUによっては失敗する可能性がある。
- MP4書き出しにはWebCodecs対応が必要。ブラウザ・GPUごとの実機検証は未完了。

### 音楽生成 — ACE-Step 1.5 XL Turbo

- モデル: `ACE-Music/acestep-v15-xl-turbo-diffusers`
- ライセンス: MIT
- 初回ダウンロード目安: 約10.8 GB
- テキスト説明と任意の歌詞から20秒の音楽を生成する実験機能。
- 非常に大きいため、モデル取得前の対応チェックと明示的なユーザー操作を必須にする。

### 過去候補の訂正: SD-Turbo ONNX Web

- `gizza-ai/sd-turbo-web` は変換手順・レシピであり、完成済みのONNX重みが公開されていることは確認できない。
- したがって、Lumoの実装候補からは外す。Diffusers.jsの公式対応モデルを優先する。

参照:
- https://huggingface.co/blog/diffusersjs
- https://github.com/huggingface/diffusers.js
- https://huggingface.co/prism-ml/bonsai-image-ternary-4B-mlx-2bit
- https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B-Diffusers
- https://huggingface.co/ACE-Music/acestep-v15-xl-turbo-diffusers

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

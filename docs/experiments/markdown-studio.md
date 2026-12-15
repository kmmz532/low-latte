# Markdown Studio — E01〜E04（2026-12-16）

旧版 [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) に保存済み。以下は当時の限定条件の記録であり、現在の製品の要件ではない。

## E01 操作領域

R03/R04・WCAG参照。EasyMDE固定7列・高さ40pxからCSS Gridの可変列と44px以上の目標、Tab操作へ。320/360/393/430/575/768 CSS pxで寸法・横はみ出し・編集/プレビュー/ヘルプを検証し通過。実際の誤タップ率・操作時間・変更前実測は未評価。[CI 49670679325](https://github.com/kmmz532/low-latte/actions/runs/49670679325) / [旧詳細](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/experiments/E01-touch-targets.md)。

## E02 起動安定性

R08参照。Ubuntu 24.04のChromium、各5独立コンテキスト、ライトモード、ローカルHTTPとCDN。編集・保存初期化までのperformance.now()、完了リクエスト・本文サイズ、エラーを記録。DNS等のキャッシュは完全に制御できない。

| 環境 | 起動時間5試行 (ms) | 中央値 (ms) | リクエスト数/回 | 本文転送量中央値 (B) | 失敗 |
| --- | --- | ---: | ---: | ---: | ---: |
| Desktop Chrome | 150.8, 151.6, 149.8, 147.6, 139.7 | 149.8 | 28 | 428132 | 0/5 |
| Pixel 7 | 143.7, 148.2, 138.9, 141.9, 144.2 | 143.7 | 28 | 428113 | 0/5 |

[CI 49670679325](https://github.com/kmmz532/low-latte/actions/runs/49670679325) / [旧詳細](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/experiments/E02-startup.md)。実機・他構成との比較は未実施。

## E03 DOM差分更新

R07参照。Marked/DOMPurify/Highlight.js/KaTeXの共通レンダラーで replaceChildren と morphdom 2.7.4 を比較。短文2節・長文100節・参照変更30節、2回ウォームアップ後各10回、順序交互。P95はnearest-rank（最大値）。同期DOM更新時間のみで、描画全体・レイアウト・ペイントを含まない。

| 環境 | 条件 | DOM更新中央値 (ms) 現行→候補 | P95 (ms) 現行→候補 | DOM変更数中央値 現行→候補 | 生成時間中央値 (ms) |
| --- | --- | --- | --- | --- | --- |
| PC | 短文 | 0.2→0.1 | 0.2→0.1 | 52→1 | 1.4 |
| PC | 長文 | 3.9→1.8 | 11.7→7.5 | 2404→1 | 32.25 |
| PC | 参照変更 | 1.25→0.75 | 2.7→1.0 | 724→30 | 9.55 |
| Pixel 7 emulation | 短文 | 0.2→0.1 | 0.3→0.2 | 52→1 | 1.55 |
| Pixel 7 emulation | 長文 | 4.25→2.0 | 12.9→2.6 | 2404→1 | 32.15 |
| Pixel 7 emulation | 参照変更 | 1.3→0.75 | 1.9→1.6 | 724→30 | 9.9 |

全条件で出力一致。追加検証でノード/選択/スクロール保持、サニタイズ、Mermaid生成も成功。[CI 49671010917](https://github.com/kmmz532/low-latte/actions/runs/49671010917)、[49671400379](https://github.com/kmmz532/low-latte/actions/runs/49671400379)（8テスト成功）。製品転換のためmorphdomは本番未採用。CDN導入費用・エンドツーエンド性能は未評価。Lezerは参照リンク検証の制約で保留。[旧詳細](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/experiments/E03-preview.md)。

## E04 識別子

R05/R06参照。曖昧なrevision/current/content等を記述的な名前に変更、行数維持。[CI 49671400379](https://github.com/kmmz532/low-latte/actions/runs/49671400379)成功。人による理解度・時間の比較は未実施。[旧詳細](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/experiments/E04-code-quality.md)。

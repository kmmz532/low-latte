# 引き継ぎ — low-latte

2026-12-16 / 確認HEAD: `2d54acb6e20e0020c2beb2e62a4cc321ba179e5c`（今回の文書変更前）。最新main・差分・CIを再確認する。

## 現在地・次の作業

Data Studio（CSV/TSV可視化）をmainで公開。旧Markdown Studioは [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) に保存済み。プロダクトは変更自由。

1. Pixel 7のタイムアウトを [最新CI](https://github.com/kmmz532/low-latte/actions/runs/49675041241)（確認時 completed/failure）の工程名と失敗時トレースで特定する。従来は4件中3件成功、モバイルのみタイムアウト。実機の起動停止原因も未確定。後処理エラーを根本原因と決めつけない。
2. E07/E08の結果を更新し、未検証のPNG/SVG保存などを確認する。E09は指示短縮・診断追加済み、効果比較未実施。
3. Data Studioの先頭ゼロ・日付・軸型/集計・大規模データの課題を既存APIと比較する。性能はE10の測定手順を参照。転換するなら旧mainを data-studio 等のブランチに保存してからmainを更新。

## 実行・構成

- [公開サイト](https://kmmz.jp/low-latte/) / [README](../README.md) / [Actions](https://github.com/kmmz532/low-latte/actions)
- index.html（UI・CDN）、app.js（データ・描画）、assets/style.css、tests/smoke.spec.cjs。Bootstrap、Papa Parse、Grid.js、Vega系。版・配布先は現行HTMLを参照。ビルド不要。
- リポジトリルートで `python3 -m http.server 8765 --bind 127.0.0.1`。別端末で `npm install --no-save --package-lock=false @playwright/test@1.58.2`、`npx playwright install chromium`、`npx playwright test tests/smoke.spec.cjs --workers=1 --trace retain-on-failure`、`node --check app.js`。Linux依存は現行CI参照。CDN接続が必要。生成物はコミットしない。
- UTF-8、1MB・50列・10,000行、空/重複列名不可。型推定で先頭ゼロが失われる場合あり、日付推定なし。表検索はグラフに非連動。入力データは送信・永続化しない。旧版の保存データに触れない。

## 記録とナレッジ

- [開発原則](principles.md) / [汎用ナレッジ](knowledge/README.md) / [研究索引](research/README.md) / [実験](experiments/README.md) / [ADR](decisions/README.md)
- E01〜E04は旧版の実験、E05〜E08はData Studio。E09〜E10は開発環境。旧版8テスト成功、E05/E06自動評価成功。詳細は各実験へ。E10で文書の入口を短縮。実トークン・生産性比較は未実施。
- 過去の詳しい引き継ぎは [変更前の履歴](https://github.com/kmmz532/low-latte/blob/2d54acb6e20e0020c2beb2e62a4cc321ba179e5c/docs/HANDOFF.md) に残る。今後このファイルは現在地と次の行動だけを更新する。

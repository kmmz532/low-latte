# 引き継ぎ — low-latte

2026-12-16 / 確認HEAD: `1eccf8f3276846cb2463fcc19e9254953dd4161a`（整理前）。最新main・差分・CIを再確認する。

## 現在地・次の作業

Data Studio（CSV/TSV可視化）をmainで公開。旧Markdown Studioは [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) に保存済み。プロダクトは変更自由。

候補（固定の作業順ではない）:

1. Pixel 7のタイムアウトを [最新CI](https://github.com/kmmz532/low-latte/actions/runs/49675041241)（確認時 completed/failure）の工程名と失敗時トレースで特定する。従来は4件中3件成功、モバイルのみタイムアウト。実機の起動停止原因も未確定。後処理エラーを根本原因と決めつけない。
2. E07/E08の結果を更新し、未検証のPNG/SVG保存などを確認する。E09は指示短縮・診断追加済み、効果比較未実施。
3. Data Studioの先頭ゼロ・日付・軸型/集計・大規模データの課題を既存APIと比較する。性能は[E10の測定手順](experiments/development.md)を参照。転換するなら旧mainを data-studio 等のブランチに保存してからmainを更新。

## 実行・構成

- [公開サイト](https://kmmz.jp/low-latte/) / [README](../README.md) / [Actions](https://github.com/kmmz532/low-latte/actions)
- index.html（UI・CDN）、app.js（データ・描画）、assets/style.css、tests/smoke.spec.cjs。Bootstrap、Papa Parse、Grid.js、Vega系。版・配布先は現行HTMLを参照。ビルド不要。
- リポジトリルートで `python3 -m http.server 8765 --bind 127.0.0.1`。別端末で `npm install --no-save --package-lock=false @playwright/test@1.58.2`、`npx playwright install chromium`、`npx playwright test tests/smoke.spec.cjs --workers=1 --trace retain-on-failure`、`node --check app.js`。Linux依存は現行CI参照。CDN接続が必要。生成物はコミットしない。
- UTF-8、1MB・50列・10,000行、空/重複列名不可。型推定で先頭ゼロが失われる場合あり、日付推定なし。表検索はグラフに非連動。入力データは送信・永続化しない。旧版の保存データに触れない。

## 資料

[索引](README.md) / [Data Studioの実験](experiments/data-studio.md) / [開発環境の実験](experiments/development.md)。既存の実装・資料は変更可能であり、記載された次の作業は候補である。新しい根拠・目的に基づいて優先順位やプロダクトを変更してよい。

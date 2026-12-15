# 引き継ぎ — low-latte

2026-12-16 / 確認HEAD: `77afea16175538fa2b88169d29aaab85c6b9dad3`（整理前）。最新main・差分・CIを再確認する。

## 現在地・次の作業

Data Studio（CSV/TSV可視化）をmainで公開。旧Markdown Studioは [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) に保存済み。プロダクトは変更自由。

候補（固定の作業順ではない）:

1. ブラウザCIの失敗を最初の失敗箇所・トレースから診断する。確認済みrun 49676303128はブラウザテスト失敗、Pagesのrun 49676300814は成功。従来は4件中3件成功、Pixel 7がタイムアウト。最新失敗の個別原因は未確認。実機の起動停止原因も未確定。後処理エラーを根本原因と決めつけない。
2. E07/E08の結果を更新し、未検証のPNG/SVG保存などを確認する。E09は指示短縮・診断追加済み、効果比較未実施。
3. Data Studioの先頭ゼロ・日付・軸型/集計・大規模データの課題を既存APIと比較する。性能は[E10の測定手順](experiments/development.md)を参照。転換するなら旧mainを data-studio 等のブランチに保存してからmainを更新。


## 参照先

起動・テストは [README](../README.md)、現行の要件・制約・内部設計は [製品仕様](product.md)、経緯は [実験](experiments/README.md) と [ADR](decisions/README.md)。既存の実装・資料・次の作業候補は新しい根拠に基づき変更してよい。

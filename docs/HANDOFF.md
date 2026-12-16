# 引き継ぎ

2026-12-16 / 現行製品 RasterRelay（旧Image Studio）。Markdown Studioの旧mainは markdown-studio-2026-12-16-final に保存済み。旧保存データ・ブランチは維持。

## 現在地

基準 2f22c1fe08fac60861373bb428a860633ef05564 のCI 49747508475・Pages 49747506198 は成功。再調査とUIナレッジを追加し、RasterRelayへの改名、ネイティブ入力形式の拡張、オンデマンド比較、貼付けを実装。最新CI・公開版・実機は未確認。

## 次の作業

1. 最新CIと公開ページを確認し、ICO/AVIF/APNGを含む実画像・端末で検証する。
2. HEIC/HEIF、TIFF、JPEG XL、AVIF出力などの追加コーデックを、実際の固定版・安全性・メモリ・配布量から比較する。現時点は未実装。
3. 固定寸法、連番命名、回転、設定保存を段階的開示で設計し、タスク時間・誤操作・メモリ負荷を評価する。市場の定量的需要は未検証。

[製品仕様](product.md) / [市場調査](research/searches/2026-12-16-image-market.md) / [UIナレッジ](knowledge/interaction-design.md)

# 引き継ぎ

2026-12-16 / RasterRelay。旧Markdown Studioは `markdown-studio-2026-12-16-final` に保存済み。

## 現在地

- 全9形式・72変換ページ、GIF作成と分解、トップ詳細加工。CI 49754022650は31件成功。
- ヘルプホバーの位置・遅延修正、PWA・favicon・OGP・構造化データ・縮小サムネイルを導入。全76ページの生成を共通化。
- CI 49760004687: 34件成功、1件失敗。サムネイル・OGP・基本オフライン変換は通過し、未訪問ページのオフライン案内のみ失敗。Chromiumのcontext.setOfflineではWorkerの通信停止を保証できないため、実HTTPサーバーを停止するサブディレクトリ公開テストに変更。再検証CI 49762862431で全35件成功。Pages 49760002769は成功。

- 生成時の共通リビジョン付与・新旧HTML混在防止・インストール時のリビジョン照合を実装。生成の再実行一致を確認。新規CI・公開版は未確認。

## 次

最新CIの確認、PWA更新時の資産整合性、追加コーデックのオフライン範囲・容量評価、実機・性能測定、複雑なGIF合成。HEIC/JXLは未実装。Pages直接デプロイへの移行は [deployment.md](deployment.md)。検索登録・SNS表示・実機インストールは未確認。

[製品仕様](product.md) / [SEO](knowledge/seo.md) / [UIナレッジ](knowledge/interaction-design.md)

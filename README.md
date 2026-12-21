# low-latte

ライブラリ・標準APIを活用し、自作コードを最小限にするプロダクト開発実験。

## Database Studio

SQLiteデータベースをブラウザ内で作成・操作するローカルファーストのツール。SQL実行、テーブル閲覧、複数DB管理、SQLiteファイルのインポート・エクスポートに対応する。SQLとDBファイルは外部送信しない。永続化はIndexedDB。SQLiteエンジンはsql.js (WASM) を固定版CDNから取得する。

ビルド不要。ルートで静的HTTPサーバーを起動する。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

http://127.0.0.1:8765/ を開く。Playwrightテストは別途セットアップする。

[開発資料](docs/README.md) · [仕様](docs/product.md) · [AI向け指示](AGENTS.md)

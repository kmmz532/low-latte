# ブラウザ内データベースの技術調査

確認日: 2026-12-21。公式ドキュメントを優先した初期調査。実機性能・全機能互換性・ライセンスの詳細監査は未実施。

## エンジン候補

| エンジン | ブラウザ内実行 | 永続化 | 用途・判断 |
| --- | --- | --- | --- |
| SQLite WASM / sql.js | 可能 | メモリ上のDBをエクスポートしIndexedDBへ保存 | SQLiteファイルを扱う軽量MVPとして採用。保存時にDB全体をシリアライズする。 |
| SQLite公式WASM | 可能 | Worker + OPFS VFS | 本命の改善候補。OPFSはWorker限定。配信ヘッダーCOOP/COEP等の要件、ブラウザ差、公開基盤の制約を確認する。 |
| PostgreSQL / PGlite | 可能 | IndexedDB VFS | 実際のPostgreSQL WASM。次のエンジン候補。単一接続であり、IndexedDB FSは起動時にファイル群をメモリへ読み込み、クエリ後に変更ファイルをflushする。 |
| DuckDB-Wasm | 可能 | OPFS等の構成を評価 | CSV・Parquet・大規模データ分析に適する別用途の候補。通常のOLTPデータベースとは役割を分ける。 |
| MySQL / TiDB-Wasm | 実験的な選択肢あり | 実装依存 | TiDB-WasmはMySQL互換SQLを実験できる過去プロジェクト。ただしWASM本体が約70MB（圧縮約13MB）、モバイルブラウザ制約等が報告されている。実際のMySQL Serverそのものと同一視しない。初期MVPには採用しない。 |

## 重要な一次資料

- [SQLite WASM公式README](https://github.com/sqlite/sqlite-wasm): npmパッケージ、WorkerでのOPFS利用、COOP/COEPヘッダー。
- [SQLite WASM永続化資料](https://sqlite.org/wasm/doc/trunk/persistence.md): OPFSはWorker内のみ。VFSごとの性能・並行性・互換性の違い。
- [sql.js公式](https://sql.js.org/): SQLiteをWASMで実行。基本形はメモリ内DBで、ファイルのimport/exportを行う。
- [PGlite公式概要](https://pglite.dev/docs/about): PostgreSQLをWASMとしてブラウザ内で実行。
- [PGliteファイルシステム](https://pglite.dev/docs/filesystems): ブラウザではIndexedDB VFSを推奨。OPFS VFSはSafari非対応の制約が記載されている。
- [DuckDB-Wasm論文](https://duckdb.org/pdf/VLDB2022-kohn-duckdb-wasm.pdf): Web向け分析DBとしてWorkerでの非同期クエリ等を説明。
- [Google web.dev: WordPress PlaygroundとWASM](https://web.dev/articles/wordpress-playground): ブラウザで動作するMySQL WASMがないため、WordPress PlaygroundがSQLiteを利用し、MySQLクエリを変換する経緯を説明。
- [TiDB-Wasm紹介](https://idiks.com/blog/tidb-in-the-browser-running-a-golang-database-on-webassembly/): MySQL互換の実験候補だが、サイズ・メモリ・モバイル互換の制約が大きい。

## 判断

1. 最初からエンジン選択UIだけ作り、実装されていないDBを選択できるようにはしない。
2. MVPはSQLite。既存のSQLiteファイルを開けること、エクスポートできることを優先。
3. 次にPGliteを追加する価値が高い。IndexedDB永続化がライブラリ側にあり、PostgreSQL方言や拡張も検証できる。
4. DuckDB-Wasmは分析ワークスペースとして追加する場合に検討。
5. MySQL互換を必要とする場合、TiDB-Wasmの現状・サイズ・モバイル性能・保守状態を再調査する。MySQL Serverそのものの実行と、MySQL方言互換エンジンを区別する。
6. いずれも初期化時間、WASM転送量、メモリ、DBサイズ別の保存・再読込時間、モバイル動作を測定してから採否を決める。

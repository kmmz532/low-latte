# 引き継ぎ

2026-12-21 / Database Studio

## 現在地

- RasterRelayのmainを `rasterrelay-2026-12-21` に保存し、元main SHA `0a5b8cf5f90048ef0590c1e79ba7e2ae621928b4` と一致することを確認。
- Database Studioへプロダクト転換。SQLite WASM (sql.js) によるブラウザ内実行、IndexedDB保存、複数DB、SQL実行、テーブル閲覧、SQLiteファイルのインポート・エクスポートを実装。
- CI 50726705423: 12/12成功。SQLite実行、IndexedDB永続化、SQLエラー、DB作成・切替、SQLite import/export、SQL履歴、CSV / JSON取込・結果出力、320〜430px幅をChromiumで検証。
- WASM調査を追加。SQLite公式WASM/OPFS、PGlite、DuckDB-Wasm、TiDB-Wasmを比較。MySQL互換の実験実装とMySQL Server本体を区別する。
- SQL選択範囲実行を追加し、選択したSQLだけを実行できることもChromiumで検証済み。
- 実機確認・性能測定は未実施。

## 次

1. SQL Worker化と実行キャンセルを設計・検証。UIスレッドを塞がない実行方式を優先。
2. CSV / JSON取込の型推定、文字コード、エラー時ロールバックを追加検証。
3. Android実機とPCで操作性・メモリ・DBサイズ別の保存時間を確認。
4. SQLite公式WASM + OPFSとsql.js + IndexedDBを比較。COOP/COEPヘッダーを設定できない公開環境での制約を確認。
5. PGlite (PostgreSQL) と DuckDB-Wasmを評価。MySQLは実際のブラウザ内実行環境とライセンス・互換性を確認してから判断。

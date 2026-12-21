# 引き継ぎ

2026-12-21 / Database Studio

## 現在地

- RasterRelayのmainを `rasterrelay-2026-12-21` に保存し、元main SHA `0a5b8cf5f90048ef0590c1e79ba7e2ae621928b4` と一致することを確認。
- Database Studioへプロダクト転換。SQLite WASM (sql.js) によるブラウザ内実行、IndexedDB保存、複数DB、SQL実行、テーブル閲覧、SQLiteファイルのインポート・エクスポートを実装。
- CI 50726117811: 7/7成功。SQLite実行、IndexedDB永続化、SQLエラー、DB作成・切替、SQLite import/export、320〜430px幅、作成ダイアログ取消をChromiumで検証。\n- WASM調査を追加。SQLite公式WASM/OPFS、PGlite、DuckDB-Wasm、TiDB-Wasmを比較。MySQL互換の実験実装とMySQL Server本体を区別する。\n- 実機確認・性能測定は未実施。

## 次

1. Playwrightで起動・SQL実行・永続化・インポート/エクスポート・DB切替・削除・エラーを検証。
2. Android実機とPCで操作性・メモリ・DBサイズ別の保存時間を確認。
3. Worker化と実行キャンセルを検証し、長時間SQLでUIが固まらないようにする。\n4. CSV / JSON取込の型推定、文字コード、エラー時ロールバックを追加検証。
4. SQLite公式WASM + OPFSとsql.js + IndexedDBを比較。COOP/COEPヘッダーを設定できない公開環境での制約を確認。
5. PGlite (PostgreSQL) と DuckDB-Wasmを評価。MySQLは実際のブラウザ内実行環境とライセンス・互換性を確認してから判断。

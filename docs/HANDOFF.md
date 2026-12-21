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

1. Worker化のCIを確認し、Worker停止時・初期化失敗時・DB切替中の競合を追加検証。
2. SQLキャンセルの全DBスナップショット方式を大容量DBで計測。OPFS移行後はファイルコピーなしの停止・復旧方法を検討。
3. SQLite公式WASM + OPFSを試作し、sql.js + IndexedDBと起動・保存・メモリ・複数タブ動作を比較。
4. エンジン共通RPC契約とDBメタデータ（engine/version）を設計し、PGliteを追加。PostgreSQLの型・複数ステートメント・永続化を検証。
5. DuckDB-Wasmを分析用エンジンとして追加。CSV/Parquetのローカル取込・クエリ・結果表示を検証。
6. Material Design 3への画面統一と不要ラベル削減を進める。Android実機・PCで操作性とメモリを測定。

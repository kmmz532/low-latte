# 引き継ぎ

2026-12-21 / Database Studio

## 現在地

- RasterRelayのmainを `rasterrelay-2026-12-21` に保存し、元main SHA `0a5b8cf5f90048ef0590c1e79ba7e2ae621928b4` と一致することを確認。
- Database Studioへプロダクト転換。SQLite WASM (sql.js) によるブラウザ内実行、IndexedDB保存、複数DB、SQL実行、テーブル閲覧、SQLiteファイルのインポート・エクスポートを実装。
- CI 50726705423: 12/12成功。SQLite実行、IndexedDB永続化、SQLエラー、DB作成・切替、SQLite import/export、SQL履歴、CSV / JSON取込・結果出力、320〜430px幅をChromiumで検証。
- WASM調査を追加。SQLite公式WASM/OPFS、PGlite、DuckDB-Wasm、TiDB-Wasmを比較。MySQL互換の実験実装とMySQL Server本体を区別する。
- SQL選択範囲実行を追加し、選択したSQLだけを実行できることもChromiumで検証済み。
- 実機確認・性能測定は未実施。

## 現在の追加作業（PR #1）

- `feature/multi-engine-worker` でWorker化・停止機能・Material Design 3の初期調整を進行中。PR #1はDraftのまま、main未マージ。
- SQL停止時のスナップショット競合を修正。キャンセル側が復元用バイト列をローカル変数に保持し、実行側はキャンセル時のUI/状態を変更しない。復元失敗も画面へ表示する。
- SQL実行前のスナップショット取得中は二重実行を防ぎ、準備エラーを画面に表示する。
- Workerモジュールのロード/メッセージエラーを捕捉し、RPCが無期限待ちにならないようにした。
- 初回CI失敗の原因をPlaywright traceで特定。CSPの `worker-src` がCDNからのES module importを拒否していた。許可リストに固定配布元の jsDelivr を追加して修正。13テストすべてが起動時に失敗していたため、CSP修正後のCIを再確認する。
- SQL Workerのキャンセル、IndexedDB永続化、SQL実行、DBファイルimport/exportを引き続きChromiumで検証中。以前のCI run 50727290376 はBrowser tests段階で実行中のまま。ログ取得不可のため成功扱いしない。最新commitのCI結果を確認すること。
- `database-worker.js` 内のSQLite処理をadapterに分離し、execute / listTables / readTable / export / importRows / capabilitiesを公開。UIからエンジン固有APIを隠す第一段階を実装。
- DBレコードへengineId / engineVersion / storageKind / recordVersionを追加。旧レコードはSQLiteとして移行。未対応エンジンのrecordを誤ってSQLiteで開かないようガード。
- SQL実行中のDB切替・作成・削除・importをガードし、SQL結果と別DBの保存先が混ざる競合を防止。
- `docs/decisions/database-engine-boundary.md` にエンジン・永続化・結果正規化・Worker RPC・キャンセルの共通契約を追加。
- PGlite IndexedDB/OPFSの挙動、DuckDB-Wasm OPFS + CHECKPOINT、SQLite OPFSのVFS制約を公式資料で再確認し、`docs/research/database-wasm.md` に追記。
- 不正なSQLiteファイルを開いても既存DBが維持されることのブラウザテストを追加。
- PGlite/DuckDB-WasmとSQLite公式WASM + OPFSの実装はまだ未着手。エンジン選択UIに未実装項目を表示しない。

## 次

1. 最新CIが止まる原因を特定する。WorkerのCDNロード、Browser test timeout、キャンセルテストを確認し、テストを通す。
2. SQLite adapterのテストを追加し、Worker RPCの失敗・復元・複数DB切替をCIで安定して検証する。
3. SQLite公式WASM + OPFSの最小プロトタイプを別セッション/ブランチで作り、既存sql.js+IndexedDBと性能・互換性・複数タブを比較する。既存データを壊す切替はしない。
4. PGliteを独立DBとして追加。IndexedDB FSから開始し、PostgreSQLの型・複数SQL・永続化・Worker終了後の復旧を検証する。
5. DuckDB-Wasmを分析用DBとして追加。CSV/Parquetを読み込み、Arrow結果を大きな配列に一括変換しない設計を検証する。
6. Material Design 3の画面全体を見直し、ラベルをさらに減らし、モバイル実機・PCで操作性とメモリを測定する。

# 引き継ぎ

2026-12-21 / Database Studio

## 現在地

- 旧RasterRelayは `rasterrelay-2026-12-21` に退避済み。元のmain SHAと一致を確認済み。
- `main` はDatabase Studio。ブラウザ内SQLite (sql.js)、IndexedDB永続化、複数DB、SQL実行、テーブル閲覧、SQLiteファイルのimport/export、CSV/JSON取込、結果export、SQL履歴、選択範囲実行を実装。
- PR #1は2026-12-21にsquash merge済み。merge commit: `354be7be2336c40d1d8da7b1e01c5081fa6dbd47`。
- SQL実行とSQLite操作をmodule Workerへ移動し、SQLite adapter経由で呼び出す。DBレコードにengine/version/storage metadataを保持する。
- SQL停止はWorker terminate + 実行前SQLite snapshot復元。DB全体のexport/importを伴うため、大容量DBでは負荷がある。
- SQLiteファイルのヘッダーを検証し、不正ファイルで現在のDBを置き換えない。
- UIをAndroidアプリ風のMaterial Design 3へ整理。英語の飾りラベル、重複表示、空状態の装飾アイコン、不要なサイドバー情報を削除。カードの影と小さすぎる文字も抑えた。
- CI: PR head `63f7bec` で14テスト中13成功後、失敗テストの修正を追加。PR run 50728816093はBrowser testsが完了したか未確認。merge後のpush run 50729044869も確認すること。成功扱いしない。
- PGlite、DuckDB-Wasm、SQLite公式WASM + OPFSは未実装。エンジン選択UIにも表示しない。
- Android実機・PCでの実機確認とDBサイズ別の性能測定は未実施。

## 次

1. merge後のCI run 50729044869を確認し、失敗があれば `main` に直接修正する。
2. Workerキャンセル・SQLite header validation・DB切替・import/exportのテストを安定させる。特に不正SQLite importで既存DBが維持されるテストを確認。
3. Material UIを実機で確認し、さらに不要な文字や表示がないか調整する。Androidアプリのようにシンプルで自然なUIを維持する。
4. SQLite公式WASM + OPFSの小さな試作を作り、sql.js + IndexedDBと性能・互換性・複数タブ動作を比較する。既存データを壊す移行はしない。
5. PGliteを独立したPostgreSQLエンジンとして追加。IndexedDB FSから開始し、型・複数SQL・永続化・Worker終了後の復旧を検証する。
6. DuckDB-Wasmを分析用エンジンとして追加。CSV/ParquetとArrow結果を扱い、大きな結果を一括配列化しない設計を検証する。

## 開発ルール

- 通常の作業は `main` に直接コミットする。
- ブランチは別プロダクトを `main` から退避するときだけ作る。
- 通常の機能追加でPull Requestを作らない。既存PRがある場合は確認してマージする。
- UIはSimple is best。Androidアプリ風のMaterial Design 3を基準に、AI-Slopな装飾・説明・重複表示を避ける。

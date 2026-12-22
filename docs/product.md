# Database Studio

## 目的

ブラウザ内でデータベースを作成・操作するローカルファーストの開発ツール。SQLを直接書く利用者と、GUIでテーブルやデータを確認したい利用者の両方を対象にする。通常の操作でデータを外部サーバーへ送信しない。アカウント・広告・課金は導入しない。

## MVP

| 要件 | 受入条件 |
| --- | --- |
| SQLite実行 | SQLite WASMをブラウザで初期化し、DDL・DML・SELECT・複数ステートメントを実行できる。 |
| DB管理 | 複数のDBを作成・切替・削除できる。 |
| 永続化 | IndexedDBにSQLiteファイルを保存し、再読み込み後も内容が残る。SQL実行後に保存する。 |
| テーブル一覧 | 内部SQLite管理テーブルを除き、ユーザーテーブルを一覧表示する。 |
| データ閲覧 | 選択テーブルの列・レコード・NULL・BLOBを表示する。大量データは先頭200件に制限する。 |
| ファイル | SQLiteファイルを開き、.sqliteでエクスポートできる。 |
| SQL履歴 | DBごとに直近30件の成功したSQLをブラウザ内に保存し、エディターへ復元できる。 |
| 選択範囲実行 | SQLエディターで選択した部分だけを実行できる。未選択時はエディター全体を実行する。 |
| 結果エクスポート | 最後のSQL実行結果をCSVまたはJSONとしてダウンロードできる。 |
| データ取込 | CSVヘッダー行またはJSONオブジェクト配列から新しいSQLiteテーブルを作成して取り込める。 |
| 操作性 | PC・スマートフォンで横はみ出しがなく、主要操作44px以上、キーボードでSQL実行できる。 |
| プライバシー | SQL・DBファイルを外部送信しない。SQLite WASMの固定配布資産取得のみCDN通信を許可する。 |
| エラー | SQL構文・制約違反・ファイル読込・初期化エラーを画面に表示し、入力を保持する。 |

## アーキテクチャ

- UIはSQLiteエンジンを専用Worker RPC経由で操作する。エンジン共通契約・永続化境界・結果正規化の詳細は [database-engine-boundary](decisions/database-engine-boundary.md) に定義。現時点で実装済みのエンジンはSQLiteのみ。
- MVPの実エンジンはSQLite WASM（sql.js）。SQLiteデータベースファイルとの互換性と軽い導入を優先する。
- sql.jsはメモリ上で動作するため、永続化はIndexedDBへエクスポート済みSQLiteバイト列を保存する。これはDB全体のシリアライズであり、大規模DBには不向き。DBレコードにはengineId / engineVersion / storageKind / recordVersionを保持し、旧レコードはSQLiteとして移行する。メモリと容量の実測後にSQLite公式WASM + OPFSを比較する。
- SQLite WASMの初期化・SQL実行・スキーマ/テーブル参照・CSV/JSON取込・DB exportは専用Web Workerへ分離。UIスレッドでDOM更新とIndexedDB連携を行う。
- SQL停止は同期処理中のWorkerをterminateし、実行直前に取得したDBスナップショットを新しいWorkerへ復元する方式。途中までの変更を残さないが、DB全体のスナップショット取得・復元コストがある。大容量DBではOPFS方式と合わせて再設計する。
- CSV / JSON取込は新規テーブル作成方式。CSVは1行目を列名、JSONはオブジェクト配列を想定し、列型は簡易推定する。高度な型指定や既存テーブルへのappendは未対応。
- SQL履歴はDBごとにブラウザlocalStorageへ直近30件を保存する。履歴はDBファイルには含まれず、ブラウザデータ消去で失われる。
- ブラウザ内のデータは同一オリジンのストレージに属し、ブラウザデータ消去・プライベートブラウズ・容量制限等で失われ得る。必要なDBファイルの定期エクスポートを推奨する。
- WASM配布元は固定バージョンに限定する。SQL文字列は利用者が自分のDBに対して実行する。将来共有・公開機能を加える場合は別途権限・隔離設計が必要。

## エンジン選択の方針

- UIとエンジン処理はWorker RPCを境界に分離し、将来は `create/open/exec/schema/table/export/import` の共通契約を定義する。各エンジンのSQL方言・永続化・結果型はアダプター内で扱い、共通機能が存在するように偽装しない。
- PostgreSQLはPGlite 0.6.3を利用し、ブラウザIndexedDB VFSをWorker内で実行する。SQLiteファイルとは別形式として管理し、PostgreSQLデータディレクトリのgzipバックアップ（.tar.gz）を出力する。PGliteは単一接続であり、Web Locksで同一DBの複数タブ同時利用を拒否する。SQLキャンセルは提供しない。tar.gzバックアップはPGliteのloadDataDirで復元できる。
- DuckDB-Wasmは分析用エンジンとして追加し、CSV/Parquet読み込みや列指向結果を扱う。OLTP用途のSQLite/PostgreSQLと同列の用途表示にしない。
- エンジンごとに保存形式・import/export・型変換・中断動作が異なる。DB一覧にはエンジン識別子とバージョンを持たせ、異なるエンジン間でファイル互換を約束しない。
- UIはAndroidアプリ風のMaterial Design 3を基準にする。Simple is bestを優先し、装飾的な見出し・不要なアイコン・重複する状態表示・余計な説明文を避ける。補足は必要な場合だけツールチップとアクセシブルな説明へ移す。

エンジンを選べる構成は目指すが、製品名が似ていても実行モデルは異なる。SQLiteは単一ファイル型でブラウザ内実行に適する。PostgreSQLはPGlite等のWASM実装を評価候補とする。DuckDB-Wasmは分析・Parquet/CSV用途の候補。MySQLは通常サーバー型であり、ブラウザ内でMySQLサーバー相当を実行できる成熟したWASM実装・永続化・互換性を確認するまでは、SQLite互換を装う選択肢として提供しない。リモートMySQL接続はブラウザから直接DBへ接続する安全でない設計にせず、認証・認可を備えたバックエンド経由の別機能とする。

## 制約・対象外

- 現在の実装エンジンはSQLiteとPostgreSQL（PGlite）。PostgreSQLはWorker内実行とIndexedDB VFS永続化を行い、PostgreSQL形式のtar.gzバックアップを出力する。現時点ではPGliteバックアップの再インポートは対応済み。安全なSQLキャンセルは未対応。MySQL・DuckDB-Wasm、サーバー接続、共同編集、同期、ユーザー認証は未実装。
- データ編集GUI、スキーマ変更GUI、複数タブ競合、巨大DBの性能保証は未実装。
- SQLite/sql.jsのIndexedDB保存はSQL実行ごとにDB全体を書き出す。大容量DBでは遅くなり、メモリを消費する。PGliteはIndexedDB VFSが変更ファイルをflushするが、起動時にDBファイル群をメモリへ読み込む。
- SQLiteの拡張・仮想テーブル・カスタム関数など、sql.jsビルドに含まれない機能は使えない。

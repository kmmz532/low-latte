# 引き継ぎ

2026-12-21 / Database Studio

## 現在地

- 旧RasterRelayは `rasterrelay-2026-12-21` に退避済み。元のmain SHAと一致を確認済み。
- `main` はDatabase Studio。ブラウザ内SQLite (sql.js)、IndexedDB永続化、複数DB、SQL実行、テーブル閲覧、SQLiteファイルimport/export、CSV/JSON取込、結果export、SQL履歴、選択範囲実行を実装。
- PR #1はsquash merge済み。merge commit: `354be7be2336c40d1d8da7b1e01c5081fa6dbd47`。今後の通常開発はmainへ直接コミットする。
- SQL実行とSQLite操作はmodule Worker内。SQLite adapterが結果を共通形式 `columns: [{name, type?}], rows: [][]` に正規化する。UIはsql.js固有の `values` を参照しない。
- DBレコードはengine/version/storage metadataを持つ。現時点で本体UIが扱うエンジンはSQLiteのみ。
- SQL停止はWorker terminate + 実行前SQLite snapshot復元。DB全体のexport/importを伴うため、大容量DBでは負荷がある。
- SQLiteファイルのヘッダーを検証し、不正ファイルで現在のDBを置き換えない。importエラーは画面内に表示する。
- UIはMaterial Design 3の色ロール・タイポグラフィ・Filled/Tonal/Text buttonを使う。レスポンシブ構造はスマホのToolbar / Editor Area / Action Area、PCのNavigation Bar / Sidebar / Main Panelの3領域。DB一覧はスマホではドロワー内、PCではサイドバーに配置する。PCではサイドバーとアクション領域を独立して折りたため、境界のドラッグ・キーボード操作で幅を調整できる。幅と折りたたみ状態は `database-studio:workbench-layout:v1` に保存し、SQL/DB状態とは分離する。設計詳細は `docs/ui-layout.md`。常時表示の状態文（ローカル実行/保存済み等）や説明ラベルを削除し、必要なエラー・操作時だけ表示。Simple is best。
- PWA対応を追加。manifest、192/512px icon、standalone display、Service Worker app shell/runtime cache、オフライン起動、更新通知、インストールボタン（対応ブラウザのみ）。SQLiteデータはIndexedDBに保持し、オフラインでも利用する。
- `experiments/pglite/` にPGlite 0.6.3の隔離プロトタイプを追加。Worker + IndexedDB VFS、複数SQL、結果型、dump、再読み込み後の永続化を検証する。メインアプリには未統合。
- `docs/research/pglite-prototype.md` と `docs/research/database-wasm.md` に実装上の制約とOPFSの選択肢を記録。
- Browser CIはPGliteプロトタイプと自動テーブル名・インラインエラーを含めて実行中。最新run: 50729962242（commit `211d7c8d`）。成功未確認。古いrunはキャンセル済みか確認し、最新runのBrowser testsの結果を確認する。
- SQLite公式WASM + OPFS、PGlite本体統合、DuckDB-Wasmは未完了。エンジン選択UIには未実装のものを表示しない。

## UIライブラリ評価

- UIライブラリは未導入。Beer CSS 5.0.3をscoped CSSで隔離試作中（`experiments/ui-library-evaluation.html`）。実機・アクセシビリティ・ダークテーマ・オフライン配布を確認してから本体採用を決める。
- Material Webはmaintenance modeのため新規採用保留。Split.jsはキーボード・折りたたみ・ARIA・幅保存の要件を一括で満たさず、現時点では採用しない。

## 次
1. PWAのPlaywrightテストでmanifest、Service Worker制御、CDNのsql.js/WASMキャッシュ後のオフライン起動を確認。iOS Safari / Android Chromeでインストールと更新を実機確認。
2. UIをAndroid実機幅で確認し、M3コンポーネントの密度・色コントラスト・キーボード操作を調整。

1. 最新CI 50729659227の結果を確認。失敗したテストを直し、成功を確認する。
2. PGlite prototypeのChromium実行結果を確認し、CDN/Worker/IndexedDB FSの問題を解消する。Firefox/Safariでも確認する。
3. SQLite公式WASM + OPFSの隔離試作を作る。SAH PoolはCOOP/COEP不要で性能優先だが、同一DBの複数タブ同時接続に制約がある。初期化失敗時に既存データを消さない `preserveOnInitFailure: true` を使う。
4. CSV/JSON取込はファイル名をテーブル名にし、ブラウザのprompt/alertを廃止。DB作成・取込エラーは画面内に表示する。
5. PGliteを本体へ統合する前に、キャンセル仕様、単一接続と複数タブ、PostgreSQL型、native dump/import、DBレコードモデルを設計する。Worker強制終了をキャンセル手段にしない。
6. DuckDB-Wasmを分析用途として隔離試作。CSV/ParquetとArrow結果のページング・メモリ使用量を検証する。
7. UIを実機で確認。余計な説明・飾り・カードを増やさず、Androidアプリのような自然な操作感を維持する。

## 開発ルール

- 通常の作業は `main` に直接コミットする。
- ブランチは別プロダクトを `main` から退避するときだけ作る。
- 通常の機能追加でPull Requestを作らない。既存PRがある場合は確認してマージする。
- UIはSimple is best。Androidアプリ風のMaterial Design 3を基準に、AI-Slopな装飾・説明・重複表示を避ける。

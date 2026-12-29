# 引き継ぎ

2026-12-22 / Database Studio

## 現在地

- 旧RasterRelayは `rasterrelay-2026-12-21` に退避済み。元のmain SHAと一致を確認済み。
- `main` はDatabase Studio。ブラウザ内SQLite (sql.js)、IndexedDB永続化、複数DB、SQL実行、テーブル閲覧、SQLiteファイルimport/export、CSV/JSON取込、結果export、SQL履歴、選択範囲実行を実装。
- PR #1はsquash merge済み。merge commit: `354be7be2336c40d1d8da7b1e01c5081fa6dbd47`。今後の通常開発はmainへ直接コミットする。
- SQL実行とSQLite操作はmodule Worker内。SQLite adapterが結果を共通形式 `columns: [{name, type?}], rows: [][]` に正規化する。UIはsql.js固有の `values` を参照しない。
- DBレコードはengine/version/storage metadataを持つ。本体エンジンはSQLite、PostgreSQL、MariaDB。旧レコードでengineIdがない場合はSQLiteとして扱う。
- SQL停止はSQLiteのみ対応。Worker terminate + 実行前SQLite snapshot復元。PGliteとlite4mariadbは安全な中断手段を確認できていないため停止操作を無効化。
- SQLiteファイルのヘッダーを検証し、不正ファイルで現在のDBを置き換えない。importエラーは画面内に表示する。
- UIはネイティブHTML/CSSとMaterial Design 3の色・形状・タイポグラフィトークンで構成。UIアイコンはFont Awesome Free 7.3.1 Solid Web Fontsを使用し、CSSとフォントはバージョン固定のjsDelivr URLから読み込んでService Workerでキャッシュ。自作インラインSVGアイコンは使用しない。外部UIコンポーネントライブラリは未採用。幅900px以下はToolbar / Editor Area / Action Area、幅901px以上はNavigation Bar / Sidebar / Main Panel。DB一覧はコンパクト幅ではネイティブdialogのドロワー、広い画面ではサイドバー。デスクトップのペイン幅・折りたたみ状態は `database-studio:workbench-layout:v1` に保存し、SQL/DB状態とは分離。設計詳細は `docs/ui-layout.md`。
- PWA対応。manifest、192/512px icon、standalone display、Service Worker app shell/runtime cache、オフライン起動、更新通知、インストールボタン（対応ブラウザのみ）。SQLite/PGlite/MariaDBデータはIndexedDBに保持する。MariaDBのWASM資産取得後はService Workerのruntime cacheを利用する。MariaDB用にcontrolled navigationへCOOP/COEP: credentiallessを付与し、Cross-Origin Isolationを有効化する。
- PGlite 0.6.3をメインWorkerへ統合。PostgreSQLはIndexedDB VFSで永続化し、SQL実行、publicスキーマのテーブル一覧・プレビュー、CSV/JSON取込、tar.gzバックアップ出力と復元、同一DBの複数タブ排他に対応。安全なSQLキャンセルは未対応。隔離プロトタイプは回帰検証用に残す。
- lite4mariadb 0.1.2（MariaDB 13.1 / InnoDB）をメインWorkerへ統合。MariaDBはIDBFS/IndexedDBで永続化し、SQL実行、テーブル一覧・プレビュー、CSV/JSON取込、`.mariadb.tar.gz`バックアップ出力と復元、Web Locks排他に対応。pthread buildのためCOOP/COEPによるCross-Origin IsolationとSharedArrayBufferが必要。GitHub PagesではService Workerがcontrolled navigationへCOOP/COEP: credentiallessを付与する。pthread用JS workerは同一オリジンの仮想URLをService WorkerでCDN資産へ中継し、CSPでもクロスオリジンWorkerを禁止する。WASMは約17MB、ライセンスはGPL-2.0-only。
- `docs/research/pglite-prototype.md` と `docs/research/database-wasm.md` に実装上の制約とOPFSの選択肢を記録。MariaDBの制約と運用条件は `docs/research/mariadb-wasm.md` に記録。
- Browser CIは `tests/database-studio.spec.cjs`、`tests/pglite.spec.cjs`、`tests/mariadb.spec.cjs` を実行する。旧RasterRelayのテストは現行製品のCI対象から除外。
- SQLite公式WASM + OPFS、DuckDB-Wasmは未完了。エンジン選択UIにはSQLite/PostgreSQL/MariaDBを表示する。MariaDBはCross-Origin Isolationが有効なブラウザでのみ選択可能。

- WorkerスクリプトにはService WorkerがCOEP: credentiallessを付与する。Worker/エンジン依存資産の読み込み失敗はインフラ障害として扱い、DBレコードを破損扱いにしない。以前誤って付与された既知のWorker起動エラーは解除して元データを再オープンする。

## UI実装方針

- Beer CSSの評価試作は取り消し、本体・テスト・引き継ぎから削除。UIライブラリは採用していない。
- 現状はネイティブHTML、CSSカスタムプロパティ、標準dialog、CSS Gridを優先。React移行や包括的なCSSフレームワーク導入は行わない。
- UIライブラリは標準APIで不足する具体的な責務が見つかった場合のみ、複数候補を比較して導入を判断する。

## 次

1. MariaDB pthread Workerの同一オリジン配信修正後、GitHub ActionsのMariaDB作成・SQL・永続化・バックアップ復元テストを確認する。
2. Android Chromeで幅393px前後とタブレット幅768px前後を実機確認する。ハンバーガー、アプリ名、ドロワーの閉じるボタン、戻る操作、背景タップを確認する。
3. PWAのオフライン起動・更新通知を実機確認する。
4. PostgreSQLのCI結果と実機動作（Chromium / Firefox / Safari、Web Locks、バックアップ復元、削除、容量エラー）を確認。続いてSQLite公式WASM + OPFSとDuckDB-Wasmを評価。

## 開発ルール

- 通常の作業は `main` に直接コミットする。
- ブランチは別プロダクトを `main` から退避するときだけ作る。
- 通常の機能追加でPull Requestを作らない。既存PRがある場合は確認してマージする。
- UIはSimple is best。Androidアプリ風のMaterial Design 3を基準に、AI-Slopな装飾・説明・重複表示を避ける。


---

# 2026-12-29 / Web Debugger

## 現在地

- mainをLumo AI WorkspaceからWeb Debuggerへ置き換えた。
- Lumo旧版は `lumo` ブランチ（退避SHA: `84a9ecc0a6c7ce3c5905e1b390a6fe66f20318c0`）に保存。
- 現行アプリはHTML/CSS/Vanilla JS。npm依存なし。`npm run dev`、`npm test`、`npm run build`。
- URL入力、iframeプレビュー、同一オリジンconsole計測、window error/rejection/resource計測、ログ検索・絞り込み・一時停止・コピーを実装。
- クロスオリジンはページ側に連携スニペットが必要。Same-Origin Policyを回避しない。
- GitHub ActionsはNode 22でテスト・静的ビルド後に `dist/` をPagesへデプロイする。
- docs内の過去資料は削除・改名せず保存する。

## 次の確認

1. GitHub Actionsのtest/build/deploy結果を確認。
2. GitHub Pages公開後、同一オリジンと外部サイトの連携スニペットを実ブラウザで確認。
3. X-Frame-Options / CSPで埋め込み禁止のページは別タブで開く挙動を確認。


---

## 2026-12-29 / Web Debugger 計測安定化

- bridgeから届くログはレベル・型・文字数・source長を検証してから表示する。想定外のレベルや非文字列messageは破棄する。
- bridge開始前のログは最大100件までキューし、上限を超えた件数を警告ログとして通知する。
- 外部サイトとの接続待ちは5秒で「未確認」に切り替える。埋め込み禁止とスニペット未設置を確定判定したものではない。
- consoleログの描画をrequestAnimationFrame単位にまとめ、ログが連続した際の全件再描画回数を抑える。保持上限は1200件。
- 同一オリジンの自動計測はiframeのload後から開始する。初期化中のログは取り逃がす場合があり、全件取得が必要な場合はページ側の連携コードを先行実行する。
- テストにbridge payloadの不正値・サイズ制限、循環参照、URL境界条件を追加。
- 実ブラウザでのPC/Android動作、iframe拒否、外部ブリッジ設置は未確認。公開版を開ける接続ブラウザが使えないため、Actionsの結果と実機検証を区別する。


---

## 2026-12-29 / PagePorthole ブランド・接続修正

- 現行製品名を **PagePorthole** に統一。画面タイトル・ヘッダー・README・package名・製品資料に反映。
- ブラウザ窓と虫眼鏡内のバグ表示を組み合わせたロゴを採用。生成したWebPマークをヘッダーに使用する。
- 外部ページが別originへリダイレクトする場合に備え、初回handshakeはiframe window sourceとsession tokenで確認し、ready応答のHTTP(S) originをそのセッションの送信元として固定する。null originや非HTTP(S) originは拒否する。
- PagePortholeへの名称変更は予備的なWeb検索で同一名の主要なWebデバッグ製品が見つからなかったことに基づく。商標・ドメインの法的/登録可能性調査は未実施。


## 2026-12-29 / PagePorthole Material Design 3 UI

- Web Debuggerの汎用ダークパネル表現を見直し、Material Design 3のdark color roles、surface container階層、outlined text field、filled tonal segmented control、pill button、標準角丸へ統一。
- 既存のVanilla JS/HTML構成と機能は維持。UIライブラリ追加・説明文追加・装飾アニメーション追加は行わない。
- PCではプレビューとConsoleの2ペイン、狭い画面では縦積み。focus-visibleとreduced-motionを追加。


---

## 2026-12-29 / モバイル計測

- PagePortholeの目的を、Android / iOSでも対象ページのConsole・通信・読込エラーを確認できるWeb開発者ツールとして拡張。
- 同一オリジンiframeの計測を共通instrumentationへ移し、console、window error、未処理Promise拒否、resource error、CSP violation、fetch、XHR、Resource Timing、WebSocketの接続状態、SPA履歴変更を取得。
- 外部ページをスマートフォンから計測するbookmarklet方式を追加。対象ページ上で実行するとPagePortholeを別タブで開き、token付きpostMessageでログを転送する。CORSではなく対象ページ自身の実行コンテキストで計測する。
- UIにNetworkフィルターとブックマークレットコピー操作を追加。プレビュー領域は角丸クリップを禁止し、iframe内のページ四隅を欠けさせない。
- 通信payload・ヘッダー・Cookieは収集しない。fetch / XHRのメソッド・URL・ステータス・所要時間、Resource Timingの情報を表示する。
- bookmarkletはポップアップ許可が必要。CSPのjavascript:禁止、COOPによるopener切断、ページ遷移後の再注入は未対応。実機Android/iOS確認は次段階。Network APIのステータス・タイミングはブラウザやCORS/Timing-Allow-Originで一部非公開となる。


## 2026-12-29 / モバイルConsole実行

- Console下部にJavaScript入力欄を追加。同一オリジンiframeでは対象Window内で実行し、bookmarklet / 手動bridge接続時はtoken・送信元・originを検証したpostMessageで対象ページへ実行要求を送る。
- 戻り値と例外をConsoleへ返す。DOM Nodeは外側HTMLの先頭12000文字、関数はソース文字列として表示する。
- 実行コードは10000文字に制限。対象ページ側のCSPでevalが禁止される場合は実行不可。ページ上で動作するコードであるため、利用者が対象ページの権限内で任意JavaScriptを実行する機能である。


## 2026-12-29 / Eruda mobile DevTools統合

- Eruda 3.4.3（MIT）を固定URL https://cdn.jsdelivr.net/npm/eruda@3.4.3 から必要時に読み込む。npm依存やPagePorthole本体のバンドルには含めない。
- bookmarkletと手動bridgeではErudaを初期化して対象ページ上に開く。同一オリジンiframeではフローティング起動ボタンを表示する。
- Console / Elements / Network / Resources / Sources / Info / Snippetsを利用できる。ErudaのResourcesはページのStorageやCookieなどを表示する。
- Erudaスクリプト読み込み失敗や初期化エラーはPagePortholeログに警告として出す。CSPによる拒否を回避しない。独自instrumentationは利用できる限り継続する。
- CDNの初回取得は約100KB gzip。PagePortholeは通信内容をサーバーへ送らず、Erudaも対象ページ内で動作する。

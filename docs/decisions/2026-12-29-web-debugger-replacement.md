# 2026-12-29: Web Debugger への製品転換

## 決定

Lumo AI Workspaceをmainの現行製品として継続せず、URLプレビューとブラウザコンソール確認に特化したWeb Debuggerへ置き換える。旧Lumoのソースは `lumo` ブランチに退避し、mainからは取り除く。旧版のコード・依存・テストをmainに残す必要はない。

## 要件

- URLを入力してiframeに表示する。
- console.log / info / warn / error / debug、window error、未処理Promise拒否、リソースエラーを表示する。
- ログ検索、レベル別絞り込み、クリア、一時停止、コピーを備える。
- PC・スマートフォンで使える。
- 不要なフレームワークやAI機能を持ち込まず、標準Web APIを中心にする。

## セキュリティと制約

- 同一オリジンのiframeは親ページから計測する。
- クロスオリジンiframeの内部へ親ページからアクセスすることはSame-Origin Policyで禁止される。CORS設定だけではiframe DOM/consoleアクセスは許可されない。
- 外部サイトは、対象ページ自身にユーザーが追加した連携スニペットと、token付きpostMessageで通信する。
- 受信側は選択中iframeの `event.source`、URLのorigin、セッションtokenを照合する。
- iframeの埋め込み禁止（X-Frame-Options / CSP frame-ancestors）は回避しない。
- URLはHTTP/HTTPSのみ許可し、`javascript:` 等を拒否する。

## 技術

- Vanilla JavaScript、HTML、CSS、Node.js標準機能のみ。
- npm依存なし。静的ファイルを `scripts/build.mjs` で `dist/` へコピーする。
- Node test runnerでURL検証、ログシリアライズ、postMessage検証をテストする。
- GitHub Actionsでtest/build後にGitHub Pagesへデプロイする。

## 旧資料

この決定は過去の製品資料を削除・改名・統合するものではない。旧製品の研究・設計・実験記録はdocs内にそのまま保存する。


## 2026-12-29 / 実装監査の追記

- 同一オリジンのconsole差し替えはiframeのload後に実行する。親ページからの実装だけでは、対象ページの同期的な初期化コードより前に介入することを保証できない。起動直後のログを必要とする場合は、対象ページ側の連携スニペットを他のスクリプトより先に配置する。
- 連携コードは接続前のログを最大100件保持する。超過した件数は接続後にwarningとして通知する。
- 親側は受信payloadのlevel、message型、source長、message長を検証し、想定外のデータを表示しない。
- 接続が5秒以内に確認できない場合は「未確認」と表示する。埋め込み拒否・通信失敗・スニペット未設置を区別できる確定的な判定ではない。
- ログ描画はrequestAnimationFrame単位にまとめ、ログ発生ごとの全件DOM再構築を避ける。


## PagePorthole ブランド・連携originの固定（2026-12-29）

- 現行名は **PagePorthole**。Page（対象ページ）とPorthole（覗き窓）を組み合わせ、ブラウザ窓＋虫眼鏡＋不具合マークのロゴを採用。
- 外部ページではURL入力時のoriginと、リダイレクト完了後に実際に応答するoriginが異なる場合がある。初回接続メッセージはiframeに送信し、受信側は `event.source` とセッショントークンを確認してからready応答のHTTP(S) originを固定する。以後のログは固定originとtokenが両方一致した場合のみ受け付ける。
- 初回ハンドシェイクで `targetOrigin: "*"` を使うのは、リダイレクト後の最終originが親側から読めないため。メッセージ送信先のbrowsing context、token、ready後のorigin固定でセッションを束縛する。opaque origin（`null`）や非HTTP(S) originは拒否する。
- PagePortholeの名称は予備的なWeb検索で同名の主要製品が見つからなかったことを根拠に選定した。商標・ドメインの正式なクリアランスを行ったものではない。


## UIトーンの調整（2026-12-29）

最初のWeb Debugger UIは、暗色の汎用ダッシュボードに寄っており、Material Design 3らしいコンポーネントの一貫性が不足していた。色役割とsurface階層、アウトライン入力欄、セグメント切替、pill形状のアクション、標準フォーカス表現を採用する。ReactやMUIパッケージは追加せず、既存の軽量なネイティブ実装を維持する。

## 2026-12-29 / モバイル向けbookmarklet計測

### 決定

スマートフォンで対象ページを直接開き、ブックマークレットからPagePortholeを別タブで起動して計測する。bookmarkletは対象ページ内でconsole/fetch/XHR/resource/error等のフックを設置し、ランダムtokenを用いたpostMessageで計測結果をPagePortholeへ送る。iframeのCORS回避を試みるのではなく、対象ページ自身のコンテキストで観測する。

### 理由

モバイルブラウザではPCのリモート開発者ツールへ接続できない環境が多い。ユーザー操作でブックマークレットを実行する方式は、ブラウザ拡張・外部プロキシ・サーバーへのページ送信なしに、通常のページコンテキストからconsole・fetch・XHRを観測できる。

### 境界

- ページの通信本文、Cookie、認証ヘッダーは取得しない。
- 対象ページは計測対象であり、ログ内容は信頼しない。PagePorthole側は送信元Window・origin・tokenを検証する。
- JavaScript URLを禁止するCSP、COOPによるopener分離、ポップアップ禁止、ページの完全遷移によるbookmarklet状態消失は制約。
- Resource Timingの詳細はTiming-Allow-Origin等により制限される。利用可能な範囲のみ表示する。
- iframeプレビューの角丸クリップは禁止し、ページの四隅を表示する。

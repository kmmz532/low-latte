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

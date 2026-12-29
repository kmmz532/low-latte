# 2026-12-29: モバイル向けページ計測

## 目的

Android / iOSのブラウザで、PC向け開発者ツールを使わずに対象ページのConsoleと通信状況を確認する。

## 採用方式

対象ページをトップレベルで開き、bookmarkletを実行する。bookmarkletは対象ページの実行コンテキスト内で必要なAPIをラップし、PagePortholeを別タブで開いてtoken付きpostMessageで情報を転送する。

iframeのSame-Origin Policyを回避してDOMを読み取るのではなく、ページ自身へユーザー操作でinstrumentationを設置するため、クロスオリジンのCORS制限とは独立してconsole/fetch/XHRの観測が可能。

## 計測範囲

- console.log / info / warn / error / debug / trace
- window error、unhandledrejection、リソース読込失敗、CSP違反
- fetch / XMLHttpRequestのメソッド、URL、HTTPステータス、所要時間
- Resource Timingのリソース種別、URL、利用可能なステータス・サイズ・時間
- WebSocketの接続・open・error・closeイベント
- History API / hash navigation

通信本文、Cookie、認証ヘッダーは取得しない。

## 制約と代替

CSPがjavascript: URLを禁止する場合、COOPがopenerを分離する場合、ポップアップが拒否される場合にはbookmarklet接続できない。完全なページ遷移では実行状態が失われるため、次のページで再実行が必要。Resource Timingのクロスオリジン詳細はTiming-Allow-Originなどブラウザ規則の範囲内でしか取得できない。

完全なNetwork / Elements / Storage / Performanceパネルの代替ではなく、スマートフォン上で特に不足するConsole・通信診断を補う初期実装とする。


## Consoleコマンド実行（追記）

Console入力を追加し、同一オリジンではiframeのWindow内で直接実行、bookmarklet / 手動bridgeではtoken付きpostMessageで対象ページに実行要求を送信する。結果と例外を通常ログとして返す。CSPがevalを禁止する場合は実行できない。ユーザーが対象ページに対して明示的に実行する機能であり、通信payloadや認証情報を自動取得しない。


## Eruda導入（2026-12-29）

Console・Elements・Network・Resources・SourcesなどのモバイルDevTools部分は、同用途の既存OSS Erudaを採用する。vConsoleはConsole / Network / Elements / Storageを提供するが、ErudaはSources・Info・Snippets等も揃い、公式の更新履歴で3.4.3（2025-06-15）を確認できたため選定。Eruda 3.4.3はMIT。公式ドキュメントも他サイトへのブックマークレット導入を案内している。

Erudaは固定したjsDelivr URLから動的ロードし、Shadow DOMとautoScaleを有効にする。bookmarklet / manual bridgeはパネルを表示、同一オリジンiframeは起動ボタンだけ表示。CSPでCDN scriptが拒否された場合は警告を出し、ブラウザのCSPを無理に回避しない。初回ロードは公式文書記載で約100KB gzip。

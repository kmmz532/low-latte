# PagePorthole

Webページを開いて、Consoleログ・警告・エラーを調べる軽量なブラウザデバッガーです。

## 開発

    npm install
    npm run dev

http://127.0.0.1:4173 で起動します。

## 機能

- URLを指定してiframeプレビュー
- 同一オリジンページのconsole.log / info / warn / error / debug、window error、未処理Promise拒否、リソースエラーを取得
- 外部サイトは、ページ側へ連携スニペットを追加してログを受信
- レベル別フィルター、検索、一時停止、クリア、コピー
- PC・スマートフォン対応

## ブラウザの制約

外部オリジンのiframeはSame-Origin Policyにより、親ページからDOMやconsoleへアクセスできません。CORS設定だけではiframe DOM/consoleアクセスは許可されません。外部サイトのログを取得するには、対象サイトのコードへ画面内の連携スニペットを追加してください。初期化時のログも必要な場合は、連携スニペットを対象ページの他のスクリプトより先に実行してください。スニペットは接続前のログを最大100件まで一時保持し、上限超過は警告ログに記録します。

同一オリジンの自動計測はiframeのload後に開始します。そのため、ページ読み込み中・初期化中のログは取得できない場合があります。ブラウザの実行順序上、親ページからload前のconsole差し替えを保証できないためです。

X-Frame-OptionsまたはCSPのframe-ancestorsで埋め込み禁止のページはiframe表示できません。接続が5秒以内に確認できない場合は、連携コード未設置または埋め込み制限の可能性を表示します。判定は確定ではありません。別タブでページを開く操作も利用できます。

## 検証

    npm test
    npm run build


## スマートフォンから計測

Android / iOSのブラウザに開発者ツールがない場合は、次の手順で接続します。

1. PagePortholeの「スマホで計測」からブックマークレットをコピーする。
2. ブラウザでブックマークを新規作成し、URL欄をコピーしたコードに置き換えて保存する。名前は「PagePorthole」などにする。
3. 計測したいページを開き、保存したブックマークを実行する。**Android Chrome**ではアドレスバーにブックマーク名を入力し、検索候補ではなく星アイコンのブックマーク候補を選ぶ。通常のブックマーク一覧からは実行できない。**iPhone/iPad Safari**ではブックマーク一覧から選ぶ。

PagePortholeが別タブで開き、対象ページにはErudaの開発パネルも追加されます。ErudaではConsole / Elements / Network / Resources（Storage・Cookie・スクリプト・画像）/ Sources / Info / Snippetsを利用できます。固定版3.4.3をjsDelivrから読み込みます（約100KB gzip）。

PagePortholeのログはタブ間メッセージで渡し、サーバーへ送信しません。通信本文・ヘッダーをPagePorthole側では収集しません。ErudaのResourcesパネルは対象ページ内のStorageやCookieを表示するため、画面を共有する際は内容に注意してください。

ErudaのCDN読み込みがCSPまたはネットワーク制限で拒否されても、ブックマークレット自体が許可されていればPagePorthole独自の計測は利用できます。CSPがJavaScript URL自体を禁止する場合やCOOPでopenerが切断される場合はbookmarklet方式そのものが利用できません。ポップアップ許可も必要です。


### コピーできない場合

「コピー」を押してもクリップボードへ書き込めないブラウザでは、「コピーできない場合」を開き、「全選択」を押してテキスト欄を長押しし、コピーする。PagePorthole側もClipboard APIに加えて旧式のコピー処理を試す。

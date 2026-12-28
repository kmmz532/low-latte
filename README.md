# Web Debugger

URLを開き、ページのコンソールログ・警告・エラーを確認するブラウザ向けデバッグツールです。

## 開発

    npm install
    npm run dev

http://127.0.0.1:4173 で起動します。

## 機能

- URLを指定してiframeプレビュー
- 同一オリジンページのconsole.log / info / warn / error / debug、window error、未処理Promise拒否を取得
- 外部サイトは、ページ側へ連携スニペットを追加してログを受信
- レベル別フィルター、検索、一時停止、クリア、コピー
- PC・スマートフォン対応

## ブラウザの制約

外部オリジンのiframeはSame-Origin Policyにより、親ページからDOMやconsoleへアクセスできません。CORS設定だけではiframe DOM/consoleアクセスは許可されません。外部サイトのログを取得するには、対象サイトのコードへ画面内の連携スニペットを追加してください。X-Frame-OptionsまたはCSPで埋め込み禁止のページはiframe表示できません。

## 検証

    npm test
    npm run build

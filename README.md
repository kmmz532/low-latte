# low-latte

ライブラリを最大限に活用し、自作コードを最小限にするプロダクト開発実験。

## 現在: Markdown Studio

ブラウザ完結型Markdownエディタ。GFMプレビュー、編集ツールバー、自動保存、ファイル読込・コピー・Markdown/HTML出力、ダークモード、絵文字、Mermaid、KaTeXに対応する。スマートフォンは編集・プレビュー切替、PCは2カラム表示。数式は `$...# low-latte

ライブラリを最大限に活用し、自作コードを最小限にするプロダクト開発実験。

## 現在: Markdown Studio

ブラウザ完結型Markdownエディタ。GFMプレビュー、編集ツールバー、自動保存、ファイル読込・コピー・Markdown/HTML出力、ダークモード、絵文字、Mermaid、KaTeXに対応する。、`$...$`、`math`・`latex` コードフェンスを利用できる。

操作メニューの「オフライン利用を準備」でPWAの基本機能をオフライン利用できる。初回準備には通信が必要で、外部画像・Mermaid・絵文字の未取得データはオフライン保証対象外。ホーム画面への追加は対応ブラウザのメニューから行う。

本文をサーバーへ送信する処理は設けていない。外部CDN・本文内の画像等への通信は発生する。自動保存はブラウザ内に保持する。制約は [製品仕様](docs/product.md) を参照。

## 開発

ビルド不要。ルートで静的HTTPサーバーを起動する。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザで http://127.0.0.1:8765/ を開く。別の端末でテストを実行する。

```sh
npm install --no-save --package-lock=false @playwright/test@1.58.2 morphdom@2.7.4
npx playwright install chromium
npx playwright test tests --workers=1 --trace retain-on-failure
node --input-type=module --check < app.js
```

Linuxの追加依存・CI条件は [ワークフロー](.github/workflows/smoke.yml) を参照。生成物はコミットしない。通常の公開元はmain。morphdomは比較実験用であり、製品の実行時依存ではない。

## 資料

[文書索引](docs/README.md) · [製品仕様](docs/product.md) · [開発原則](docs/principles.md) · [現在の進捗](docs/HANDOFF.md) · [AI向け指示](AGENTS.md)

Data Studioは `data-studio`、復帰元の旧Markdown Studioは `markdown-studio` ブランチに保存している。

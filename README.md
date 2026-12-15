# low-latte

ライブラリを活用し、自作コードを最小限にするプロダクト開発実験。

## Markdown Studio

ブラウザで動作するMarkdownエディタ。

- GFMプレビュー、編集ツールバー、自動保存、ファイル読込・コピー・Markdown/HTML出力
- 数式（KaTeX）、Mermaid、コードハイライト、絵文字
- PCの2カラム表示、スマートフォンの編集・プレビュー切替、ダークモード
- PWA・オフライン編集（操作メニューから初回準備が必要）

数式は `$...$`、`$$...$$`、`math`・`latex` コードフェンスに対応する。詳細な仕様、通信・オフライン利用の制約は [製品仕様](docs/product.md) を参照。

## 開発

ビルド不要。ルートで静的HTTPサーバーを起動する。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

http://127.0.0.1:8765/ を開く。テストは別の端末で実行する。

```sh
npm install --no-save --package-lock=false @playwright/test@1.58.2 morphdom@2.7.4
npx playwright install chromium
npx playwright test tests --workers=1 --trace retain-on-failure
```

CIの詳細は [ワークフロー](.github/workflows/smoke.yml) を参照。morphdomは比較実験用で、製品の実行時依存ではない。

## 資料

[開発資料](docs/README.md) · [AI向け指示](AGENTS.md)

過去の製品は保存用ブランチに保持する。

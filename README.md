# low-latte

ライブラリを最大限に活用し、自作コードを最小限にするプロダクト開発実験。

## 現在: Data Studio

CSV・TSVをブラウザで可視化する。棒・折れ線・散布図・ヒストグラム、集計、表の検索・並べ替え・ページング、画像出力に対応する。入力データは送信・永続化しない。利用条件と制約は [製品仕様](docs/product.md) を参照。

## 開発

ビルド不要。ルートで静的HTTPサーバーを起動する。外部CDNへの接続が必要。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザで http://127.0.0.1:8765/ を開く。別の端末でテストを実行する。

```sh
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium
npx playwright test tests/smoke.spec.cjs --workers=1 --trace retain-on-failure
node --check app.js
```

Linuxの追加依存・CI条件は [ワークフロー](.github/workflows/smoke.yml) を参照。生成物はコミットしない。通常の公開元は main。

## 資料

[文書索引](docs/README.md) · [製品仕様](docs/product.md) · [開発原則](docs/principles.md) · [現在の進捗](docs/HANDOFF.md) · [AI向け指示](AGENTS.md)

旧プロダクトは `markdown-studio` ブランチに保存している。旧版の自動保存データには触れない。

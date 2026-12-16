# low-latte

ライブラリ・標準APIを活用し、自作コードを最小限にするプロダクト開発実験。

## RasterRelay

画像をブラウザ内で一括リサイズ・圧縮・形式変換する無料ツール。JPEG / PNG / WebP / TIFF / GIF / BMP / ICO / AVIF / APNG出力（GIF・APNGは単一フレーム）、BMP・GIF・ICO・AVIF・APNG等のブラウザ依存入力とTIFF入力、容量上限、プリセット、固定寸法・回転・反転・連番命名、個別プレビュー・クリップボード追加・個別/ZIP保存に対応する。アカウント・広告・課金なし。

ビルド不要。ルートで静的HTTPサーバーを起動する。

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

http://127.0.0.1:8765/ を開く。テストは別の端末で実行する。

```sh
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium
npx playwright test tests --workers=1 --trace retain-on-failure
```

追加形式とZIPの処理には固定版ライブラリのCDN取得が必要。追加形式の出力とTIFF入力は800万画素まで。ICOは最大256px。旧Markdown Studioのオフライン版を開いている場合は全タブを閉じ、オンラインで開き直す。旧保存データは消去しない。

## アニメーションGIF

[GIF作成](https://kmmz.jp/low-latte/gif-maker/) と [GIF分解](https://kmmz.jp/low-latte/gif-splitter/) を提供する。GIF分解は9形式、フレーム範囲・寸法・命名を指定できる。トップの加工設定は倍率・元寸法・上下反転・背景色・連番開始番号・設定保存に対応。

## 変換専用ページ

[PNG → ICO](https://kmmz.jp/low-latte/convert/png-to-ico/) などの共有可能な変換URLを提供する。[変換ツール一覧](https://kmmz.jp/low-latte/convert/) から9形式の異なる入出力72組を選べる。形式定義から全組を生成し、パンくずとサイトマップも同期する。`node scripts/generate-converters.cjs` は現行ブランチ公開用の生成、`node scripts/generate-converters.cjs --output _site` はクリーンな公開成果物の生成。`--check` は生成物との整合性を確認する。Actions移行手順は [公開手順](docs/deployment.md)。

[開発資料](docs/README.md) · [仕様](docs/product.md) · [AI向け指示](AGENTS.md)

## PWA・検索・共有

manifest、favicon、OGP、canonical、パンくず構造化データを共通生成する。オンラインで初回起動後、基本加工と訪問済みページはオフライン利用可能。追加コーデック・ZIPは利用時取得で完全オフラインは保証しない。ユーザー画像はキャッシュに保存しない。

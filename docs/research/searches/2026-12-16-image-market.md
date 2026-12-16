# 画像一括加工の市場探索（2026-12-16）

目的: 収益化可能性のあるWebアプリの題材を選ぶ。今回は収益化を実施しない。

一般Web検索: image compression resize target KB bulk resize pricing; TinyPNG Web pricing; Shopify product media requirements; 画像 一括 リサイズ 圧縮 有料 ツール 料金 日本; PDF merge split pricing; free online invoice generator pricing。検索件数・検索量・販売数・売上は未取得。競合の公式料金・販売ページ・公式用途制約を優先した探索であり、統計調査ではない。

| 根拠 | 確認内容 |
| --- | --- |
| https://tinypng.com/pricing/web | Freeは20枚/回・5 MB/枚、Proは年払い換算月3.25 USD、Ultraは12.42 USD。大量処理に有料プラン。 |
| https://booth.pm/ja/items/8941411 | 画像の一括加工を980円の買い切りで販売。実売数は不明。 |
| https://pixbird.jp/pricing/ | 一括処理を有料・買い切りプランで提供。 |
| https://help.shopify.com/en/manual/products/product-media/product-media-types | 商品画像の容量・寸法に上限があり、掲載前加工の用途が存在。 |
| https://nayuta-inc.jp/tools/image-batch | 無料の一括加工競合も存在。 |

PDF編集・請求書作成にも有料競合があるが、画像加工は反復利用、端末内処理、容量上限、比較的低い運用費の組合せで選択。市場占有率や売上を保証しない。対象はEC・ブログ・クリエイター・容量制限付き提出。差別化仮説は指定容量と一括作業。実売、利用者への聞き取り、SEO検索量は未確認。

## 技術判断

ブラウザ標準Canvas/createImageBitmap/toBlobでデコード・再エンコードを委譲。https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob と https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap を参照先とする。browser-image-compression 2.0.2は容量目標を満たさない報告（https://github.com/Donaldcwl/browser-image-compression/issues/176 等）と古いリリースを考慮し、採用保留。形式・上限・出力サイズ検査・縮小許可を明示制御する。フレームワークは状態が小規模なため未導入。性能優位は未計測。

ZIP: fflate 0.8.2 / MIT / https://github.com/101arrowz/fflate / npm版のpackage.jsonとブラウザESMパス https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js を確認先とした。画像は圧縮済みなのでzipSync level 0。ZIP展開機能なし。脆弱性の網羅監査・実環境動作は未確認。ライブラリを必要時取得し、失敗時は通知する。

評価: 機能・スマホ幅・不正入力・目標容量・ZIP保存をブラウザテスト。実機・性能・ユーザー評価は別途必要。

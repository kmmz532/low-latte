# アルゴリズム

## R07: Efficient and Flexible Incremental Parsing (1998)

Wagner, Graham. [書誌・抄録](https://doi.org/10.1145/293677.293678) を確認。編集に伴う構文解析で既存の構文木を再利用する手法を扱う。

適用仮説: 全文解析・全DOM再生成に対し、増分解析や差分更新が長文編集の応答性を改善する可能性がある。Markdownには前後の行や参照定義に依存する構文があり、単純な変更行だけの再解析では正しさを保証できない。

候補: 現行Marked + Lodash debounce、Lezer等の増分パーサ、既存DOM差分ライブラリ。まず計測し、実際に必要な場合のみ構成を変更する。現時点でライブラリ移行は決定していない。

実験: [E03](../experiments/README.md#e03-プレビュー性能)。

## 2026-12-16: 候補の比較

[Lezer Markdownの公式資料](https://github.com/lezer-parser/markdown) は参照リンクの妥当性検証に制約があると説明している。直接の置換は保留し、[morphdom](https://github.com/patrick-steele-idem/morphdom) によるDOM差分更新を現行変換器と組み合わせて比較する。増分解析とDOM更新は異なる処理である。詳細は [E03](../experiments/E03-preview.md)。

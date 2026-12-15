# UI・UX / HCI

## R03: Heuristic Evaluation of User Interfaces (1990)

Nielsen, Molich. [書誌・概要](https://doi.org/10.1145/97243.97281)。評価者がUIを点検する方法。評価項目の整備に利用するが、実ユーザーによる検証の代替とはしない。

## R04: Target Size Study for One-Handed Thumb Use (2006)

Parhi, Karlson, Bederson. [公開抄録](https://www.microsoft.com/en-us/research/publication/target-size-study-for-one-handed-thumb-use-on-small-touchscreen-devices/) を確認。片手親指操作の実験で、単発操作と連続操作についてそれぞれ9.2 mm、9.6 mm程度の操作対象を提案している。

適用仮説: タップ対象の大きさと配置を変えることで誤操作が減る。物理寸法をCSS pxに直接同一視しない。現代のスマートフォン、ブラウザの拡大設定、操作内容の違いを考慮する。

既存ツール: Bootstrapのレイアウト・ボタン・タブ、Tippy.jsのヘルプ。WCAG等の標準仕様は論文とは別の根拠として参照する。

実験: [E01](../experiments/README.md#e01-スマホ操作性)。現時点で効果未測定。

## 標準仕様による補足（2026-12-16）

[WCAG 2.2](https://www.w3.org/TR/WCAG22/) の2.5.8と2.5.5を確認。44×44 CSS pxを本プロジェクトのスマホ操作領域の設計目標とする。適合性全体や利用者の操作精度は別途評価する。

## Data Studioへの適用 (R11・R12)

Shneiderman (1996) の情報探索指針とSecklerら (2014) のフォーム研究の公開抄録を確認した。グラフを先に表示し、短い設定と詳細データを後に配置する仮説を採用する。詳しくは [E06](../experiments/E06-data-studio-ui.md)。

## R13: The Minimal Manual (1987)

[IBM公開抄録](https://research.ibm.com/publications/the-minimal-manual)を確認。2つの実験で簡潔な操作学習資料と従来資料を比較し、学習の効率改善を報告している。補足説明を必要時に提示する方針の参考とするが、ヘルプチップの優位性を直接示すものではない。ユーザー指定の設計方針と研究知見を区別する。詳細は [E07](../experiments/E07-context-help.md)。

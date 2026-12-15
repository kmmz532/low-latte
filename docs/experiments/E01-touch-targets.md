# E01: スマホ操作領域の改善

日付: 2026-12-16  
状態: 自動評価通過・実ユーザー評価未実施  
比較元: 72af064832cdf1bee04f015cd2ce05d8c152b249

## 根拠

- Parhi, Karlson, Bederson (2006), [Target Size Study](https://www.microsoft.com/en-us/research/publication/target-size-study-for-one-handed-thumb-use-on-small-touchscreen-devices/)。公開抄録を確認。片手親指操作で単発9.2 mm、連続9.6 mm程度を提案。物理寸法をCSS pxと同一視しない。
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/), 2.5.8 (AA) は例外付きで24×24 CSS px、2.5.5 (AAA) は例外付きで44×44 CSS px。論文ではなく標準仕様。
- EasyMDEの既存ツールバーを維持。幅の固定された7列・高さ40pxから、CSS Gridのauto-fit/minmaxによる44px以上の可変列へ変更。小さい画面では行数増加を許容する。
- EasyMDEのボタンをキーボードのTabで移動可能にする。既存ネイティブbuttonの機能を利用し、独自キーボード操作を実装しない。

## 評価

Playwrightで320/360/393/430/575/768 CSS pxのビューポートについてボタンの実寸、横はみ出し、キーボードフォーカス、既存操作を検証する。44pxを満たすことを幾何学的な受入条件とする。誤タップ率、操作時間、片手操作時の主観評価は実ユーザーの比較実験が必要であり、未評価。

比較元のコードでは高さ40pxが指定されているが、変更前後の実測値はまだ取得していない。小画面で編集領域が狭くなるトレードオフを記録する。

## 自動評価結果（2026-12-16）

[Actions run 49670679325](https://github.com/kmmz532/low-latte/actions/runs/49670679325)、コミット `8f26824229427f6186fcbaaefe8243573561ca45`。PC・Pixel 7のスモークテストが成功。320/360/393/430/575/768 CSS pxでの操作対象寸法・ツールバーの横はみ出し、Tabによる移動、編集・プレビュー・ヘルプの検証が通過した。誤タップ率、操作時間、変更前との実測比較は未評価。

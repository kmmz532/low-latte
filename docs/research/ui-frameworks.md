# UIフレームワーク候補

2026-12-16: 公式資料に基づく候補整理。以下は採用決定や性能の比較実測ではない。

| 系統 | 候補 | 適用案 | 注意点 |
| --- | --- | --- | --- |
| 汎用CSS/JS | [Bootstrap](https://getbootstrap.com/docs/5.3/) | ビルド不要の汎用UI、ドロップダウン・モーダル等 | クラス記述量、標準外の調整 |
| Material Design | [Beer CSS](https://www.beercss.com/) | HTML中心・Material DesignのUIを試す | 必要コンポーネントとアクセシビリティを確認 |
| Material Design | [MUI](https://mui.com/material-ui/) | Reactを使う複雑なUI | React等の依存、配布方法、ビルド要否を検討 |
| クラスレスCSS | [Pico CSS classless](https://picocss.com/docs/classless) | セマンティックHTML中心の小規模ツール | 2026-10-04に公式リポジトリがアーカイブ。複雑な対話機能も別途必要な場合がある |

Material Designはデザインシステム、クラスレスはスタイル付与方式であり、相互排他的な概念ではない。新規プロダクトに必要な機能と自作コード量を比較し、UIフレームワークを選ぶ。現Data StudioはBootstrapを維持する。新候補のバージョン・ライセンス・維持状況・配布方式は採用時に確認する。

## 追加調査（2026-12-16）

[Pico CSSの公式告知](https://github.com/picocss/pico/discussions/754) を確認。新規採用では保守終了を考慮する。[Shoelace](https://github.com/shoelace-style/shoelace) は後継Web Awesomeへの移行を案内している。今後の候補は [UI・CSS台帳](../knowledge/libraries/ui.md) を参照。台帳ではSimple.css、Water.css、MVP.css、Web Awesome等も比較対象とする。

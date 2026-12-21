# UI・CSS・アイコン

初回整理: 2026-12-16。比較の出発点であり、全候補の保守状況・ライセンス・性能を検証したものではない。候補行のURLは確認先。公式確認は今回公式ページ・リポジトリの該当情報を確認したもの、現行・過去採用はプロジェクトでの利用履歴、実測済みは限定条件での比較を示す。全項目について採用前の再確認が必要。

| 候補・公式資料 | 委譲できる処理・適用条件 | 制約・比較点 | 状態 |
| --- | --- | --- | --- |
| [Bootstrap](https://getbootstrap.com/) | グリッド・モーダル・メニューをまとめて利用 | クラス記述量と独自テーマ | 過去採用 |
| [Beer CSS](https://www.beercss.com/) | Material Design 3のHTML中心UI。scoped CSSで既存スタイルと共存可能 | 5.0.3を隔離ページで試作。対話部品・アクセシビリティ・既存CSSとの衝突・オフライン配布を検証してから採否判断 | 試作中 |
| [MUI](https://mui.com/material-ui/) | ReactのMaterial Designコンポーネント | React依存、上位製品の料金・ライセンス | 候補 |
| [Material Web](https://github.com/material-components/material-web) | Material Design 3のWeb Components | 公式にmaintenance mode。新規採用は保留 | 保守上の注意 |
| [Web Awesome](https://github.com/shoelace-style/webawesome) | フレームワーク非依存のWeb Components | Free/Proの機能差、配布方法 | 公式確認 |
| [Shoelace](https://github.com/shoelace-style/shoelace) | 旧世代Web Components | 後継Web Awesomeへ移行。新規優先候補にしない | 公式確認・旧系統 |
| [Pico CSS](https://github.com/picocss/pico) | セマンティックHTML・クラスレス版 | 2026-10-04にアーカイブ。新規採用は保守リスクを評価 | 公式確認・アーカイブ |
| [Simple.css](https://simplecss.org/) | 文書中心のクラスレスCSS | 複雑な操作部品は別途必要 | 候補 |
| [Water.css](https://watercss.kognise.dev/) | 既存HTMLの簡易スタイル | 保守状況、複雑な配置 | 候補 |
| [MVP.css](https://andybrewer.github.io/mvp/) | 最小限のマークアップで紹介ページ | アプリ固有部品の不足 | 候補 |
| [Bulma](https://bulma.io/) | CSS中心のレイアウト・コンポーネント | 対話動作は別途必要 | 候補 |
| [Tailwind CSS](https://tailwindcss.com/) | ユーティリティによる細かなデザイン | クラス量、配布用ビルド、部品は別途 | 候補 |
| [daisyUI](https://daisyui.com/) | Tailwindのコンポーネント・テーマ | Tailwindとの互換性と対話動作 | 候補 |
| [Radix Primitives](https://www.radix-ui.com/primitives) | Reactのヘッドレス操作部品 | スタイルは別途必要 | 候補 |
| [Headless UI](https://headlessui.com/) | React/Vueの操作部品 | スタイル・依存環境 | 候補 |
| [shadcn/ui](https://ui.shadcn.com/) | 編集可能なコンポーネントコード | コピー後の保守責任、自作コードとの区別 | 候補 |
| [Floating UI](https://floating-ui.com/) | ツールチップ・ポップオーバーの位置計算 | 開閉・フォーカス管理のAPI範囲 | 候補 |
| [Tippy.js](https://atomiks.github.io/tippyjs/) | ツールチップ | 旧版でCDN障害、保守状況を確認 | 過去採用 |
| [Font Awesome](https://fontawesome.com/) | アイコン | 版・Free/Pro・フォントライセンス | 過去採用 |
| [Lucide](https://lucide.dev/) | 一貫したSVGアイコン | 必要アイコン、描画方式 | 候補 |
| [Iconify](https://iconify.design/) | 多様なアイコンセット | セットごとのライセンス、外部取得 | 候補 |


## Database Studio UI評価（2026-12-21）

- Beer CSS 5.0.3はMIT、CDN配布とscoped CSSを公式READMEで確認。CSSの適用範囲を評価ページ内の `.beer` に限定できるため、既存画面と並べて比較する試作を `experiments/ui-library-evaluation.html` に用意した。
- Beer CSSは候補であり、本体採用は未決定。キーボード・フォーカス、dialog、select、list、mobile density、dark theme、オフライン時の配布、実際のCSS削減量を確認してから決める。
- Material Webは公式にmaintenance modeのため、新規採用候補から外す。
- Split.js 1.6.5は幅調整の小さな機能を提供するが、現在の要件であるキーボード操作・折りたたみ・ARIA・設定保存をまとめて提供しない。公開情報の最終公開時期も古く、現状は採用しない。既存のCSS Gridとネイティブseparatorを維持し、責務を小さく保つ。

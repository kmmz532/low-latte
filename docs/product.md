# 現行製品の仕様・設計

対象: Markdown Studio。2026-12-16に保存版から復帰。現行コードに基づく要件・受入条件であり、復帰後の検証済み結果とは区別する。

## 要件と受入条件

| 要件 | 受入条件 |
| --- | --- |
| 編集 | EasyMDEでMarkdownを入力・編集でき、書式・見出し・リスト・表・リンク・画像・コード・取り消し/やり直し・全画面を操作できる。 |
| プレビュー | GFM、コードハイライト、KaTeX数式、Mermaidを表示。入力変更が自動反映され、古い描画要求が新しい本文を上書きしない。 |
| 保存 | 既存の自動保存を復元する。ファイル読込は2 MiB以下。既存本文の置換前に確認し、非同期読込中の編集を保護する。 |
| 出力 | Markdownファイル保存・クリップボードコピー・HTML出力ができる。HTML出力は共通レンダラーを利用する。 |
| 操作性 | PCは左右2カラムと双方向スクロール同期、スマートフォンは編集/プレビュー切替。幅320〜768 CSS pxでツールバーの横はみ出しを避け、操作領域44 CSS pxを目標とする。配色切替・キーボード操作・補足ヘルプを維持する。 |
| 絵文字 | 検索付きピッカーとショートコード変換。非同期検索中に編集位置が変わった場合は置換しない。 |
| 起動・失敗 | 必須依存またはアプリモジュールの読込失敗時に理由を表示する。既存の本文を消さない。 |
| データ保護 | Markdown由来HTMLをサニタイズし、KaTeXのtrustを無効にし、Mermaidをstrict設定で使用する。本文を送信・外部保存する処理を追加しない。 |

自動テスト・性能測定は [tests](../tests/) と [実験記録](experiments/markdown-studio.md) を参照。復帰後の状態は [HANDOFF](HANDOFF.md)。

## 内部設計

| 責務 | 実装 |
| --- | --- |
| UI・配布依存 | [index.html](../index.html)、Bootstrap、Font Awesome、Tippy.js/Popper |
| エディタ・自動保存・接続 | [app.js](../app.js)、EasyMDE/CodeMirror、Lodash debounce |
| 変換・サニタイズ・出力共通処理 | [render.js](../assets/render.js)、Marked、DOMPurify、Highlight.js、KaTeX、Mermaid |
| ファイル操作 | [files.js](../assets/files.js)、FileSaver.js、ブラウザ標準API |
| 絵文字 | [emoji.js](../assets/emoji.js)、emoji-picker-element |
| 通知・配色・ヘルプ | [ui.js](../assets/ui.js) |
| スクロール・レイアウト | [scroll.js](../assets/scroll.js)、[style.css](../assets/style.css)、GitHub Markdown CSS |

依存の固定版・配布URLは実装を正本とする。Mermaidと絵文字ピッカーは必要時読込。プレビューは200msのdebounceとリビジョンで更新を管理し、現行はDOM全体を置換する。morphdomはE03の比較候補で、本番未採用。自動保存の識別子 `low-latte-markdown-studio` と配色キー `low-latte-theme` を復帰時に変更しない。

## 制約・再評価対象

- 外部CDN、本文内の外部画像、絵文字データ等の通信が発生する。HTML出力も外部スタイルに依存し、完全オフラインは保証しない。自動保存は同一オリジンのブラウザ保存領域に依存する。
- 復元コードには不完全なMermaid構文・任意依存の失敗時に原文を保持する処理がある。編集中の入力保護と依存障害の無通知を区別し、障害の明示や例外の必要性を再評価する。
- HTMLの安全性・ネットワーク境界は設定だけで保証せず、回帰テストと依存の確認で評価する。
- 大きな本文でのエンドツーエンド描画性能、実機操作性、HTML出力、保存復元を継続検証する。過去の採用・保留は固定要件ではない。

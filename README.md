# low-latte

ライブラリを最大限に活用し、自作コードを最小限にしてプロダクトを開発する実験。開発対象・名称・仕様は固定しない。論文や既存ライブラリから着想を得て、別のプロダクトへの転換も行う。

## 現在のプロダクト: Markdown Studio

GitHub Pages で動作する、ブラウザ完結型 Markdown エディタ。

- リアルタイムプレビュー（GFM）
- 編集ツールバー、文字数表示、自動保存
- Markdown ファイルの読み込み・コピー・保存
- HTML エクスポートとコードのシンタックスハイライト
- スマートフォンの編集・プレビュー切り替え、PCの2カラム表示
- ダークモード、全画面編集、PCでの双方向スクロール同期
- 検索付き絵文字ピッカー、`:shortcode:` の自動変換、Mermaidコードブロック、KaTeX数式（`$...$` / `$$...$$`）

## 公開

Settings → Pages → Deploy from a branch → main / (root) → Save

公開予定URL: https://kmmz532.github.io/low-latte/

ビルド・Node.js・バックエンドは不要。ローカルでは任意の静的HTTPサーバーで開く。

## 使用ライブラリ

| Library | 用途 | License |
| --- | --- | --- |
| Bootstrap 5.3.3 | UI・レイアウト | MIT |
| Tippy.js 6.3.7 | ヘルプのホバー・タップ表示 | MIT |
| Popper.js 2.11.8 | Tippy.jsの表示位置計算 | MIT |
| Font Awesome 4.7.0 | アイコン | SIL OFL / MIT |
| EasyMDE 2.21.0 | 編集・自動保存（CodeMirrorを内包） | MIT |
| Marked 15.0.12 | Markdown変換 | MIT |
| DOMPurify 3.5.1 | HTMLサニタイズ | Apache-2.0 OR MPL-2.0 |
| GitHub Markdown CSS 5.8.1 | プレビューのスタイル | MIT |
| Highlight.js 11.11.1 | コードの色付け | BSD-3-Clause |
| FileSaver.js 2.0.5 | ファイル保存 | MIT |
| Lodash 4.17.21 | プレビュー更新のdebounce | MIT |
| Mermaid 12.4.1 | 図表の描画（必要時に読み込み） | MIT |
| KaTeX 0.19.1 | 数式の描画 | MIT |
| CodeMirror material-darker 5.65.21 | ダークモードの構文色 | MIT |
| emoji-picker-element 1.29.1 | 絵文字の検索・入力（必要時に読み込み） | Apache-2.0 |

すべてCDN経由で読み込む。本文はサーバーに送信しないが、ライブラリやMarkdownに含まれる外部画像等の取得にはネットワーク通信が発生する。自動保存はブラウザのローカルストレージを使用する。

## 構成

- `app.js`: EasyMDEの初期化、機能の接続
- `assets/render.js`: Markdown、数式、図表の描画（HTML出力と共通）
- `assets/ui.js`: ヘルプ、通知、テーマ
- `assets/emoji.js`: 絵文字入力
- `assets/files.js`: 読み込み・コピー・出力
- `assets/scroll.js`: 編集とプレビューのスクロール連携
- `assets/style.css`: ライブラリの標準スタイルで不足する調整

## 開発方針・研究資料

[docs/README.md](docs/README.md) に論文調査、開発原則、設計判断、実験計画をまとめる。ライブラリの積極的な利用と自作コードの最小化を基本とし、合理的な根拠がある場合に限り例外を認める。詳細は [開発原則](docs/principles.md) を参照。

プロダクト転換時は旧プロダクトを専用ブランチに保存し、新プロダクトを引き続き `main` で開発する。詳細は [ブランチ運用](docs/principles.md#プロダクト転換時のブランチ運用) を参照。

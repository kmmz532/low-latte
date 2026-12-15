# Markdown Studio

GitHub Pages で動作する、ブラウザ完結型 Markdown エディタ。
ライブラリを組み合わせ、自作処理を最小限にする実験。

- リアルタイムプレビュー（GFM）
- 編集ツールバー、文字数表示、自動保存
- Markdown ファイルの読み込み・コピー・保存
- HTML エクスポートとコードのシンタックスハイライト
- レスポンシブレイアウト

## 公開

Settings → Pages → Deploy from a branch → main / (root) → Save

公開予定URL: https://kmmz532.github.io/low-latte/

ビルド・Node.js・バックエンドは不要。ローカルでは任意の静的HTTPサーバーで開く。

## 使用ライブラリ

| Library | 用途 | License |
| --- | --- | --- |
| Bootstrap 5.3.3 | UI・レイアウト | MIT |
| Font Awesome 4.7.0 | アイコン | SIL OFL / MIT |
| EasyMDE 2.21.0 | 編集・自動保存（CodeMirrorを内包） | MIT |
| Marked 15.0.12 | Markdown変換 | MIT |
| DOMPurify 3.5.1 | HTMLサニタイズ | Apache-2.0 OR MPL-2.0 |
| GitHub Markdown CSS 5.8.1 | プレビューのスタイル | MIT |
| Highlight.js 11.11.1 | コードの色付け | BSD-3-Clause |
| FileSaver.js 2.0.5 | ファイル保存 | MIT |
| Lodash 4.17.21 | プレビュー更新のdebounce | MIT |

すべてCDN経由で読み込む。本文はサーバーに送信しないが、ライブラリやMarkdownに含まれる外部画像等の取得にはネットワーク通信が発生する。自動保存はブラウザのローカルストレージを使用する。

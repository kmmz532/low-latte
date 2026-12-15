# low-latte

ライブラリを最大限に活用し、自作コードを最小限にするプロダクト開発実験。

## 現在: Data Studio

CSV・TSVをブラウザで読み込み、表検索・並べ替え・ページング、棒・折れ線・散布図・ヒストグラム、平均・合計・最小・最大・件数集計、PNG/SVG出力を提供する。

UTF-8、1 MB以下、50列・10,000行以内。CSVはカンマ、TSVはタブ区切り。先頭行の列名は空欄・重複不可。Papa Parseによる型変換を利用するため数値風の識別子の先頭ゼロ等は保持されない場合がある。日付型の自動推定は未対応。表の検索はグラフに反映しない。データは永続化・送信しない。CDN接続は必要。

| ライブラリ | 用途 |
| --- | --- |
| Bootstrap 5.3.3 | UI・ヘルプチップ（JS bundle / Popper含む） |
| Font Awesome 4.7.0 | アイコン |
| Papa Parse 5.5.3 | CSV・TSV解析、型変換 |
| Grid.js 6.2.0 | 表、検索、ソート、ページング |
| Vega 6.4.0 | データ変換・描画 |
| Vega-Lite 6.5.0 | 宣言的なグラフ仕様 |
| Vega-Embed 7.3.0 | 埋め込み・出力 |

ビルド不要。GitHub Pagesはmainを公開する。ローカルでは静的HTTPサーバーを利用する。

[開発原則](docs/principles.md) / [研究資料](docs/README.md) / [素材管理](docs/assets.md)

旧版: [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio)。旧版の自動保存データには触れない。

補足説明は画面内の「?」から参照できる。

## AI・開発セッションの引き継ぎ

[AGENTS.md](AGENTS.md) / [CLAUDE.md](CLAUDE.md) / [現在の進捗と再開手順](docs/HANDOFF.md) / [技術選定ナレッジ](docs/knowledge/libraries/README.md)

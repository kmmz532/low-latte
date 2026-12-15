# E07: コンテキストヘルプと説明文の整理

日付: 2026-12-16
比較元: 64d0575023003036df61ca3f0fb0d8c45212af16
状態: 実装済み・自動評価待ち

## 根拠

R13: Carroll, J. M. et al. (1987), [The Minimal Manual](https://doi.org/10.1207/s15327051hci0302_2)。[IBM公開抄録](https://research.ibm.com/publications/the-minimal-manual)を確認。2つの実験で簡潔な自習用資料の学習効率を比較した研究である。ツールチップが常時表示の説明より優れることを直接検証した研究ではない。

ユーザーの希望により補足説明をコンテキストヘルプに移す。仮説は通常時の視覚的負荷を減らし、必要時に関連情報へアクセスできること。ラベル・状態・エラーは維持する。WCAGの[ホバー・フォーカス時のコンテンツ](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)も参照するが、今回はクリック起点の開閉方式を採用する。

## 実装

ファイル形式、グラフ設定、元データの3箇所にヘルプチップを設ける。ファイル形式のdetailsと表の常時表示説明を移動した。Font Awesomeの既存アイコン、[Bootstrap Dropdown](https://getbootstrap.com/docs/5.3/components/dropdowns/) のdata属性、バンドルに含まれるPopperを利用する。開閉・配置・外側クリック・Escapeをライブラリに委譲し、アプリJavaScriptは変更しない。実装はクリック・タップ・Enterによる開閉であり、ホバー表示は追加しない。

## 評価

PC・Pixel 7エミュレーションで各ヘルプの初期非表示、開閉、aria-expanded、横方向の表示範囲、Enter、Escape、外側クリックを検証する。E06のグラフ初期表示・操作領域・自動更新も回帰テストする。実ユーザーの発見率、理解度、操作時間、読み上げ環境での利用は未評価。BootstrapのJavaScriptバンドル追加に伴う通信量も今後の測定対象とする。

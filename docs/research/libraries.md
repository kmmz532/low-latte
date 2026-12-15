# ライブラリ・依存関係

## R08: Detecting and Removing Bloated Dependencies in CommonJS Packages (2025)

[出版社の抄録](https://doi.org/10.1016/j.jss.2025.112509) を確認。サーバー側CommonJSパッケージ91件を対象とする動的分析で、調査対象の依存関係50,488件のうち50.6%が不要と判定されたと報告している。

この割合はlow-latteにそのまま適用できない。対象はブラウザのCDNベースアプリではなく、実行時の観測範囲にも注意が必要。

適用仮説: 必要な機能をライブラリに委譲しつつ、実際の利用目的、通信量、起動への影響を把握することで、再利用のメリットを維持できる。利用数の一律制限はしない。

Markdown Studio時点の調査対象: Bootstrap/Popper/Tippy、EasyMDE/CodeMirror、Marked、DOMPurify、Highlight.js、Lodash、FileSaver、Mermaid、KaTeX、emoji-picker-element。詳細なAPI・バージョン・ライセンスは公式資料と照合する。

実験: [E02](../experiments/README.md#e02-依存関係と起動安定性)。

セキュリティ研究の追加探索: OSSサプライチェーン、XSS対策、依存関係の脆弱性管理。初回では具体的論文の精読は未実施。

## 2026-12-16: 測定への適用

出版社公開本文の抄録・導入を再確認。DepPruneはOSファイルシステム上のアクセスを追跡する。low-latteでは同じ手法をそのまま使用せず、Playwrightのネットワーク観測を起動測定に利用する。未使用の判定には各機能の動作も確認する必要がある。

## 選定ナレッジ

分野別の候補と選定手順は [ライブラリ台帳](../knowledge/libraries/README.md) に管理する。研究結果と未検証の候補情報を区別する。

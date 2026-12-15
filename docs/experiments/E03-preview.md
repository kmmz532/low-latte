# E03: プレビューのDOM更新方式の比較

日付: 2026-12-16  
状態: 比較実験実装・結果待ち  
比較元: 8f26824229427f6186fcbaaefe8243573561ca45

## 根拠と候補

- R07 Wagner & Graham (1998), [Efficient and Flexible Incremental Parsing](https://doi.org/10.1145/293677.293678)。変更箇所に応じた構文解析の再利用という方向性を参照する。DOM差分更新の性能を直接検証した論文ではない。
- [Lezer Markdown](https://github.com/lezer-parser/markdown) の公式READMEによると、増分・単一パス解析のため参照リンクの妥当性検証を行わない。現行のMarkedによるHTML変換の直接の代替としては採用を保留する。
- [morphdom](https://github.com/patrick-steele-idem/morphdom) の childrenOnly と isEqualNode を使った更新省略を比較候補にする。差分アルゴリズムは自作しない。

## 実験

現行の renderDocument（Marked、DOMPurify、Highlight.js、KaTeX）を両方式で共通化し、replaceChildren と morphdom 2.7.4 のみを比較する。PC/Pixel 7エミュレーション、短文（2節）、長文（100節）、参照リンク定義の変更（30節）、各方式2回ウォームアップ後10回。実行順序を交互に変える。表、タスクリスト、数式、コード、参照リンクを含む。Mermaidは別途評価する。

描画用DOMの生成時間、同期DOM更新時間、MutationObserverによる変更数、ノード等価性を記録する。10試行の中央値とnearest-rank P95（最大値）を算出する。描画完了・入力イベント・debounce・レイアウト・ペイントを含むエンドツーエンドの時間ではない。DOMの等価性は現行レンダラーとの比較であり、Markdown仕様適合性やセキュリティを独立に保証するものではない。

採用条件: 全ケースで同等の出力を維持し、長文でDOM更新またはユーザー操作上の利益が認められ、短文の性能や起動コストを許容できること。採用前にMermaid、選択状態、スクロール、サニタイズ後のDOM、HTML出力等も検証する。候補が一致しなければ採用しない。現段階ではテスト専用依存であり、本番アプリには導入しない。

## 結果

GitHub Actionsのログおよびbrowser-research-resultsに記録する。未計測。

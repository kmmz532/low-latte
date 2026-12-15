# コード品質

## R05: Descriptive Compound Identifier Names Improve Source Code Comprehension (2018)

[書誌](https://ieeexplore.ieee.org/document/8973056/) を確認。識別子の記述性とコード理解を扱う。研究条件・詳細な結果は全文確認後に追記する。

## R06: Learning a Metric for Code Readability (2010)

Buse, Weimer. [書誌・抄録](https://doi.org/10.1109/TSE.2009.70)。コードの可読性と品質との関係を調べる研究。

適用仮説: 短いコードと読みやすいコードは必ずしも同じではない。名前の明確さ、責務の境界、非同期処理の理解容易性を評価し、行数だけの最適化は避ける。対象言語や課題の差があるため実プロジェクトで検証する。

実験: [E04](../experiments/README.md#e04-コード品質)。

## 2026-12-16: 適用

R05の公開抄録、R06の公開抄録（120人の評価者）、[Identifier length and limited programmer memory](https://www.sciencedirect.com/science/article/pii/S0167642309000343) の抄録を確認。記述性と名前の長さを区別し、意味が曖昧な名前のみ改善する。人による理解度評価は未実施。詳細は [E04](../experiments/E04-code-quality.md)。

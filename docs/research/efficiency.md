# 軽量化・AI文脈・文書構造

2026-12-16: 書誌・公開抄録を中心に確認。全文精読、網羅的レビュー、独立再現は未実施。分野横断で再利用するため、個別プロジェクトへの適用は実験記録に分ける。

| 根拠 | 知見と適用上の限界 |
| --- | --- |
| R22 [Lost in the Middle](https://aclanthology.org/2024.tacl-1.9/) | 長文脈の中央の情報で性能低下を観測。モデル・QA等の課題に依存。重要な指示を短く冒頭に置く仮説。 |
| R23 [LLMLingua](https://arxiv.org/abs/2310.05736) | モデルを利用したプロンプト圧縮。圧縮器の費用と情報欠落に注意。 |
| R24 [SWE-agent](https://arxiv.org/abs/2405.15793) | エージェント用の操作インターフェースが修正能力に寄与。範囲指定・検索・診断出力を活用する仮説。 |
| R25 [SWE-Pruner](https://arxiv.org/abs/2601.16746) | プレプリント。複数ベンチマークで23–54%のトークン削減。専用分類器の費用・対象モデルを考慮する。 |
| R26 [Architecture documentation organisation](https://doi.org/10.1016/j.scico.2015.10.014) | 2社でのケーススタディで知識構造と検索効率・有効性に関連。Markdown索引が最適であるとは示していない。 |
| R27 [JavaScript Dead Code Identification](https://ieeexplore.ieee.org/document/10108937) | LacunaでモバイルWebアプリの未使用JSの実行負荷を評価。ライブラリ数の削減そのものを目的にしない。 |
| R31 [Context Has a Price](https://arxiv.org/abs/2611.22238) | 2026-11-17プレプリント。履歴削減がキャッシュ割引なしで19–36%費用減、10分の1価格のキャッシュありでは38–116%費用増となる例。価格・モデル・後続行動に依存。 |

R17・R21も参照。実践上の指針は [軽量化](../knowledge/efficiency.md)、[ドキュメント設計](../knowledge/documentation.md)。R28〜R30は [文献探索](../knowledge/literature-search.md) にまとめる。専用の圧縮エンジンやRAGは規模・必要性・費用を比較するまでは導入しない。

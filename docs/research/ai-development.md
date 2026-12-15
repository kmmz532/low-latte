# AI時代のソフトウェア開発

調査日: 2026-12-16。公開抄録、書誌、著者の研究報告を確認。網羅的レビューではなく、全文精読・独立再現は未実施。モデル・対象課題・指標・時期が異なるため、研究間の数値を直接比較しない。

## 生産性

- R14 Pengら (2023), [The Impact of AI on Developer Productivity](https://www.microsoft.com/en-us/research/publication/the-impact-of-ai-on-developer-productivity-evidence-from-github-copilot/)。JavaScript HTTPサーバーを実装する制御実験で、Copilot利用群は55.8%早く課題を完了した。既存コードの長期保守全体の効果ではない。
- R15 Cuiら (2026), [The Effects of Generative AI on High-Skilled Work](https://doi.org/10.1287/mnsc.2025.00535), Management Science。3社の無作為化実験、4,867人の統合分析で完了タスク数26.08%増（標準誤差10.3%）。各実験の推定にはばらつきがある。
- R16 Beckerら (2025), [Measuring the Impact of Early-2025 AI](https://arxiv.org/abs/2507.09089)。成熟OSSに慣れた16人の246課題では、2025年2〜6月のAI使用許可で完了時間が19%増加。METRの[2026-02-24追報](https://metr.org/blog/2026-02-24-uplift-update/)では、後続試験の参加・課題選択や並列作業の測定に偏りがあり、現在の効果量は信頼性が低いと説明。2025年の値を2026年のAIに一般化しない。

適用: AIに調査・候補比較・実装・テストを委譲してよいが、生成速度だけでなく検証・手戻り・完了までの時間を評価する。

## エージェントのコンテキスト

- R17 Gloaguenら (2026), [Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988), ICLRワークショップ。複数のエージェントを比較し、コンテキスト追加で成功率が低下する傾向、推論コスト20%以上の増加を報告。不要な要求を削り、人が書く指示を必要最小限とする提案。
- R21 Khatri (2026-10), [Do Context Files Help Coding Agents?](https://aclanthology.org/2026.realm-1.5/), REALM。3リポジトリ17課題、2エージェント、288実行の比較で、コンテキスト注入戦略による正確性の測定可能な差を確認できなかった。検証可能な実装能力が重要だった。この条件以外で効果がないと断定しない。

適用: AGENTS.mdは固有のルールと入口に限定。詳細な研究・技術情報は必要時に読む。CLAUDE.mdは共通指示を参照する。HANDOFFは現在の状態を記録し、過去の詳細は実験へ移す。長い指示書や多数のエージェントを導入すること自体を目的としない。

## セキュリティ・依存関係

- R18 Spracklenら (2025), [We Have a Package for You!](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen), USENIX Security。16モデル・576,000コードサンプルで架空パッケージを調査。商用モデル群平均で少なくとも5.2%、OSSモデル群平均21.7%と報告した。調査対象モデル・生成条件の数値であり、現行モデルの発生確率ではない。
- R19 Perryら (2023), [Do Users Write More Insecure Code with AI Assistants?](https://arxiv.org/abs/2211.03622), CCS。codex-davinci-002を利用できる群でセキュリティ課題の成果が悪化し、安全性への過信も観測された。別のC言語課題を扱う[Lost at C](https://www.usenix.org/conference/usenixsecurity23/presentation/sandoval)では影響が小さいと報告されており、課題とモデルの違いに注意する。

適用: AI提案の依存名・版・配布パス・APIを公式資料とレジストリで確認する。入力検証、信頼境界、ライセンス、秘密情報、外部通信、既知脆弱性を差分レビューする。テスト合格のみで安全性を保証しない。

## 学習・理解

- R20 (2026), [How AI Impacts Skill Formation](https://arxiv.org/abs/2601.20245) と[著者の解説](https://www.anthropic.com/research/AI-assistance-coding-skills)。新しいPython非同期ライブラリを学ぶRCTで、AI利用群の直後の理解度テストが17%低く、所要時間の改善は有意でなかった。説明や概念理解を重視する利用者では異なる傾向が観察された。長期的な学習やすべての開発者へ一般化しない。

適用: 全コードの手書きを要求しない。重要な設計判断・データフロー・制約・失敗時の挙動を説明可能にする。学習目的の実験と生産性目的の実装を区別する。

## 適用先

[AI開発手順](../knowledge/ai-development.md)、[ADR-005](../decisions/005-ai-development.md)、[E09](../experiments/E09-ai-workflow.md)。今回の変更による成功率・推論コスト・学習効果は未計測。

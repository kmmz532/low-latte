# 研究に基づくプロダクト開発

論文から新しいプロダクトの種を探すと同時に、既存プロダクトの設計・実装・評価に研究成果を利用する。Markdown Studio は low-latte の最初の実践対象にすぎない。研究対象やプロダクトの種類・名称・仕様・技術構成は固定しない。既存機能の改善、新しい機能の実験、全面的なプロダクトの転換のいずれも選択できる。

## セッション再開

[AGENTS.md](../AGENTS.md) と [引き継ぎ](HANDOFF.md) を最初に確認する。恒久的な方針は [開発原則](principles.md) に、現在の状態・未解決事項は HANDOFF.md に記録する。作業の区切りごとに更新し、別のAIや会話でも再開できるようにする。

## 開発フロー

1. 課題または研究成果から着想を得る。
2. 関連論文を探索し、研究対象・手法・結果・限界を確認する。
3. 既存ライブラリ、標準API、アルゴリズム、設計案を比較する。
4. 仮説と受入基準、測定方法を事前に定義する。
5. 最小限の実装を行い、回帰テストを実施する。
6. 改善前後を比較し、採用・保留・棄却を判断する。
7. 判断と結果を記録し、次の課題または別のプロダクトへ進む。プロダクト転換時は旧版を専用ブランチへ保存してから `main` で開発を続ける。

論文の知見と本プロジェクトでの仮説を混同しない。評価が終わるまでは効果を断定しない。論文は開発対象を選ぶためにも、開発手段を改善するためにも使う。

## 資料

- [開発原則](principles.md)
- [文献調査](research/README.md)
- [開発手法・企画](research/software-engineering.md)
- [UI・UXとHCI](research/ui-ux.md)
- [アルゴリズム](research/algorithms.md)
- [コード品質](research/code-quality.md)
- [ライブラリ](research/libraries.md)
- [テスト](research/testing.md)
- [設計判断](decisions/README.md)
- [実験計画](experiments/README.md)

## 探索の方向

既存機能の改善を続けること自体は目的ではない。論文起点の企画と、ライブラリの機能から着想する企画の両方を探索する。現在のプロダクトを維持する案、組み替える案、別のものに置き換える案を同等に扱う。

現在のプロダクト: Data Studio。旧Markdown Studioは [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) に保存。

- [可視化研究 R10](research/visualization.md)
- [素材管理](assets.md)

- [UIフレームワーク候補](research/ui-frameworks.md)

- [開発ナレッジ・ライブラリ選定台帳](knowledge/README.md)

- [AI時代のソフトウェア開発研究](research/ai-development.md)
- [AI開発手順](knowledge/ai-development.md)

## 長期的な再利用

[汎用ナレッジ](knowledge/README.md) は他のプロジェクトでも利用する。研究根拠はresearch、固有の判断・実測はdecisions/experiments、現在地はHANDOFFに分ける。詳細は [文書設計](knowledge/documentation.md) を参照。

- [軽量化・文書構造の研究](research/efficiency.md)
- [汎用の軽量化・コンテキスト運用](knowledge/efficiency.md)
- [論文探索の方法](knowledge/literature-search.md)

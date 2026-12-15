# 論文の調べ方

汎用ガイド。根拠: R28 Kitchenham & Charters (2007) [SEのSLR技術報告](https://ebse.webspace.durham.ac.uk/ebse-bibliography/guidelines-for-performing-systematic-literature-reviews-in-software-engineering/)、R29 Wohlin (2014) [Snowballing](https://doi.org/10.1145/2601248.2601268)、R30 Rethlefsen et al. (2021) [PRISMA-S](https://doi.org/10.1186/s13643-020-01542-z)。PRISMA-Sは検索を再現可能に報告する16項目の指針であり、検索実施方法そのものではない。

## 目的に応じて深さを選ぶ

- 日常の技術選定: 公式資料と関連する少数の原著・実証研究を確認する探索調査。網羅性は主張しない。
- 重要な技術判断: 問い、採否条件、複数の検索先、引用探索、限界を明示する簡易レビュー。
- 学術的に網羅性を主張する研究: プロトコル、データベース、検索式、採否基準、重複除去、質評価、抽出・統合、除外理由を事前に定義し、体系的レビュー/マッピングとして実施する。必要に応じ独立した評価者を確保。

## 探索手順

1. 問いを具体化する。対象・手法・比較対象・評価指標・文脈を整理する。例: コーディングエージェントで文脈削減が成功率・総費用にどう影響するか。
2. 英語の同義語、正式用語、関連概念を組み合わせる。Google Scholar、ACM DL、IEEE Xplore、Semantic Scholar、OpenAlex、Crossref、CiNii Research、J-STAGE、arXiv等を目的に応じて使う。API・検索サービスの利用条件を守る。
3. 代表的な関連論文を種に、参考文献を遡るbackward snowballing、引用した新しい論文を探すforward snowballingを行う。反証・再現研究・比較研究も探す。新しい研究だけでなく古典的研究も検討。
4. DOI、タイトル、著者、年、版、査読状況、訂正・撤回、重複版を確認。抄録と全文を区別する。AIが提示した書誌をそのまま採用しない。
5. 対象・サンプル・手法・比較・効果量・不確実性・交絡・再現性・利益相反・外的妥当性を調べる。公式仕様、技術報告、査読論文、プレプリント、意見記事を区別する。
6. 検索日、検索先、実際の検索式、期間・言語等の条件、採否理由、確認範囲、残る不確実性を記録。検索結果件数が得られなければ未取得とする。開発上の適用仮説と論文の結果を分ける。
7. 既存記録を再利用し、更新時は前回の検索日からの新しい研究と引用先を確認する。重要な反証が見つかれば既存判断も更新する。

## 道具の選択

Zotero（[公式](https://www.zotero.org/)）は書誌・タグ・重複整理、Crossref（[公式API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)）はDOI・書誌、OpenAlex（[公式](https://docs.openalex.org/)）とSemantic Scholar（[公式](https://www.semanticscholar.org/product/api)）は論文・引用探索の候補。小規模ならMarkdownとGitで十分。専用ツールは件数・検索の必要性に応じて採用し、AIの要約で原文を置き換えない。全文の保存・共有は権利条件に従う。

## 検索記録の最小形式

日付 / 問い / 検索先 / 検索式 / フィルタ / 採用・除外と理由 / 書誌・確認範囲 / 結果・限界 / 次回の検索条件。研究ノートはテーマごとに管理し、同一論文の書誌は文献索引へリンクする。

# E04: 識別子の記述性とコード品質

日付: 2026-12-16  
状態: 小規模リファクタリング実装・自動評価通過  
比較元: f6c8ff6463369d12a0ee1b7788c8f675d76edfc3

## 根拠

- Schankin et al. (2018), [Descriptive Compound Identifier Names Improve Source Code Comprehension](https://ieeexplore.ieee.org/document/8973056/)。短い名前と情報量の多い記述的な名前を比較する実証研究。今回確認した範囲は公開抄録と書誌情報であり、定量結果の精読は未実施。
- Buse & Weimer (2010), [Learning a Metric for Code Readability](https://doi.org/10.1109/TSE.2009.70)。人による可読性評価と局所的なコード特徴の関連を研究。120人の評価者からデータを収集したと抄録に記載されている。
- [Identifier length and limited programmer memory](https://www.sciencedirect.com/science/article/pii/S0167642309000343)。158人を対象とした記憶・想起課題では、長い名前のコストも報告されている。したがって単純な文字数の増加は目的としない。

## 変更

意味が不明確な識別子だけを変更する。例えば revision → previewRevision、current → renderRevision、content → renderedDocument、refresh → schedulePreview、expectedEditor → expectedEditorTop、original → originalMarkdown。CodeMirrorの慣用名 cm や短い局所座標 from/to は維持する。処理手順・ライブラリ・画面仕様は変えない。

## 評価

実行時の回帰テスト、変更行と自作コード行数を確認する。理解度を測る場合は「古い非同期描画結果をなぜ破棄できるか」「ファイル読込時の上書きをどう防ぐか」「スクロール同期のループをどう抑えるか」の同一課題を変更前後で比較し、正答率・時間を測定する。提示順序を参加者間で入れ替える。現時点では参加者を用いた評価は実施していないため、可読性改善の効果は仮説である。

## 結果

製品コードの識別子変更のみで行数は維持。JavaScript構文チェック済み。ブラウザ回帰テストの結果は別途記録する。

[Actions run 49671400379](https://github.com/kmmz532/low-latte/actions/runs/49671400379) で8テスト成功。人による理解度比較は未実施。

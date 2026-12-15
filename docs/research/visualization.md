# R10: Vega-Lite: A Grammar of Interactive Graphics

Satyanarayan, Moritz, Wongsuphasawat, Heer (2017). IEEE TVCG 23(1), 341–350. [DOI](https://doi.org/10.1109/TVCG.2016.2599030) / [著者の公開資料](https://idl.uw.edu/papers/vega-lite)。

公開抄録と書誌、[公式埋め込み資料](https://vega.github.io/vega-lite/usage/embed.html) を確認（2026-12-16）。視覚符号化・ビュー合成・インタラクションを高水準の仕様で記述し、コンパイラがデータフローやイベント処理を生成する。論文の例示は簡潔な仕様による可視化を示すが、このアプリの品質を保証するものではない。

適用: CSVから選択された列・集計・マークを宣言的なVega-Lite仕様へ変換し、計算・描画・画像出力を既存ライブラリに委譲する。CSV解析・型変換はPapa Parse、表の検索・ソートはGrid.js。描画エンジンを自作しない。全文精読・比較実験は未実施。

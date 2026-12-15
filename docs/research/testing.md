# テスト

## R09: Non-Flaky and Nearly-Optimal Time-based Treatment of Asynchronous Wait Web Tests

[大学リポジトリの公開書誌](https://orbilu.uni.lu/handle/10993/62356) を確認。Webテストの非同期待機と不安定性が研究対象。手法と定量結果の全文確認は未実施。

適用仮説: 固定時間待ちより、期待状態に対するPlaywrightの待機・アサーションを使うことで、環境依存の失敗を減らせる。これは本プロジェクトで検証する仮説であり、当該論文の結論として断定しない。

現行基盤: Playwright、GitHub Actions、Ubuntu 24.04。PCとスマホのエミュレーションを利用する。実機確認と自動テストを区別する。

テストの目的は不具合を発見し修正することであり、無条件の再試行によって不具合を隠すことではない。

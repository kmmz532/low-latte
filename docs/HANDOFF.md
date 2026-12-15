# 引き継ぎ — low-latte

更新日: 2026-12-16  
確認したコード・テストのHEAD: `305aa6ace0db8c2fcbf771578f40ab9af70e1575`（引き継ぎ文書追加前）  
このファイルは進捗スナップショット。開始時に必ず現在のmain、CI、未コミットの変更を確認する。

## 再開時の入口

- リポジトリ: https://github.com/kmmz532/low-latte
- 公開: https://kmmz.jp/low-latte/ （https://kmmz532.github.io/low-latte/）
- [共通AI指示](../AGENTS.md) / [開発原則](principles.md) / [研究索引](README.md) / [技術選定ナレッジ](knowledge/libraries/README.md)
- 現在のプロダクト: **Data Studio**。ただし変更自由。ライブラリ活用と自作コード最小化が中心目的。
- 作業ブランチ: main。旧Markdown Studioは [markdown-studio](https://github.com/kmmz532/low-latte/tree/markdown-studio) の `321c4b432459d30cf7aa779d34a58c6505da877f` に保存済み。

## 現在の構成

| ファイル | 役割 |
| --- | --- |
| index.html | Bootstrap UI、ヘルプ、固定バージョンのCDN、app.jsの起動・読込失敗通知 |
| app.js | CSV/TSV読込・型判定・Vega-Lite仕様生成・描画の順序制御・Grid.js連携 |
| assets/style.css | ライブラリ標準で不足する最小限のCSS |
| tests/smoke.spec.cjs | PC、Pixel 7エミュレーション、起動失敗、文字列のみCSV・再選択の検証 |
| .github/workflows/smoke.yml | Ubuntu 24.04、Node 22、Playwright 1.58.2、Chromium、JSON結果の保存 |
| docs/ | 開発原則、研究、ADR、実験、技術台帳、素材管理 |

ビルド不要の静的サイト。現行の依存はBootstrap 5.3.3（JS bundle含む）、Font Awesome 4.7.0、Papa Parse 5.5.3、Grid.js 6.2.0、Vega 6.4.0、Vega-Lite 6.5.0、Vega-Embed 7.3.0。将来のプロダクトで固定する必要はない。依存の正確なURLはindex.htmlを参照。

## 作業履歴と検証状況

| 項目 | 確認した状況 |
| --- | --- |
| E01〜E04 Markdown Studio | 旧版の8テスト成功。E03のmorphdom比較は有益だったが本番未採用のまま保存。人による可読性・操作性評価は未実施 |
| E05 Data Studio | 初期PC/スマホ2テスト成功（[49672421073](https://github.com/kmmz532/low-latte/actions/runs/49672421073)） |
| E06 グラフ優先UI | PC/スマホの自動評価成功（[49672879866](https://github.com/kmmz532/low-latte/actions/runs/49672879866)） |
| E07 ヘルプチップ | Bootstrap Dropdown利用、アプリJS追加なし。後続CIに失敗履歴あり（[49673476834](https://github.com/kmmz532/low-latte/actions/runs/49673476834)、[49673989676](https://github.com/kmmz532/low-latte/actions/runs/49673989676)）。各1成功・1失敗、終了時にbrowserContext.closeエラーも記録。ログを再確認して原因を切り分ける |
| E08 起動・状態管理 | `d665ddaab69d0aabad9b711e7dcc660b571d4d43` で起動失敗の明示、空白領域縮小、数値列なしの制御、同一ファイル再選択対応。`305aa6ace0db8c2fcbf771578f40ab9af70e1575` で回帰テスト追加。最新確認時のテスト [49674275869](https://github.com/kmmz532/low-latte/actions/runs/49674275869): completed / failure（4件中3件成功。Desktop Chrome、起動失敗時の表示、文字列のみCSV・再選択は成功。Pixel 7のみ30秒でタイムアウトし、後処理のbrowserContext.closeエラーも発生。タイムアウトした具体的な操作は未特定）。実機の読み込み停止原因は未確定 |
| 公開 | [49674274565](https://github.com/kmmz532/low-latte/actions/runs/49674274565) は成功。公開成功はブラウザ動作成功を意味しない |
| 技術台帳 | 8分野156候補を登録。全候補の最新バージョン・ライセンス・性能は監査していない |

詳細な研究結果は [experiments/README.md](experiments/README.md) と個別ファイルを参照。論文の多くは書誌・抄録を中心に調査。全文精読・人を対象にした評価は未実施のものが多い。

## AI開発環境の更新（E09）

2026-12-16: R14〜R21を追加し、AGENTS.mdを簡潔化。関連する [AI開発手順](knowledge/ai-development.md) を必要時に参照する。CIに失敗時トレース（retain-on-failure）を追加し、ヘルプ操作のtest.stepを明示した。新規テスト結果は未確認。既知のPixel 7タイムアウトは未解決であり、次のCIのログ・トレースから原因を調査する。AI開発の効果比較は [E09](experiments/E09-ai-workflow.md) を参照。

## 直近の優先作業

1. E07/E08の最新CIを確認し、失敗なら最初の失敗箇所、ネットワーク応答、タイムアウト、PC/スマホ差を再現する。テストの後処理エラーだけを根本原因と決めつけない。必要なら実機のコンソールログを確認する。通常経路を修正し、安易なフォールバックは追加しない。
2. 成功した検証と残る課題を E07/E08 およびこの引き継ぎに記録する。PNG/SVG出力など、受入条件と実際のテストが一致しているか確認する。現行smokeテストには明示的な画像保存の検証がない。
3. Data Studioの次の改善候補を比較する。識別子の先頭ゼロ保持、日付の扱い、散布図における集計と軸型、長文・多数行の描画負荷、データ表の日本語化・タッチ操作。Papa Parse、Vega-Lite、Grid.jsの公式機能を先に調べる。候補は未実装・未評価。
4. 研究とライブラリ台帳の更新を続ける。Data Studioを維持することは義務ではない。新プロダクトへの転換を選ぶ場合、mainの旧版を data-studio 等のブランチに保存してSHAを確認した後にmainを更新する。まだそのブランチは作っていない。

## 実行方法（現行Data Studio）

リポジトリルートから:

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

ブラウザで http://127.0.0.1:8765/ を開く。CDN接続が必要。別のターミナルからCIと同じテストを実行する。

```bash
npm install --no-save --package-lock=false @playwright/test@1.58.2
npx playwright install chromium
npx playwright test tests/smoke.spec.cjs --workers=1
node --check app.js
```

Linuxでシステム依存が足りなければCIと同様に playwright install --with-deps chromium を使用。テスト依存・node_modules・実験出力は製品コードではない。生成物を不用意にコミットしない。GitHub Actionsの [実行一覧](https://github.com/kmmz532/low-latte/actions) も参照。

## 現行制約と注意

- CSV/TSV、UTF-8、1MB、50列、10,000行。空/重複列名・列数不一致はエラー。型推定で先頭ゼロを失う場合がある。日付自動推定は未対応。
- 表の検索はグラフに反映しない（ヘルプに明記）。データは永続化しない。外部CDNへの通信は発生するが、入力データを送信する処理を追加しない。
- 旧Markdown Studioのローカルストレージには触れない。
- 自作コード量・ライブラリ数・人気のみで品質を判断しない。ライブラリ選定の理由と不採用理由、研究の適用限界を残す。
- 最新の実装状況をこの記録だけで決めない。gitとCIを再確認する。

## 次回の更新

作業の区切りで、更新日・確認HEAD・実施内容・CIリンク・未解決事項・次の優先作業を更新する。古い結果の詳細は実験資料に残し、このファイルは現状把握に必要な情報を中心に保つ。

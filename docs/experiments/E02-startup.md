# E02: 起動安定性・依存関係の測定

日付: 2026-12-16  
状態: 測定コード追加・結果待ち  
比較元: 72af064832cdf1bee04f015cd2ce05d8c152b249

## 根拠

R08 [Detecting and removing bloated dependencies in CommonJS packages](https://doi.org/10.1016/j.jss.2025.112509) の出版社公開本文の抄録・導入を確認した。動的トレースで利用されない依存を調査する考え方を参考にする。ただし本研究の対象はサーバー側CommonJSであり、ブラウザ上のCDNアプリに結果の割合を適用しない。

## 測定

PlaywrightでDesktop ChromeとPixel 7の各5回、独立したブラウザコンテキストを用意し、ライトモード・ローカルHTTPサーバー・外部CDNの通常接続で測定する。

- 編集領域、エラー非表示、保存操作初期化が揃った時点のperformance.now()（ポーリング間隔を含む近似値）
- 完了したリクエスト数とPlaywright request.sizes()のresponseBodySize合計（レスポンス本文の転送サイズ。ヘッダー等は含めない）
- 失敗リクエスト、HTTPエラー、ページ例外
- リソースURLごとの明細

GitHub Actionsのbrowser-research-resultsアーティファクトとログに保存する。CDNやDNS等のキャッシュはブラウザコンテキストだけでは完全に制御できない。現段階では比較用の基準測定であり、最適化や依存の削除は行わない。利用されなかった機能は今回の起動測定だけでは不要と判定しない。

この測定では起動失敗やライブラリエラーをテスト失敗とし、自動再試行を行わない。製品でのフォールバック例外は [ADR-002](../decisions/002-fallback-policy.md) に従う。

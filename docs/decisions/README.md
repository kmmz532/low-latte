# 設計判断 (ADR)

採用済みの判断も再評価・撤回可能。現行の要件、根拠、比較結果を優先する。重要な変更は理由・代替案・適用範囲・検証・再評価条件を記録する。軽微な修正には個別ADRを要求しない。

| ID | 2026-12-16の判断・理由 | 状態 |
| --- | --- | --- |
| ADR-001 | ライブラリ優先、自作最小化。R08は不要依存の評価の参考で、再利用を否定しない。仕様・性能・安全性等で合理的な例外を許容。 | 方針採用・定量効果未検証 |
| ADR-002 | フォールバック一律禁止から原則不採用へ。強い理由があれば両経路を検証し採用。 | 方針採用 |
| ADR-003 | プロダクト固定なし。旧mainを名前付きブランチに保存し、mainで次を開発。データを保護。 | 方針採用 |
| ADR-004 | Markdown StudioからData Studioへ。R10の宣言的可視化で別用途の再利用を試す。旧版は markdown-studio (`321c4b432459d30cf7aa779d34a58c6505da877f`) に保存。 | 過去採用、E05〜E08参照 |
| ADR-005 | 短いAI指示と必要時参照、公式根拠、仕様に基づくテスト、失敗時の標準トレース。R14〜R21を参考。 | 採用、効果未検証 |
| ADR-006 | 汎用ナレッジと製品記録を分離、AI入口の英語を試験採用。個人の会話設定は含めない。R31〜R33。 | 採用、効果未検証 |
| ADR-007 | 過去の文書・コード・判断を固定要件とせず、重複資料を廃止統合する。重要な実測と根拠は保持、詳細はGit履歴へ。 | 採用、再評価可能 |
| ADR-008 | 利用者の指示によりData Studioを data-studio（`26280a44020d38160c705a583e5675cadd9b0e1c`）に保存し、Markdown Studioをmainへ復帰。旧実装・テストを復元し、最新共通資料を維持する。自動保存の識別子は変更しない。morphdom等の過去の候補は再評価可能。 | 復帰、CI結果は別途確認 |
| ADR-009 | 明示的な準備によるオフライン編集を採用。標準Service Worker/Cache APIを使い、固定公開資産だけを保存する。無条件な代替CDN・本文キャッシュは行わない。可用性要件のためキャッシュ利用を許容し、準備失敗は通知する。数式・図の失敗時は編集原文を保持し通知する。 | 実装、検証結果待ち |

| ADR-010 | Image Studioに転換。既存mainを別名保存し、端末内画像処理・容量上限検査・ZIPを採用。市場根拠と技術判断は [市場調査](../research/searches/2026-12-16-image-market.md)。既存SWは通常の更新で退役、旧データは削除しない。既存CIのテストファイル名を維持し、内容を新製品の受入条件に変更。 | 実装、検証待ち |

現行方針は [開発原則](../principles.md)、評価は [実験](../experiments/README.md)。過去の個別ADRの詳細（整理前）: [001](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/001-library-first.md) / [002](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/002-fallback-policy.md) / [003](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/003-product-flexibility.md) / [004](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/004-data-studio.md) / [005](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/005-ai-development.md) / [006](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/decisions/006-portable-knowledge.md)。

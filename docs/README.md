# 開発資料

必要な資料だけ参照する。過去の決定・実装・研究は再評価可能であり、現行の要求と根拠を優先する。

| 目的 | 参照先 |
| --- | --- |
| AI向けの共通指示 | [AGENTS.md](../AGENTS.md) |
| 現行製品の要件・設計・制約 | [製品仕様](product.md) |
| 利用・起動・テスト手順 | [README](../README.md) |
| 現在地・再開方法 | [HANDOFF](HANDOFF.md) |
| プロジェクトの方針 | [開発原則](principles.md) |
| 長期的に再利用する方法・技術 | [ナレッジ](knowledge/README.md) |
| 文献と研究知見 | [研究](research/README.md) |
| 採否・例外 | [設計判断](decisions/README.md) |
| 検証・実測 | [実験](experiments/README.md) |
| 素材の帰属 | [素材管理](assets.md) |\n| ブラウザ内DBエンジン | [WASM調査](research/database-wasm.md) |

整理前の資料は [Git履歴](https://github.com/kmmz532/low-latte/blob/1eccf8f3276846cb2463fcc19e9254953dd4161a/docs/README.md) から参照できる。不要な文書は統合・廃止し、同じ情報を繰り返し記録しない。


## 2026-12-29

- [Web Debuggerへの製品転換](decisions/2026-12-29-web-debugger-replacement.md) — Lumoからの置き換え、iframe計測方式、Same-Origin Policy、検証方針。


## 現行ブランド（2026-12-29）

- PagePorthole — WebページとConsoleを調べるブラウザ向けデバッガー。製品仕様は [PagePorthole / Web Debugger](product.md)、実装判断は [製品転換ADR](decisions/2026-12-29-web-debugger-replacement.md)。

- [モバイル計測設計](decisions/2026-12-29-mobile-inspection.md) — bookmarkletを使い、Android / iOSから対象ページのConsoleと通信を計測する。

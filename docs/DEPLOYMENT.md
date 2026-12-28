# GitHub Pages の公開設定

Lumo は Vite でビルドした `dist/` を GitHub Pages に公開します。リポジトリのソースをそのまま公開すると、`index.html` が開発用の `src/main.jsx` を直接読み込み、ブラウザで起動できません。

## 必須設定

GitHub リポジトリの **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定してください。

この設定はリポジトリ管理者権限が必要です。GitHub Actions のワークフローからはなく、リポジトリ設定画面で切り替えます。

## 正常なデプロイ

`.github/workflows/smoke.yml` が次を実行します。

1. `npm test`
2. `npm run build`
3. `dist/` を Pages artifact としてアップロード
4. `actions/deploy-pages` で公開

## 公開確認

公開ページのソースで、次のような Vite のビルド済みファイルが読み込まれていることを確認します。

- `./assets/index-<hash>.js`
- `./assets/index-<hash>.css`

`./src/main.jsx` が読み込まれている場合は、Pages の Source が GitHub Actions 以外になっている可能性があります。Actions の **Build and deploy** ワークフローが成功していることも確認してください。


---

## 2026-12-29以降の現行デプロイ

旧LumoのVite/PWA手順は履歴資料。現在のmainは依存なしの静的アプリで、GitHub Actionsが `npm test` → `npm run build` を実行し、`dist/` をGitHub Pagesへデプロイする。ローカル開発は `npm run dev`（127.0.0.1:4173）。

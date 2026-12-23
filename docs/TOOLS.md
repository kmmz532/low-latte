# Lumoのツール

| ツール | 内容 | 外部通信 |
|---|---|---|
| calculator | 四則演算・括弧・剰余・べき乗 | なし |
| datetime | 現在日時・曜日・日付加算・日数差 | なし |
| unit_convert | 長さ・重さ・容量・データ量・速度・温度 | なし |
| github_me | GitHubユーザー情報 | GitHub API |
| github_repositories | アクセス可能なリポジトリ一覧 | GitHub API |
| github_repo_info | リポジトリ情報・権限 | GitHub API |
| github_list_files | ファイル・フォルダ一覧 | GitHub API |
| github_read_file | テキストファイル読込（最大1MB） | GitHub API |
| github_search_code | コード検索 | GitHub API |
| github_commit_file | ファイル作成・更新・コミット | GitHub API・要確認 |

## GitHub連携
- 設定からGitHubへ接続。Blogitと同じOAuth App、OAuth relay、認証Workerを再利用する。
- 初回はrelayが戻り先ドメインを確認する。必ず `https://kmmz.jp/low-latte/` を確認する。
- OAuth scopeはBlogitと同じ `repo`。アクセス可能なリポジトリに広くアクセスできるため、信頼できる端末でのみ接続する。
- トークンはlocalStorageに保存せずsessionStorageのみ。タブを閉じると消える。
- 読み取りはチャットから利用可能。書き込みはブラウザ確認を通過しない限り実行しない。
- API接続先は `api.github.com` 固定。トークンを任意URLへ送信しない。プロンプトにトークンを含めない。
- ファイル読込は1MBまで、コミット内容は20万文字まで。
- Blogitの編集UI全体ではなく、Blogit OAuth認証経路とGitHub APIクライアント方式を再利用。

## 利用例
- 「今日の日付と曜日」「2027-01-01の30日後」「2026-12-01から2026-12-23まで何日」
- 「5kmをmに」「0℃は華氏で何度」
- 「GitHubの自分のリポジトリ一覧」「osu-denken/blogのhugo.tomlを読んで」
- 「kmmz532/low-latteのsrc内を一覧」「このファイルをGitHubへコミット」※実行前に確認

## テスト
```bash
npm test
npm run build
```

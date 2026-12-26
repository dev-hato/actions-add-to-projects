# actions-add-to-projects

ワークフローのきっかけになったIssueやPRを、組織のGitHub Projectsに追加します。

## 使い方

組織のプロジェクトに書き込めるGitHub Appを用意し、対象のリポジトリにインストールします。
IssueとPRの読み取り権限も付与してください。リポジトリの`GITHUB_TOKEN`だけでは組織のプロジェクトを更新できません。

この例ではIssueとPRの作成時と再オープン時に実行します。フォークからのPRは除きます。
`PROJECT_URL`には`https://github.com/orgs/組織名/projects/番号`を設定します。ビューのパスやクエリは省きます。

```yaml
on:
  issues:
    types: [opened, reopened]
  pull_request:
    types: [opened, reopened]

permissions: {}

jobs:
  add-to-project:
    if: github.event_name == 'issues' || github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    steps:
      - uses: actions/create-github-app-token@acaece7d8da19e4b5d04e168913c70a76932682e # v3.5.0
        id: app
        with:
          client-id: ${{ secrets.PROJECT_AUTOMATION_APP_CLIENT_ID }}
          private-key: ${{ secrets.PROJECT_AUTOMATION_PRIVATE_KEY }}
          permission-organization-projects: write
          permission-issues: read
          permission-pull-requests: read
      - uses: dev-hato/actions-add-to-projects@3f6870416d1ebf4eae418af990a83780bdd45f1f # v1.0.15
        with:
          github-token: ${{ steps.app.outputs.token }}
          project-url: ${{ vars.PROJECT_URL }}
```

## 項目が5万件に達したとき

項目が5万件以上あると、[追加前の処理](src/remove_prs_and_issues.ts)で先頭から最大70件を調べます。
下書きのIssueや内容を取得できない項目は読み飛ばし、最初に見つかったクローズ済みのIssueかPRを1件だけプロジェクトから外します。
IssueやPR自体は削除しません。対象が見つからない場合は何も外さずに追加を試みます。

上の例の`v1.0.15`は種類の判定に使う`__typename`を取得しないため、5万件以上で`content is invalid type undefined`と表示される場合があります。
この場合はプロジェクトから不要な項目を外し、5万件未満にして再実行してください。

## 開発

[アクション定義](action.yml)は`dist/`のコードを実行します。
TypeScriptを変更したら、[ビルドスクリプト](scripts/update_dist/update_dist/build.sh)で配布ファイルを再生成してください。

`node --test`で配布ファイルの項目数判定と削除対象を検証できます。

# つぶやきミニ (x-clone-mini)

X風の超シンプルなSNSサイト。HTML/CSS/Vanilla JSのみで動く静的サイトで、バックエンドはSupabase（Auth + Postgres + Realtime）。

## 機能

- メールアドレス+パスワードによる新規登録 / ログイン（2段階認証なし）
- 280文字までのつぶやき投稿
- タイムライン表示（新しい順）
- リアルタイム更新（他のユーザーの投稿も自動で反映）
- ログアウト

## セットアップ手順

### 1. Supabaseプロジェクトを作成

1. [supabase.com](https://supabase.com) で新しいプロジェクトを作成
2. プロジェクトの **Settings → API** から以下をコピー:
   - **Project URL**
   - **anon public** key

### 2. データベースをセットアップ

1. Supabaseダッシュボードの **SQL Editor** を開く
2. `supabase-schema.sql` の中身をコピペして実行
3. `posts` テーブルとRLSポリシーが作られる

### 3. メール認証の設定（任意）

開発中はメール確認をスキップしたい場合:
- **Authentication → Providers → Email** で「Confirm email」をオフにする

### 4. ローカルで `config.js` を作成

```bash
cp config.example.js config.js
```

`config.js` を開いて、Supabase の値を埋める:

```js
window.SUPABASE_CONFIG = {
  url: "https://xxxxx.supabase.co",
  anonKey: "eyJhbGc...",
};
```

⚠️ **`config.js` は `.gitignore` で除外済み。絶対にコミットしないでね。**

### 5. ローカルで起動

このリポジトリのルートで以下を実行:

```bash
# Python 3 を使う場合
python -m http.server 8000

# または Node を使う場合
npx serve .
```

ブラウザで `http://localhost:8000` を開けばOK。

## デプロイ

このリポジトリは GitHub に push 済みだけど、`config.js` が含まれていないため、そのままだと GitHub Pages 等にデプロイしても動かない。デプロイ時の選択肢は2つ:

### オプションA: 別ブランチで Pages 用にデプロイ

```bash
git checkout -b gh-pages
# config.js を作成して認証情報を入れる（このブランチだけで使う想定）
# Note: anon key は public でも OK な設計（RLSで守られている）。
#       ただしユーザー指示で機密扱いなので、Public Pages に出すか判断する。
git add -f config.js
git commit -m "Deploy with config"
git push origin gh-pages
```

そのあと GitHub の **Settings → Pages → Source** で `gh-pages` ブランチを選択。

### オプションB: GitHub Actions + Secrets で自動注入

`.github/workflows/deploy.yml` を作って、build時に Secrets から `config.js` を生成してデプロイ。詳細は今回は省略。

### オプションC: 別のホスティング（Vercel / Netlify / Cloudflare Pages）

これらは環境変数を build 時に注入できるので、`config.js` を build step で動的生成する形がきれい。

## ファイル構成

```
.
├── .gitignore             # config.js / .env 系を除外
├── README.md
├── config.example.js      # Supabase 認証情報のテンプレート
├── config.js              # 実際の認証情報（gitignored）
├── index.html             # 単一ページ
├── styles.css
├── app.js                 # Auth + Posts のロジック
└── supabase-schema.sql    # DB セットアップ用
```

## セキュリティ

- `config.js` は `.gitignore` で除外。コミット前に `git status` で確認推奨。
- `posts` テーブルは Row Level Security (RLS) で保護されている:
  - SELECT は誰でも可（タイムラインを誰でも閲覧できる）
  - INSERT は本人の `user_id` のみ
  - DELETE は本人の投稿のみ
- 2段階認証は使っていないので、運用するならパスワードを十分強くしてね。

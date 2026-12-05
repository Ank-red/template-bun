# ANKRED Interactive Bun Template (`@ankred/template-bun`) — 実装計画

> **ステータス**: 設計・計画立案フェーズ（本リポジトリは計画承認後にスキャフォールド実装を行います）

ANKRED の新規プロジェクトを **対話型ウィザード** で一発生成するための Bun テンプレートリポジトリです。
`bun create Ank-red/template-bun <project-name>`（または `bunx github:Ank-red/template-bun`）から起動し、技術スタックに応じた最適な構成・CI・`@ankred/toolkit-dev`・規約ファイルを自動生成します。

---

## 1. 想定利用フロー

```bash
# 新規プロジェクト作成
bun create Ank-red/template-bun my-project
# または対話 CLI として直接実行
bunx github:Ank-red/template-bun#v1.0.0 my-project
```

---

## 2. 対話型ウィザードの選択項目案

| ステップ | 質問項目                                 | 選択肢                                                                                             | 反映内容                                                                        |
| :------: | :--------------------------------------- | :------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
|  **1**   | **プロジェクト種別**                     | `Web App` / `Tauri Desktop App` / `Bun CLI & Library` / `Pure Rust Crate`                          | ディレクトリ構成・ビルド基盤・CI ワークフローを選択                             |
|  **2**   | **言語**（Rust 単体以外）                | `TypeScript`（推奨） / `JavaScript`                                                                | `tsconfig.json` / `vite.config.ts` vs `.js` / `check` スクリプト構成を切替      |
|  **3**   | **フロントエンド構成**（Web / Tauri 時） | `Svelte 5 (Vite SPA/MPA)` / `SvelteKit (adapter-static)` / `なし`                                  | Svelte / Vite / SvelteKit 依存と `src/` 雛形を切替                              |
|  **4**   | **UI フレームワーク**（フロントあり時）  | `BeerCSS + Material Dynamic Colors` / `なし`                                                       | `beercss` 依存・`app.d.ts` 型参照・基本レイアウトを切替                         |
|  **5**   | **Tauri オプション**（Tauri 時）         | Updater 署名有効化 / `identifier`（例: `city.machibayashi.<name>`） / 対象 OS（Win+Linux）         | `src-tauri/tauri.conf.json`, `Cargo.toml`, `.github/workflows/release.yml` 生成 |
|  **6**   | **デプロイ・CI 構成**                    | `GitHub Actions CI` / `Cloudflare Pages (wrangler)` / `Tauri Release`                              | `.github/workflows/{ci,deploy,release}.yml` と `wrangler.toml` を必要分のみ生成 |
|  **7**   | **メタ情報**                             | `appTitle`, `description`, 初期バージョン（既定 `1.0.0-pre.1`）, ライセンス（既定 `GPL-3.0-only`） | `package.json` / `Cargo.toml` / `README.md` へ一括埋め込み                      |

---

## 3. 自動組み込みされる標準機能

選択内容に応じて **必要なスクリプト・設定のみ** を生成します（不要なスクリプトは一切入れない方針）：

1. **共通ツールキット (`@ankred/toolkit-dev`)**:
   - `devDependencies` へタグ固定で自動登録（Pure Rust 単体時は README に `bunx` 手順を記載）。
   - `release:patch` / `release:minor` / `release:major` / `release:pre` / `release:r` / `context` を設定。
2. **統一スクリプト・フォーマット運用**:
   - `check`（型チェック ＋ `bun fmt` 常時整形）と `check:ci`（型チェック ＋ `bun fmt --check`）。
   - `update`（Bun のみは `bun update`、Tauri 併設は `bun update && cargo update --manifest-path src-tauri/Cargo.toml`）。
   - `tauri` の単純エイリアススクリプトは生成せず、`bun tauri dev` / `bun tauri build` を前提とする。
3. **Git & 初期セットアップ**:
   - `git init -b prime`、`bun install`、`bun run check` の初回実行まで完了させる。
4. **規約・ドキュメント雛形**（項目 7 の規約統一確定後に反映）:
   - `AGENTS.md` / `README.md` / `README/CODING_STANDARDS.md` を選択スタックに合わせて生成。

---

## 4. リポジトリ予定構成（実装フェーズ）

```text
template-bun/
├── package.json              # bin: create-ank-project / bun create 入口
├── cli.ts                    # 対話プロンプト（標準入力または軽量 TTY UI）とテンプレート展開エンジン
├── templates/
│   ├── base/                 # .gitignore, LICENSE, bunfig.toml, 共通規約テンプレート
│   ├── bun-lib/              # Bun CLI / Library 向け雛形
│   ├── web-svelte-vite/      # Svelte 5 + Vite (TS / JS) 向け雛形
│   ├── web-sveltekit/        # SvelteKit adapter-static 向け雛形
│   ├── tauri-v2/             # src-tauri/ + release.yml 向けオーバーレイ雛形
│   └── rust-crate/           # Pure Rust クレート + ci.yml 向け雛形
├── tests/                    # 組み合わせ別のスキャフォールド生成検証テスト
└── .github/workflows/ci.yml
```

---

## 5. 実装着手に向けた確認ポイント（次回承認時）

1. **プロンプト UI**: 外部依存ゼロ（Bun 標準 `readline` ベース）で軽量に作るか、`@clack/prompts` 等の対話 UI ライブラリを 1 つだけ許容するか。
2. **JS 選択時のチェック**: JavaScript 選択時は `checkJs: true`（JSDoc 型チェック）を有効にするか、フォーマットのみにするか。
3. **規約ファイル連携**: 項目 7 の `AGENTS.md` / `CODING_STANDARDS.md` の最終方針が確定したタイミングで、テンプレートへ同時反映する。

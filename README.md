# ANKRED Interactive Bun Template (`@ankred/template-bun`)

ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust クレート）を **対話型ウィザード** または **CLI フラグ** で一発生成するスキャフォールドテンプレートです。

外部ランタイム依存ゼロ（Bun + Node 標準モジュールのみ）で動作し、生成されるプロジェクトは自動的に `../ankred-handler-one/` 共通規約と `@ankred/toolkit-dev` の標準構成に準拠します。

---

## クイックスタート

```bash
# GitHub から直接対話ウィザードを起動
bunx github:Ank-red/template-bun my-project

# ローカルの並列ルートから実行
bun run ../template-bun/cli.ts my-project

# 非対話モード（フラグ指定で即生成）
bunx github:Ank-red/template-bun my-desktop-app --yes --type tauri --framework sveltekit --ui beercss
```

---

## 対話型ウィザードの選択項目

選択したプロジェクト種別に応じて、必要な質問だけが表示されます：

1. **プロジェクト種別**: `web` / `tauri` / `bun-lib` / `rust-crate`
2. **言語**（Rust 単体以外）: `ts`（TypeScript・推奨） / `js`（JavaScript、JSDoc `checkJs` の ON/OFF 選択可）
3. **フロントエンド構成**（`web` / `tauri` のみ）: `svelte-vite` / `sveltekit` (`adapter-static`) / `vanilla`
4. **UI ライブラリ**（`web` / `tauri` のみ）: `beercss`（BeerCSS + Material Dynamic Colors） / `none`
5. **デプロイ・CI**（`web` のみ）: `cloudflare-pages`（`wrangler.toml` + `deploy.yml`） / `ci-only`（`ci.yml`）
6. **Tauri 設定**（`tauri` のみ）: `identifier` / Tauri Updater（署名付き自動更新）の ON/OFF
7. **メタ情報・初期処理**: 表示名、説明文、初期バージョン（既定 `1.0.0-pre.1`）、`../ankred-handler-one/` 共通規約参照、`git init -b prime`、`bun install`

---

## 主な CLI オプション

| オプション                                      | 説明                                                 |
| :---------------------------------------------- | :--------------------------------------------------- |
| `--type <web\|tauri\|bun-lib\|rust-crate>`      | プロジェクト種別                                     |
| `--lang <ts\|js>`                               | 使用言語                                             |
| `--framework <svelte-vite\|sveltekit\|vanilla>` | フロントエンド構成                                   |
| `--ui <beercss\|none>`                          | UI ライブラリ                                        |
| `--deploy <cloudflare-pages\|ci-only>`          | Web デプロイ構成                                     |
| `--identifier <ID>`                             | Tauri identifier（既定: `city.machibayashi.<name>`） |
| `--updater` / `--no-updater`                    | Tauri Updater の有効 / 無効                          |
| `--check-js` / `--no-check-js`                  | JS 選択時の `checkJs` 有効 / 無効                    |
| `--title <TITLE>` / `--description <DESC>`      | 表示名 / 説明文                                      |
| `--version <SEMVER>` / `--license <SPDX>`       | 初期バージョン / ライセンス                          |
| `--no-common-docs`                              | `../ankred-handler-one/` 共通規約参照を含めない      |
| `--no-git` / `--no-install`                     | `git init` / `bun install` をスキップ                |
| `--force`                                       | 空でないディレクトリへの上書きを許可                 |
| `-y, --yes`                                     | 対話ウィザードを省略し既定値＋指定フラグで即生成     |

---

## 開発コマンド

```bash
bun install
bun run create -- --help  # CLI ヘルプ表示
bun run check             # 型チェック + 自動フォーマット
bun run check:ci          # 型チェック + フォーマット検証（書き込みなし）
bun test                  # 全スタック組み合わせ生成＆書き出しテスト
bun run context           # AI コンテキスト用 Markdown 出力
```

---

## ライセンス

本プロジェクトは [GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE) の下で公開されています。

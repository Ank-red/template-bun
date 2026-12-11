# ANKRED Interactive Bun Template (`@ankred/template-bun`)

![ANKRED Template Bun 概要](./README/img/overview.svg)

ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust クレート）を **対話型ウィザード** または **CLI フラグ** で一発生成するスキャフォールドテンプレートです。

外部ランタイム依存ゼロ（Bun + Node 標準モジュールのみ）で動作し、生成直後からビルド・型チェック・PR 検証 CI・自動プレリリース・アプリ内蔵 README ガイドが動作する最新 ANKRED 標準構成を出力します。

---

## クイックスタート

```bash
# GitHub から直接対話ウィザードを起動
bunx github:Ank-red/template-bun my-project

# ローカルの並列ルートから実行
bun run ../template-bun/cli.ts my-project

# 非対話モード（フラグ指定で即生成）
bunx github:Ank-red/template-bun my-desktop-app --yes --type tauri --framework sveltekit --ui beercss

# 非公開プロプライエタリ（UNLICENSED）プロジェクトとして生成
bunx github:Ank-red/template-bun my-private-tool --yes --type bun-lib --license UNLICENSED
```

---

## 対話型ウィザードの選択項目

選択したプロジェクト種別に応じて、必要な質問だけが表示されます：

1. **プロジェクト種別**: `web` / `tauri` / `bun-lib` / `rust-crate`
2. **言語**（Rust 単体以外）: `ts`（TypeScript・推奨） / `js`（JavaScript、JSDoc `checkJs` の ON/OFF 選択可）
3. **フロントエンド構成**（`web` / `tauri` のみ）: `svelte-vite` / `sveltekit` (`adapter-static`) / `vanilla`
4. **UI ライブラリ**（`web` / `tauri` のみ）: `beercss`（BeerCSS + Material Dynamic Colors） / `none`（軽量独自 CSS）
5. **デプロイ・CI**（`web` のみ）: `cloudflare-pages`（`wrangler.toml` + `deploy.yml` + PR 用 `ci.yml`） / `ci-only`（`ci.yml`）
6. **Tauri 設定**（`tauri` のみ）: `identifier` / Tauri Updater の ON/OFF（既定アイコン 6 種・非 Tauri ブラウザモック・PR 用 `ci.yml` を自動同梱）
7. **メタ情報・初期処理**: 表示名、説明文、初期バージョン（既定 `1.0.0-pre.1`）、ライセンス（`GPL-3.0-only` / `UNLICENSED` 等）、`../ankred-handler-one/` 共通規約参照、`git init -b prime`、`bun install`

### すべての種別に共通して生成されるもの

- `AGENTS.md`（作業規約・検証ゲート・5 種のコミット規約）と、その窓口となる `CLAUDE.md`
- `README.md`（末尾にスローガン `"Creative be FREE"`）・`README/DEVELOPMENT.md`・`README/CODING_STANDARDS.md`
- `@ankred/toolkit-dev` は `github:Ank-red/toolkit-dev#prime` を参照します。AI コンテキストの出力は `ankred-handler-one` から一元的に行うため、個別の `context` スクリプトや `toolkitDev.context` 設定は生成しません。
- 書き出し後に `bun fmt` で整形するため、生成直後のプロジェクトはそのまま `bun run check:ci` を通過します。
- Svelte + Vite 構成では、ルート直下の `index.html` から `document.body` 直下へアプリをマウントします（ラッパー要素なし）。

### Web アプリ（`web`）

- **Web / PWA 標準 4 点セット**: `viewport-fit=cover` とセーフエリア余白、`display_override` によるウィンドウ コントロール オーバーレイ、View Transitions（非対応環境・動きを減らす設定では即時切替）、`description` と wide / narrow スクリーンショット付きの Web App Manifest（アイコン・スクリーンショットは差し替え前提の仮画像）
- **出荷配備**（`cloudflare-pages`）: `prime` への push でプレビュー、安定版タグ `vX.Y.Z` で本番へ配備する `deploy.yml`（手動実行で配備先を選択可、本番は安定版タグ選択時のみ）と、セキュリティヘッダー用の `_headers`

### デスクトップアプリ（`tauri`）

- **公式ダウンロードサイト**（`UNLICENSED` 以外）: `site/` の静的ページと `CNAME`（`<repo>.ank.red`）、安定版リリース成功時に GitHub Pages へ配備する `deploy-site.yml`
- **Linux の名称分離**: 実行ファイル名・アイコン名は英字のプロジェクト名、メニュー表示名は `src-tauri/linux/<repo>.desktop` の `Name` に記載

---

## 主な CLI オプション

| オプション                                      | 説明                                                                 |
| :---------------------------------------------- | :------------------------------------------------------------------- |
| `--type <web\|tauri\|bun-lib\|rust-crate>`      | プロジェクト種別                                                     |
| `--lang <ts\|js>`                               | 使用言語                                                             |
| `--framework <svelte-vite\|sveltekit\|vanilla>` | フロントエンド構成                                                   |
| `--ui <beercss\|none>`                          | UI ライブラリ                                                        |
| `--deploy <cloudflare-pages\|ci-only>`          | Web デプロイ構成                                                     |
| `--identifier <ID>`                             | Tauri identifier（既定: `city.machibayashi.<name>`）                 |
| `--updater` / `--no-updater`                    | Tauri Updater の有効 / 無効（公開鍵未設定時は自動で安全無効化）      |
| `--check-js` / `--no-check-js`                  | JS 選択時の `checkJs` 有効 / 無効                                    |
| `--title <TITLE>` / `--description <DESC>`      | 表示名 / 説明文（全フォーマット向けに安全エスケープ）                |
| `--version <SEMVER>` / `--license <SPDX>`       | 初期バージョン / ライセンス（`UNLICENSED` 指定時は Private 保護 ON） |
| `--no-common-docs`                              | `../ankred-handler-one/` 共通規約参照を含めない                      |
| `--no-git` / `--no-install`                     | `git init` / `bun install` をスキップ                                |
| `--force`                                       | 空でないディレクトリへの上書きを許可                                 |
| `-y, --yes`                                     | 対話ウィザードを省略し既定値＋指定フラグで即生成                     |

---

## 開発者向けドキュメント

開発コマンド・ディレクトリ構成・リリース手順・規約については以下を参照してください：

- [開発ガイド](./README/DEVELOPMENT.md)
- [固有コーディング規約](./README/CODING_STANDARDS.md)
- [エージェント運用ルール](./AGENTS.md)
- [更新履歴](./README/CHANGELOG.md)

---

## ライセンス

本プロジェクトは [GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE) の下で公開されています。

Copyleft 🄯 ANKRED All Rights Reversed.

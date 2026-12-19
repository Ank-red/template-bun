# ANKRED Template Bun (`@ankred/template-bun`) 固有コーディング規約

本プロジェクト（対話型プロジェクトスキャフォールドジェネレータ）に固有のモジュール構成・純粋生成設計・検証ルールを定めます。

## 適用する共通規約

共通の運用ルールおよび Bun / TypeScript ライブラリの基本原則は、以下を参照してください：

- 全プロジェクト共通規約: `../ankred-handler-one/standards/common.md`（ローカル並列配置時のみ参照）
- Bun / TypeScript ライブラリ規約: `../ankred-handler-one/standards/stack-bun-lib.md`（ローカル並列配置時のみ参照）

---

## 1. ディレクトリ構成と責務（template-bun 固有）

生成ロジック（純粋関数）と I/O（対話入力・ファイル書き出し・外部コマンド実行）を明確に分離する。

- `cli.ts`: 対話型ウィザードおよび非対話フラグ実行の CLI エントリーポイント（`ank-create` / `create-ankred`）。
- `index.ts`: ライブラリ利用向けの一括再エクスポート窓口。
- `src/`:
  - `types.ts`: 生成オプション型（`ScaffoldOptions`）・バージョン定数（`DEFAULT_VERSIONS`）・生成ファイル型（`GeneratedFile`）・命名正規化ヘルパー（Windows 予約デバイス名拒否・Rust 2024 キーワード回避）。
  - `escape.ts`: 外部依存ゼロのフォーマット別エスケープ（TOML / YAML / HTML / HTML 属性 / JS・TS / Rust / 単一行正規化）。
  - `tauriIcons.ts`: `node:zlib` と CRC32 のみで有効な RGBA PNG / ICO / ICNS 6 ファイルを `base64:` 形式で純粋生成。
  - `prompt.ts`: CLI 引数パーサー・バリデーション・`node:readline/promises` による日本語対話ウィザード。
  - `generator.ts`: `ScaffoldOptions` から `GeneratedFile[]` を副作用なしで組み立てる純粋オーケストレータ（`base64:` バイナリは末尾改行を付与せず保持）。
  - `writer.ts`: ディレクトリ空チェック・境界検証・ファイル書き出し・`git init -b prime`・`bun install` の後処理。
  - `templates/`:
    - `docs.ts`: `AGENTS.md`, `README.md`, `README/DEVELOPMENT.md`, `README/CODING_STANDARDS.md`, `README/img/overview.svg`, `.gitignore`, `LICENSE`（`GPL-3.0-only` / `UNLICENSED`）生成。
    - `licenseGpl3.ts`: 生成テンプレート用 GNU General Public License v3.0 (`GPL-3.0-only`) 全文定数。
    - `bunLib.ts`: Bun CLI / ライブラリ向けファイル群と単一 `ci.yml`（`ank-dev ci-release`、Public は npm OIDC / Private は `--require-private`）生成。
    - `frontend.ts`: Web / Tauri UI（Svelte 5 Vite / Vanilla、TS / JS、BeerCSS / 最小 CSS、Favicon、アプリ内蔵 README ガイド、`bun --bun`、Tauri 非ブラウザモック、Cloudflare Pages、単一 `ci.yml`）生成。
    - `pwa.ts`: Web / PWA 標準 4 点セット（Manifest・アセット・`pwa.css`・`viewTransition`）生成。
    - `downloadSite.ts`: Public Tauri 公式配布サイト（`site/`）生成（配備は `ci.yml` の `deploy-site` ジョブに統合）。
    - `tauri.ts`: `src-tauri/` 一式・既定アイコン 6 種・単一 `ci.yml`（`--draft` / `--finalize`、Public は `--fix-updater-json` ＆ `deploy-site`）生成。
    - `rustCrate.ts`: Pure Rust クレート一式と単一 `ci.yml`（`ank-dev ci-release`、Public は crates.io OIDC / Private は `--require-private`）生成。
- `tests/`: 引数解析・全スタック組み合わせ生成・エスケープ・バイナリヘッダ・実ディレクトリ書き出し検証テスト。

---

## 2. プロジェクト固有ルール

- **純粋生成と副作用の分離**: `src/generator.ts`, `src/escape.ts`, `src/tauriIcons.ts`, `src/templates/*.ts` はファイルシステムへ直接書き込まず、`GeneratedFile[]`（相対パスと文字列または `base64:` バイナリ内容の配列）のみを返す。
- **出力の正規化**: 生成される JSON は 2 スペースインデント＋末尾改行、テキストファイルは LF 改行＋末尾改行で統一する。`base64:` で始まるバイナリペイロードはそのまま保持する。
- **全テンプレート入力のエスケープ徹底**: `appTitle`, `description`, `version`, `license`, `githubOwner`, `tauriIdentifier` 等のユーザー由来値は必ず `src/escape.ts` を通してフォーマット別に安全化し、DOM 構築でも `innerHTML` を使用しない。
- **最小構成の原則**: 選択されなかった機能（例: Tauri なしの `src-tauri/`、JS `checkJs` 無効時の不要な TS 依存、`pubkey` 未設定時の Tauri Updater 依存、単純な `tauri` エイリアススクリプト等）を一切出力しない。
- **依存バージョン定数の一元管理**: テンプレートが参照する `@ankred/toolkit-dev` 参照先や主要パッケージバージョンは `src/types.ts` の定数へ集約し、更新箇所を 1 箇所に保つ。

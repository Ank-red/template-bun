# ANKRED Template Bun (`@ankred/template-bun`) 固有コーディング規約

本プロジェクト（対話型プロジェクトスキャフォールドジェネレータ）に固有のモジュール構成・純粋生成設計・検証ルールを定めます。

## 適用する共通規約

共通の運用ルールおよび Bun / TypeScript ライブラリの基本原則は、以下を参照してください：

- 全プロジェクト共通規約: [`../ankred-handler-one/standards/common.md`](../ankred-handler-one/standards/common.md)
- Bun / TypeScript ライブラリ規約: [`../ankred-handler-one/standards/stack-bun-lib.md`](../ankred-handler-one/standards/stack-bun-lib.md)

---

## 1. ディレクトリ構成と責務（template-bun 固有）

生成ロジック（純粋関数）と I/O（対話入力・ファイル書き出し・外部コマンド実行）を明確に分離する。

- `cli.ts`: 対話型ウィザードおよび非対話フラグ実行の CLI エントリーポイント（`ank-create` / `create-ankred`）。
- `index.ts`: ライブラリ利用向けの一括再エクスポート窓口。
- `tools/`:
  - `types.ts`: 生成オプション型（`ScaffoldOptions`）・バージョン定数（`DEFAULT_VERSIONS`）・生成ファイル型（`GeneratedFile`）。
  - `prompt.ts`: CLI 引数パーサー・バリデーション・`node:readline/promises` による日本語対話ウィザード。
  - `generator.ts`: `ScaffoldOptions` から `GeneratedFile[]` を副作用なしで組み立てる純粋オーケストレータ。
  - `writer.ts`: ディレクトリ空チェック・ファイル書き出し・`git init -b prime`・`bun install` の後処理。
  - `templates/`:
    - `docs.ts`: `AGENTS.md`, `README.md`, `README/CODING_STANDARDS.md`, `.gitignore`, `LICENSE` 生成。
    - `licenseGpl3.ts`: 生成テンプレート用 GNU General Public License v3.0 (`GPL-3.0-only`) 全文定数。
    - `bunLib.ts`: Bun CLI / ライブラリ向けファイル群と `ci.yml` 生成。
    - `frontend.ts`: Web / Tauri UI（Svelte 5 Vite / SvelteKit static / Vanilla、TS / JS、BeerCSS、Cloudflare Pages）生成。
    - `tauri.ts`: `src-tauri/` 一式と統一 `.github/workflows/release.yml` 生成。
    - `rustCrate.ts`: Pure Rust クレート一式と `ci.yml` 生成。
- `tests/`: 引数解析・全スタック組み合わせ生成・実ディレクトリ書き出し＆型チェック検証テスト。

---

## 2. プロジェクト固有ルール

- **純粋生成と副作用の分離**: `tools/generator.ts` および `tools/templates/*.ts` はファイルシステムへ直接書き込まず、`GeneratedFile[]`（相対パスと文字列内容の配列）のみを返す。
- **出力の正規化**: 生成される JSON は 2 スペースインデント＋末尾改行、テキストファイルは LF 改行＋末尾改行で統一する。
- **最小構成の原則**: 選択されなかった機能（例: Tauri なしの `src-tauri/`、JS 選択時の不要な TS 依存、単純な `tauri` エイリアススクリプト等）を一切出力しない。
- **依存バージョン定数の一元管理**: テンプレートが参照する `@ankred/toolkit-dev` タグや主要パッケージバージョンは `tools/types.ts` の定数へ集約し、更新箇所を 1 箇所に保つ。

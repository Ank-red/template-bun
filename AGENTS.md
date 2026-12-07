# AGENTS.md — ANKRED Template Bun (`@ankred/template-bun`)

## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ `ankred-handler-one`（並列パス `../ankred-handler-one/`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: [`../ankred-handler-one/COMMON_AGENTS.md`](../ankred-handler-one/COMMON_AGENTS.md)
- 共通コーディング規約: [`../ankred-handler-one/standards/common.md`](../ankred-handler-one/standards/common.md)
- 適用スタック規約:
  - [`../ankred-handler-one/standards/stack-bun-lib.md`](../ankred-handler-one/standards/stack-bun-lib.md)

※本リポジトリ単体での実装は **Processor（Undertaker）** として進め、横断的な仕様変更・共通化が必要な場合は **Handler One（PM）**（またはユーザー）へ報告すること。単体リポジトリのみを開いており `../ankred-handler-one/` が存在しない場合は、本ファイルと [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md) に従って作業すること。

## 2. プロジェクト概要・固有ドキュメント

**ANKRED Template Bun (`@ankred/template-bun`)** は、ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust）を対話型ウィザードまたは CLI フラグで生成するテンプレートジェネレータ。

- 使い方・オプションリファレンス: [`README.md`](./README.md)
- 固有コーディング規約: [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md)

## 3. リポジトリ固有の境界制約

- **外部ランタイム依存ゼロの維持**: `dependencies` に外部パッケージを追加せず、Bun・Node 標準モジュールのみで実装する。
- **必要な構成のみ生成**: 選択したプロジェクト種別・言語・フレームワークに応じて必要なスクリプトと設定ファイルだけを生成し、不要なボイラープレートを混ぜない。
- **共通規約との同期**: 生成される `AGENTS.md` / `README/CODING_STANDARDS.md` / `package.json` / `.github/workflows/` は、常に `../ankred-handler-one/standards/` の最新方針および `@ankred/toolkit-dev` の仕様に合わせる。

## 4. 検証ゲート（完了報告前に必須実行）

コードを変更したら、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

- 型・フォーマットチェック: `bun run check`（CI 同等検証: `bun run check:ci`）
- ユニットテスト（生成マトリクス検証）: `bun test`

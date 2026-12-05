# AGENTS.md — ANKRED Template Bun (`@ankred/template-bun`)

## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ `docs`（並列パス `../docs/`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: [`../docs/AGENTS.md`](../docs/AGENTS.md)
- 共通コーディング規約: [`../docs/standards/common.md`](../docs/standards/common.md)
- 適用スタック規約:
  - [`../docs/standards/stack-bun-lib.md`](../docs/standards/stack-bun-lib.md)

※単体リポジトリのみを開いており `../docs/` が存在しない場合は、本ファイルと [`README.md`](./README.md) に従って作業すること。

## 2. プロジェクト概要・現在のステータス

**ANKRED Template Bun (`@ankred/template-bun`)** は、ANKRED の新規プロジェクト（Web / Tauri / Bun CLI・ライブラリ / Pure Rust）を対話型ウィザードで生成するテンプレートリポジトリ。

- 設計・実装計画: [`README.md`](./README.md)
- **現在フェーズ**: 設計・計画立案フェーズ（スキャフォールド本体の実装に入る前に、プロンプト UI や生成マトリクスについてユーザーの承認を得ること）。

## 3. リポジトリ固有の境界制約

- **必要な構成のみ生成**: 選択したプロジェクト種別・言語・フレームワークに応じて必要なスクリプトと設定ファイルだけを生成し、不要なボイラープレートを混ぜない。
- **共通規約との同期**: 生成される `AGENTS.md` / `README/CODING_STANDARDS.md` / `package.json` スクリプトは、常に `../docs/standards/` の最新方針および `@ankred/toolkit-dev` の仕様に合わせる。

## 4. 検証ゲート（実装フェーズ移行後の必須チェック）

- 型・フォーマットチェック: `bun run check`（CI 同等検証: `bun run check:ci`）
- 生成組み合わせテスト: `bun test`

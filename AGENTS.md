# AGENTS.md — ANKRED Template Bun (`@ankred/template-bun`)

## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ `ankred-handler-one`（並列パス `../ankred-handler-one/`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: `../ankred-handler-one/COMMON_AGENTS.md`（ローカル並列配置時のみ参照）
- 共通コーディング規約: `../ankred-handler-one/standards/common.md`（ローカル並列配置時のみ参照）
- 適用スタック規約:
  - `../ankred-handler-one/standards/stack-bun-lib.md`（ローカル並列配置時のみ参照）

※横断的な仕様変更・共通化が必要な場合は、本リポジトリ内で完結させずに報告・相談すること。単体リポジトリのみを開いており `../ankred-handler-one/` が存在しない場合は、本ファイルと [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md) に従って作業すること。

## 2. プロジェクト概要・開発運用

**ANKRED Template Bun (`@ankred/template-bun`)** は、ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust）を対話型ウィザードまたは CLI フラグで生成するテンプレートジェネレータ。

- 使い方・オプションリファレンス: [`README.md`](./README.md)
- 開発手順・ビルド・リリース運用: [`README/DEVELOPMENT.md`](./README/DEVELOPMENT.md)
- 固有コーディング規約: [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md)
- **ブランチ・PR 運用**: `prime` ブランチへの直接コミット／直接 push を禁止する。作業ブランチまたは `develop` ブランチへ変更を集約し、全検証ゲート通過後に `origin/develop` へ push した上で、開発者の指示を受けて `develop` → `prime` の Pull Request を発行する。
- **リリース・コミット運用**: バージョン更新・リリース操作はプレリリース・安定版を問わず開発者が実施する（CI は単一の `.github/workflows/ci.yml` と `ank-dev ci-release` に集約）。コミット接頭辞は `standards/common.md` §5 に準拠して `Add:` / `Change:` / `Fix:` / `Remove:` / `Dev:` の 5 種のみとし、前 4 種の 1 行目は技術用語を使わない平易な日本語で記述する。

## 3. リポジトリ固有の境界制約

- **外部ランタイム依存ゼロの維持**: `dependencies` に外部パッケージを追加せず、Bun・Node 標準モジュールのみで実装する。
- **必要な構成のみ生成**: 選択したプロジェクト種別・言語・フレームワークに応じて必要なスクリプトと設定ファイルだけを生成し、不要なボイラープレートを混ぜない。
- **出力の安全性とビルド即時成立**: すべてのユーザー入力は `src/escape.ts` でフォーマット別にエスケープし、Tauri 構成は `src/tauriIcons.ts` による有効アイコン自動生成を含め生成直後からビルド・検証が通る状態を保つ。
- **共通規約との同期**: 生成される `AGENTS.md` / `README.md` / `README/DEVELOPMENT.md` / `README/CODING_STANDARDS.md` / `package.json` / `.github/workflows/` は、常に `../ankred-handler-one/standards/` の最新方針および `@ankred/toolkit-dev` の仕様に合わせる。

## 4. 検証ゲート（完了報告前に必須実行）

コードを変更したら、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

- 型・フォーマットチェック: `bun run check`
- ユニットテスト（生成マトリクス・エスケープ・バイナリ検証）: `bun test`

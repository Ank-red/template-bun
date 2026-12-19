# AGENTS.md — ANKRED Template Bun (`@ankred/template-bun`)

## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ `ankred-handler-one`（並列パス `../ankred-handler-one/`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: `../ankred-handler-one/COMMON_AGENTS.md`（ローカル並列配置時のみ参照）
- 共通コーディング規約: `../ankred-handler-one/standards/common.md`（ローカル並列配置時のみ参照）
- 適用スタック規約:
  - `../ankred-handler-one/standards/stack-bun-lib.md`（ローカル並列配置時のみ参照）

※横断的な仕様変更・共通化が必要な場合は、本リポジトリ内で完結させずに報告・相談すること。単体リポジトリのみを開いており `../ankred-handler-one/` が存在しない場合は、本ファイルと [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md) に従って作業すること。

## 2. ブランチ・PR 運用原則

- **`develop` 統合と完成後 `develop` → `prime` PR**: `prime` ブランチへの直接コミット／直接 push を禁止する。日常の開発・修正は作業ブランチ（例: `add/*`, `change/*`, `fix/*`, `remove/*`, `dev/*`）から `develop` ブランチへ集約し、全検証ゲート通過後に `origin/develop` へ push する。完成後に司令の指示を受けて `gh pr create --base prime --head develop` により `develop` → `prime` の Pull Request を発行する。
- **リリース処理と CI 一元化**: プレリリース・安定版を問わず、バージョンバンプ・リリース処理はすべて司令（人間）が実施する。検証・リリース・公開は単一の `.github/workflows/ci.yml` と `ank-dev ci-release` に集約する。

## 3. プロジェクト概要・固有ドキュメント

**ANKRED Template Bun (`@ankred/template-bun`)** は、ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust）を対話型ウィザードまたは CLI フラグで生成するテンプレートジェネレータ。

- 使い方・オプションリファレンス: [`README.md`](./README.md)
- 開発手順・ビルド・リリース運用: [`README/DEVELOPMENT.md`](./README/DEVELOPMENT.md)
- 固有コーディング規約: [`README/CODING_STANDARDS.md`](./README/CODING_STANDARDS.md)

## 4. リポジトリ固有の境界制約

- **外部ランタイム依存ゼロの維持**: `dependencies` に外部パッケージを追加せず、Bun・Node 標準モジュールのみで実装する。
- **必要な構成のみ生成**: 選択したプロジェクト種別・言語・フレームワークに応じて必要なスクリプトと設定ファイルだけを生成し、不要なボイラープレートを混ぜない。
- **出力の安全性とビルド即時成立**: すべてのユーザー入力は `src/escape.ts` でフォーマット別にエスケープし、Tauri 構成は `src/tauriIcons.ts` による有効アイコン自動生成を含め生成直後からビルド・検証が通る状態を保つ。
- **共通規約との同期**: 生成される `AGENTS.md` / `README.md` / `README/DEVELOPMENT.md` / `README/CODING_STANDARDS.md` / `package.json` / `.github/workflows/` は、常に `../ankred-handler-one/standards/` の最新方針および `@ankred/toolkit-dev` の仕様に合わせる。

## 5. 検証ゲート（完了報告前に必須実行）

コードを変更したら、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

- 型・フォーマットチェック: `bun run check`
- ユニットテスト（生成マトリクス・エスケープ・バイナリ検証）: `bun test`

## 6. コミット規約

コミットメッセージの先頭には次の 5 種の接頭辞のみを使用する（`README/CHANGELOG.md`・リリースノートの自動分類に使われる）。

| 接頭辞    | 用途                                                                                       | 履歴・リリースノート |
| :-------- | :----------------------------------------------------------------------------------------- | :------------------- |
| `Add:`    | 機能・テンプレート・オプションの追加                                                       | 掲載する             |
| `Change:` | 既存の仕様・出力・挙動の変更                                                               | 掲載する             |
| `Fix:`    | 不具合の修正                                                                               | 掲載する             |
| `Remove:` | 機能・設定・互換レイヤーの削除                                                             | 掲載する             |
| `Dev:`    | 利用者から見た挙動が変わらない変更（テスト・リファクタ・ドキュメント・CI・バージョン更新） | 掲載しない           |

- `Add:` / `Change:` / `Fix:` / `Remove:` の 1 行目には関数名・ファイル名・技術用語を書かず、使う人から見た変化を平易な日本語で書く。技術的な詳細は PR 本文に記載する。
- `Dev:` も後から `git log` で意図が分かる平易な日本語で書く。

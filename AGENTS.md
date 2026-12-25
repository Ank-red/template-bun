# AGENTS.md — ANKRED Template Bun (`@ankred/template-bun`)

## 1. 共通規約の参照

作業開始前に以下の共通規約を確認すること（ローカル並列配置時のみ参照。単体配置時は本ファイルに従う）。

- `../ankred-handler-one/README/agents.md`（ローカル並列配置時のみ参照）
- `../ankred-handler-one/README/common.md`（ローカル並列配置時のみ参照）

横断的な仕様変更・共通化が必要な場合は、独断で範囲を広げず開発者へ報告すること。

## 2. プロジェクト概要・構成

**ANKRED Template Bun (`@ankred/template-bun`)** は、ANKRED の新規プロジェクト（Web / Tauri v2 / Bun CLI・ライブラリ / Pure Rust クレート）を対話型ウィザードまたは CLI フラグで生成するスキャフォールドテンプレート（Public / `GPL-3.0-only`）。

| パス                       | 役割                                                                                              |
| :------------------------- | :------------------------------------------------------------------------------------------------ |
| `cli.ts`                   | 対話型ウィザードおよび非対話フラグ実行の CLI エントリーポイント（`ank-create` / `create-ankred`） |
| `index.ts`                 | ライブラリ利用向けの一括再エクスポート窓口                                                        |
| `src/types.ts`             | オプション型（`ScaffoldOptions`）・既定バージョン定数（`DEFAULT_VERSIONS`）・命名検証             |
| `src/escape.ts`            | フォーマット別文字列エスケープ（TOML / YAML / HTML / JS / Rust / 単一行正規化）                   |
| `src/tauriIcons.ts`        | Tauri v2 既定アイコン 6 種および PWA 仮画像の純粋バイナリ生成（`base64:` 形式）                   |
| `src/prompt.ts`            | CLI 引数パーサー・入力バリデーション・日本語対話ウィザード                                        |
| `src/generator.ts`         | `GeneratedFile[]` を副作用なしで組み立てる純粋オーケストレータ                                    |
| `src/writer.ts`            | 境界検証・シンボリックリンク拒否付き書き出し・`bun fmt`・`git init -b prime`・`bun install`       |
| `src/templates/*.ts`       | ドキュメント・Web / Tauri・PWA・配布サイト・Bun Lib・Rust Crate 生成テンプレート                  |
| `tests/*.test.ts`          | 全マトリクス生成・エスケープ・バイナリヘッダ・実書き出し検証テスト                                |
| `.github/workflows/ci.yml` | 検証・リリースを一元化する単一ワークフロー（`ank-dev ci-release`）                                |

## 3. リポジトリ固有の境界制約

- **外部ランタイム依存ゼロ**: `dependencies` に外部パッケージを追加せず、Bun・Node 標準モジュールのみで実装する。
- **純粋生成と副作用の分離**: `src/generator.ts`・`src/escape.ts`・`src/tauriIcons.ts`・`src/templates/*.ts` はファイルシステムへ直接書き込まず、`GeneratedFile[]` のみを返す。テキストは LF 改行＋末尾改行で正規化し、`base64:` バイナリペイロードは末尾改行を付けず保持する。
- **全入力エスケープと最小構成出力**: ユーザー由来値は必ず `src/escape.ts` でフォーマット別に安全化し、DOM 構築でも `innerHTML` を使用しない。選択されなかった機能（不要な `src-tauri/`・TS 依存・`pubkey` 未設定時の Updater 依存等）は出力せず、Tauri 構成は既定アイコン同梱で生成直後からビルド・検証が通る状態を保つ。
- **既定バージョン一元管理と共通規約同期**: テンプレートが参照する `@ankred/toolkit-dev` や主要パッケージのバージョンは `src/types.ts` の定数へ集約する。生成される `AGENTS.md`・`README.md`・`package.json`・`.github/workflows/ci.yml` は最新の共通規約（`../ankred-handler-one/README/*.md`）および `@ankred/toolkit-dev` の仕様に合わせる。

## 4. 検証コマンド

コード変更後は、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

- 型・未使用コード・フォーマットチェック: `bun run check`
- ユニットテスト: `bun test`

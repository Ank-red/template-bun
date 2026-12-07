# ANKRED Template Bun (`@ankred/template-bun`) — 開発ガイド

## 開発コマンド

```bash
bun install
bun run create -- --help  # CLI ヘルプ表示
bun run check             # 型チェック + 自動フォーマット
bun run check:ci          # 型チェック + フォーマット検証（書き込みなし）
bun test                  # 全スタック組み合わせ生成・エスケープ・バイナリ検証テスト
bun run context           # AI コンテキスト用 Markdown 出力
```

## ディレクトリ構成

| パス                            | 役割                                                                                   |
| :------------------------------ | :------------------------------------------------------------------------------------- |
| `cli.ts`                        | 対話型ウィザードおよび非対話フラグ実行の CLI エントリーポイント                        |
| `index.ts`                      | ライブラリ利用向けの一括再エクスポート窓口                                             |
| `tools/types.ts`                | オプション型（`ScaffoldOptions`）・バージョン定数・命名検証（Windows/Rust 予約語防御） |
| `tools/escape.ts`               | フォーマット別文字列エスケープ（TOML / YAML / HTML / JS / Rust）                       |
| `tools/tauriIcons.ts`           | Tauri v2 既定アイコン 6 種（PNG / ICO / ICNS）の純粋バイナリ生成                       |
| `tools/prompt.ts`               | CLI 引数パーサーおよび日本語対話ウィザード                                             |
| `tools/generator.ts`            | `GeneratedFile[]` を組み立てる純粋オーケストレータ                                     |
| `tools/writer.ts`               | 境界検証付きファイル書き出し・`git init -b prime`・`bun install`                       |
| `tools/templates/*.ts`          | ドキュメント・Web/Tauri フロントエンド・Tauri バックエンド・Bun Lib・Rust Crate 生成   |
| `tests/*.test.ts`               | 全マトリクス生成・エスケープ・Tauri アイコンヘッダ・実書き出しテスト                   |
| `.github/workflows/ci.yml`      | PR / `prime` 向け最小権限検証ワークフロー                                              |
| `.github/workflows/release.yml` | `prime` マージ時自動プレリリース統合ワークフロー                                       |

## リリース運用（PR 同梱バンプ ＆ 自動プレリリース）

1. 作業ブランチ上で実装・テスト完了後、`bun run release:pre -- --no-push` を実行してバージョン更新および `README/CHANGELOG.md` 更新コミットを PR に同梱します。
2. `gh pr create --base prime` で PR を提出し、CI（`bun run check:ci` / `bun test`）通過と承認後に `prime` へマージします。
3. `prime` へのマージ時に `.github/workflows/release.yml` が未タグの `-pre.*` バージョンを自動検知し、検証通過後に注釈付きタグ作成・push・GitHub Pre-release 公開まで自動完走します。

## 関連ドキュメント

- [エンドユーザー向けガイド](../README.md)
- [固有コーディング規約](./CODING_STANDARDS.md)
- [エージェント運用ルール](../AGENTS.md)
- [更新履歴](./CHANGELOG.md)

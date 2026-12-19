# ANKRED Template Bun (`@ankred/template-bun`) — 開発ガイド

## 開発コマンド

```bash
bun install
bun run create -- --help  # CLI ヘルプ表示
bun run check             # 型チェック + 自動フォーマット
bun test                  # 全スタック組み合わせ生成・エスケープ・バイナリ検証テスト
```

## ディレクトリ構成

| パス                       | 役割                                                                                   |
| :------------------------- | :------------------------------------------------------------------------------------- |
| `cli.ts`                   | 対話型ウィザードおよび非対話フラグ実行の CLI エントリーポイント                        |
| `index.ts`                 | ライブラリ利用向けの一括再エクスポート窓口                                             |
| `src/types.ts`             | オプション型（`ScaffoldOptions`）・バージョン定数・命名検証（Windows/Rust 予約語防御） |
| `src/escape.ts`            | フォーマット別文字列エスケープ（TOML / YAML / HTML / JS / Rust）                       |
| `src/tauriIcons.ts`        | Tauri v2 既定アイコン 6 種（PNG / ICO / ICNS）の純粋バイナリ生成                       |
| `src/prompt.ts`            | CLI 引数パーサーおよび日本語対話ウィザード                                             |
| `src/generator.ts`         | `GeneratedFile[]` を組み立てる純粋オーケストレータ                                     |
| `src/writer.ts`            | 境界検証付きファイル書き出し・`git init -b prime`・`bun install`                       |
| `src/templates/*.ts`       | ドキュメント・Web/Tauri フロントエンド・Tauri バックエンド・Bun Lib・Rust Crate 生成   |
| `tests/*.test.ts`          | 全マトリクス生成・エスケープ・Tauri アイコンヘッダ・実書き出しテスト                   |
| `.github/workflows/ci.yml` | 検証・リリースを一元化する単一ワークフロー（`ank-dev ci-release`）                     |

## リリース運用（`develop` 統合 → `prime` PR・単一 `ci.yml`）

1. 日常の開発・修正は `develop` ブランチへ統合し、`bun run check` / `bun test` を通過させてから `origin/develop` へ push します。
2. バージョン更新（`bun run release <patch|minor|major|pre>`）と `prime` へのリリース判断は司令（人間）が実施します。
3. `develop` → `prime` の PR がマージされると、単一の `.github/workflows/ci.yml` が検証後に未タグ版を自動検知し、注釈付きタグ作成・push・GitHub Release 公開（安定版のみ本番配備・レジストリ公開）までを一気通貫で実行します。

## 関連ドキュメント

- [エンドユーザー向けガイド](../README.md)
- [固有コーディング規約](./CODING_STANDARDS.md)
- [エージェント運用ルール](../AGENTS.md)
- [更新履歴](./CHANGELOG.md)

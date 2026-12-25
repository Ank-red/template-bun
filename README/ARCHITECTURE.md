# ARCHITECTURE — template-bun

> 本ドキュメントは `ank-architecture` により自動生成されます。手動追記は `<!-- manual:start -->` 〜 `<!-- manual:end -->` 内に記載してください。

## 1. 戦区サマリー & レイヤー別モジュール一覧

- 解析対象モジュール数: **17**
- 総行数: **5,530** 行
- 800 行超ファイル数: **0**
- doc 未記載の公開要素数: **0**

| レイヤー        | ファイル                        | 行数 | 要約                                                                               |
| :-------------- | :------------------------------ | ---: | :--------------------------------------------------------------------------------- |
| `root`          | `cli.ts`                        |  107 | ANKRED 対話型プロジェクトスキャフォールド CLI (`ank-create` / `create-ankred`)     |
| `root`          | `index.ts`                      |   44 | `@ankred/template-bun` スキャフォールド生成エンジンの公開エントリポイント          |
| `src`           | `src/escape.ts`                 |  162 | テンプレート生成向けのフォーマット別文字列エスケープユーティリティ（外部依存ゼロ） |
| `src`           | `src/generator.ts`              |   62 | 選択されたプロジェクト種別に応じて生成ファイル一式を統合するジェネレータ           |
| `src`           | `src/prompt.ts`                 |  659 | `ank-create` 対話プロンプト・CLI 引数パース・入力バリデーション                    |
| `src`           | `src/tauriIcons.ts`             |  339 | Tauri v2 既定アプリアイコン一式の純粋バイナリ生成（外部依存ゼロ）                  |
| `src/templates` | `src/templates/bunLib.ts`       |  296 | Bun ライブラリ／CLI パッケージ向けテンプレート生成                                 |
| `src/templates` | `src/templates/docs.ts`         |  503 | README / AGENTS.md / LICENSE / 開発規約ドキュメント群のテンプレート生成            |
| `src/templates` | `src/templates/downloadSite.ts` |  164 | デスクトップアプリ配布用静的ダウンロードページのテンプレート生成                   |
| `src/templates` | `src/templates/frontend.ts`     |  740 | SvelteKit / Vite + BeerCSS フロントエンドプロジェクトのテンプレート生成            |
| `src/templates` | `src/templates/frontendCi.ts`   |  178 | フロントエンド／デスクトップアプリ向け GitHub Actions CI ワークフロー生成          |
| `src/templates` | `src/templates/licenseGpl3.ts`  |  679 | GNU General Public License v3.0 (`GPL-3.0-only`) 全文テンプレート                  |
| `src/templates` | `src/templates/pwa.ts`          |  213 | PWA マニフェスト・Service Worker・アイコン生成テンプレート                         |
| `src/templates` | `src/templates/rustCrate.ts`    |  227 | Rust クレート（`Cargo.toml` / `lib.rs` / テスト構成）テンプレート生成              |
| `src/templates` | `src/templates/tauri.ts`        |  616 | Tauri v2 デスクトップアプリ（Rust 側・設定・能力定義）テンプレート生成             |
| `src`           | `src/types.ts`                  |  216 | プロジェクト種別                                                                   |
| `src`           | `src/writer.ts`                 |  325 | パストラバーサル防止・既存上書き保護付きの安全なファイル書き出しユーティリティ     |

## 2. モジュール依存関係図

ローカル import 解析に基づくモジュール依存グラフです。

```mermaid
flowchart LR
  n_cli_ts["cli.ts"]
  n_index_ts["index.ts"]
  n_src_escape_ts["src/escape.ts"]
  n_src_generator_ts["src/generator.ts"]
  n_src_prompt_ts["src/prompt.ts"]
  n_src_tauriIcons_ts["src/tauriIcons.ts"]
  n_src_templates_bunLib_ts["src/templates/bunLib.ts"]
  n_src_templates_docs_ts["src/templates/docs.ts"]
  n_src_templates_downloadSite_ts["src/templates/downloadSite.ts"]
  n_src_templates_frontend_ts["src/templates/frontend.ts"]
  n_src_templates_frontendCi_ts["src/templates/frontendCi.ts"]
  n_src_templates_licenseGpl3_ts["src/templates/licenseGpl3.ts"]
  n_src_templates_pwa_ts["src/templates/pwa.ts"]
  n_src_templates_rustCrate_ts["src/templates/rustCrate.ts"]
  n_src_templates_tauri_ts["src/templates/tauri.ts"]
  n_src_types_ts["src/types.ts"]
  n_src_writer_ts["src/writer.ts"]
  n_cli_ts --> n_src_generator_ts
  n_cli_ts --> n_src_prompt_ts
  n_cli_ts --> n_src_types_ts
  n_cli_ts --> n_src_writer_ts
  n_index_ts --> n_src_escape_ts
  n_index_ts --> n_src_generator_ts
  n_index_ts --> n_src_prompt_ts
  n_index_ts --> n_src_tauriIcons_ts
  n_index_ts --> n_src_types_ts
  n_index_ts --> n_src_writer_ts
  n_src_generator_ts --> n_src_templates_bunLib_ts
  n_src_generator_ts --> n_src_templates_docs_ts
  n_src_generator_ts --> n_src_templates_frontend_ts
  n_src_generator_ts --> n_src_templates_rustCrate_ts
  n_src_generator_ts --> n_src_templates_tauri_ts
  n_src_generator_ts --> n_src_types_ts
  n_src_prompt_ts --> n_src_escape_ts
  n_src_prompt_ts --> n_src_types_ts
  n_src_tauriIcons_ts --> n_src_types_ts
  n_src_templates_bunLib_ts --> n_src_escape_ts
  n_src_templates_bunLib_ts --> n_src_types_ts
  n_src_templates_docs_ts --> n_src_escape_ts
  n_src_templates_docs_ts --> n_src_templates_downloadSite_ts
  n_src_templates_docs_ts --> n_src_templates_licenseGpl3_ts
  n_src_templates_docs_ts --> n_src_templates_pwa_ts
  n_src_templates_docs_ts --> n_src_types_ts
  n_src_templates_downloadSite_ts --> n_src_escape_ts
  n_src_templates_downloadSite_ts --> n_src_types_ts
  n_src_templates_frontendCi_ts --> n_src_escape_ts
  n_src_templates_frontendCi_ts --> n_src_types_ts
  n_src_templates_frontend_ts --> n_src_escape_ts
  n_src_templates_frontend_ts --> n_src_templates_frontendCi_ts
  n_src_templates_frontend_ts --> n_src_templates_pwa_ts
  n_src_templates_frontend_ts --> n_src_types_ts
  n_src_templates_pwa_ts --> n_src_escape_ts
  n_src_templates_pwa_ts --> n_src_tauriIcons_ts
  n_src_templates_pwa_ts --> n_src_types_ts
  n_src_templates_rustCrate_ts --> n_src_escape_ts
  n_src_templates_rustCrate_ts --> n_src_types_ts
  n_src_templates_tauri_ts --> n_src_escape_ts
  n_src_templates_tauri_ts --> n_src_tauriIcons_ts
  n_src_templates_tauri_ts --> n_src_templates_downloadSite_ts
  n_src_templates_tauri_ts --> n_src_templates_frontend_ts
  n_src_templates_tauri_ts --> n_src_types_ts
  n_src_writer_ts --> n_src_escape_ts
  n_src_writer_ts --> n_src_types_ts
```

## 3. 公開型・Discriminated Union・Rust 型カタログ

| 種別        | 型名                   | ファイル                    | 説明                                                                |
| :---------- | :--------------------- | :-------------------------- | :------------------------------------------------------------------ |
| `interface` | `ParsedCliArgs`        | `src/prompt.ts`             | CLI 引数パース結果                                                  |
| `interface` | `AppRuntimeStatus`     | `src/templates/frontend.ts` | Tauri バックエンド（または非 Tauri ブラウザモック）が返すステータス |
| `interface` | `AppInfo`              | `src/templates/frontend.ts` | Web アプリおよび Tauri フロントエンド向けのファイル群を生成する     |
| `type`      | `ProjectType`          | `src/types.ts`              | プロジェクト種別                                                    |
| `type`      | `ScriptLanguage`       | `src/types.ts`              | スクリプト言語（Rust 単体以外）                                     |
| `type`      | `FrontendFramework`    | `src/types.ts`              | フロントエンドフレームワーク（Web / Tauri 時）                      |
| `type`      | `UiLibrary`            | `src/types.ts`              | UI フレームワーク（Web / Tauri 時）                                 |
| `type`      | `WebDeployTarget`      | `src/types.ts`              | Web アプリのデプロイ・CI 構成                                       |
| `interface` | `ScaffoldOptions`      | `src/types.ts`              | スキャフォールド生成オプション                                      |
| `interface` | `GeneratedFile`        | `src/types.ts`              | 生成される 1 ファイルの定義（副作用のない純粋データ）               |
| `interface` | `WriteScaffoldOptions` | `src/writer.ts`             | スキャフォールド書き出しオプション                                  |
| `interface` | `WriteScaffoldResult`  | `src/writer.ts`             | スキャフォールド書き出し結果                                        |

## 4. 公開関数・Tauri コマンド仕様一覧

| 種別       | シグネチャ                                                                                                                 | ファイル                        | 説明                                                                                                                                                                    |
| :--------- | :------------------------------------------------------------------------------------------------------------------------- | :------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `function` | `export function hasControlChars(value: string): boolean`                                                                  | `src/escape.ts`                 | 文字列に ASCII 制御文字（U+0000–U+001F / U+007F）が含まれているかを判定する                                                                                             |
| `function` | `export function escapeTomlString(value: string): string`                                                                  | `src/escape.ts`                 | TOML 基本文字列 (`"..."`) 内部向けにエスケープする（外側の引用符は含まない）                                                                                            |
| `function` | `export function escapeYamlDoubleQuoted(value: string): string`                                                            | `src/escape.ts`                 | JSON.stringify 準拠の安全な二重引用符 YAML スカラー文字列を返す（外側の `"` を含む）                                                                                    |
| `function` | `export function escapeHtml(value: string): string`                                                                        | `src/escape.ts`                 | HTML テキスト本文向けに `& < > " '` をエンティティ化する                                                                                                                |
| `function` | `export function escapeHtmlAttr(value: string): string`                                                                    | `src/escape.ts`                 | HTML 属性値向けに `& < > " '` および改行・制御文字を安全にエンティティ化する                                                                                            |
| `function` | `export function escapeJsString(value: string): string`                                                                    | `src/escape.ts`                 | JavaScript / TypeScript の文字列リテラルへ安全化する（外側の `"` を含む）                                                                                               |
| `function` | `export function escapeRustString(value: string): string`                                                                  | `src/escape.ts`                 | Rust 通常文字列リテラル (`"..."`) 内部向けにエスケープする（外側の引用符は含まない）                                                                                    |
| `function` | `export function sanitizeSingleLine(value: string): string`                                                                | `src/escape.ts`                 | Markdown 見出しや Rust ドキュメントコメント（`//!`）向けに改行・制御文字を単一行へ正規化する                                                                            |
| `function` | `export function generateScaffoldFiles( options: ScaffoldOptions, ): GeneratedFile[]`                                      | `src/generator.ts`              | `ScaffoldOptions` に応じて生成対象ファイル一覧を副作用なしで組み立てる                                                                                                  |
| `function` | `export function parseCliArgs(argv: readonly string[]): ParsedCliArgs`                                                     | `src/prompt.ts`                 | CLI 引数をパースして対象ディレクトリとオプション上書き値を抽出する                                                                                                      |
| `function` | `export function buildDefaultOptions( rawName: string, overrides: Partial<ScaffoldOptions> =`                              | `src/prompt.ts`                 | プロジェクト名と任意の上書き値から既定の `ScaffoldOptions` を構築する                                                                                                   |
| `function` | `export async function runInteractiveWizard( initial: ParsedCliArgs, ): Promise<`                                          | `src/prompt.ts`                 | 日本語の対話型ウィザードを実行し、出力先ディレクトリと確定済み `ScaffoldOptions` を返す                                                                                 |
| `function` | `export function encodeRgbaPng( width: number, height: number, rgba: Uint8Array, ): Buffer`                                | `src/tauriIcons.ts`             | RGBA ピクセル配列から有効な PNG バイナリをエンコードする                                                                                                                |
| `function` | `export function encodeIcoFromPng( png: Buffer, width: number, height: number, ): Buffer`                                  | `src/tauriIcons.ts`             | PNG バイナリを内包した Windows `icon.ico`（ICONDIR + ICONDIRENTRY + PNG）を構築する                                                                                     |
| `function` | `export function encodeIcnsFromPng128(png128: Buffer): Buffer`                                                             | `src/tauriIcons.ts`             | 128×128 PNG を `ic07` チャンクへ内包した macOS `icon.icns` を構築する                                                                                                   |
| `function` | `export function generateDefaultTauriIcons(): GeneratedFile[]`                                                             | `src/tauriIcons.ts`             | Tauri v2 プロジェクトの初期ビルドに必要な 6 種のアイコンファイルを生成する                                                                                              |
| `function` | `export function generateDefaultPwaImages(dir: string): GeneratedFile[]`                                                   | `src/tauriIcons.ts`             | Web App Manifest が参照する既定アイコン（192 / 512）とスクリーンショット（wide / narrow）を生成する                                                                     |
| `function` | `export function generateBunLibFiles(options: ScaffoldOptions): GeneratedFile[]`                                           | `src/templates/bunLib.ts`       | Bun CLI / ライブラリプロジェクト向けのファイル群を生成する                                                                                                              |
| `function` | `export function formatGreeting(target: string): string`                                                                   | `src/templates/bunLib.ts`       | Bun CLI / ライブラリプロジェクト向けのファイル群を生成する                                                                                                              |
| `function` | `export function formatGreeting(target)`                                                                                   | `src/templates/bunLib.ts`       | Bun CLI / ライブラリプロジェクト向けのファイル群を生成する                                                                                                              |
| `function` | `export function generateDocFiles(options: ScaffoldOptions): GeneratedFile[]`                                              | `src/templates/docs.ts`         | 共通ドキュメント（`AGENTS.md` / `README.md` / `README/DEVELOPMENT.md` / `README/CODING_STANDARDS.md` / `README/img/overview.svg` / `.gitignore` / `LICENSE`）を生成する |
| `function` | `export function hasDownloadSite(options: ScaffoldOptions): boolean`                                                       | `src/templates/downloadSite.ts` | 公式ダウンロードサイト（GitHub Pages）を生成する対象（Public な Tauri アプリ）かを判定する                                                                              |
| `function` | `export function downloadSiteHost(options: ScaffoldOptions): string`                                                       | `src/templates/downloadSite.ts` | ダウンロードサイトの公開ホスト名（`<repo>.ank.red`）                                                                                                                    |
| `function` | `export function generateDownloadSiteFiles( options: ScaffoldOptions, faviconSvg: string, ): GeneratedFile[]`              | `src/templates/downloadSite.ts` | Public な Tauri アプリ向けの公式ダウンロードサイト（`site/`）を生成する                                                                                                 |
| `function` | `export function isTauriRuntime(): boolean`                                                                                | `src/templates/frontend.ts`     | 現在の実行環境が Tauri デスクトップ WebView かどうかを判定する                                                                                                          |
| `function` | `export async function fetchAppStatus(): Promise<AppRuntimeStatus>`                                                        | `src/templates/frontend.ts`     | アプリステータスを取得する（非 Tauri ブラウザ検証時は安全なモックへフォールバック）                                                                                     |
| `function` | `export function isTauriRuntime()`                                                                                         | `src/templates/frontend.ts`     | 現在の実行環境が Tauri デスクトップ WebView かどうかを判定する                                                                                                          |
| `function` | `export async function fetchAppStatus()`                                                                                   | `src/templates/frontend.ts`     | アプリステータスを取得する（非 Tauri ブラウザ検証時は安全なモックへフォールバック）                                                                                     |
| `function` | `export function generateFrontendFiles( options: ScaffoldOptions, ): GeneratedFile[]`                                      | `src/templates/frontend.ts`     | Web アプリおよび Tauri フロントエンド向けのファイル群を生成する                                                                                                         |
| `function` | `export function getAppInfo(): AppInfo`                                                                                    | `src/templates/frontend.ts`     | アプリの基本メタ情報を返す                                                                                                                                              |
| `function` | `export function getAppInfo()`                                                                                             | `src/templates/frontend.ts`     | アプリの基本メタ情報を返す                                                                                                                                              |
| `function` | `export function generateWebCiFiles( options: ScaffoldOptions, distDir: string, ): GeneratedFile[]`                        | `src/templates/frontendCi.ts`   | Web プロジェクトの単一 CI・リリース・配備ワークフロー（`.github/workflows/ci.yml`）と                                                                                   |
| `function` | `export function isPwaProject(options: ScaffoldOptions): boolean`                                                          | `src/templates/pwa.ts`          | Web / PWA 標準 4 点セットの対象（Web アプリのみ）かを判定する                                                                                                           |
| `function` | `export function staticDir(_options?: ScaffoldOptions): string`                                                            | `src/templates/pwa.ts`          | 静的ファイルの配置先ディレクトリ（常に `public/`）                                                                                                                      |
| `function` | `export function buildWebManifest(options: ScaffoldOptions): string`                                                       | `src/templates/pwa.ts`          | Web App Manifest（`display_override`・`description`・wide / narrow スクリーンショット付き）を生成する                                                                   |
| `function` | `export function buildPwaHeadTags( options: ScaffoldOptions, indent: string, ): string`                                    | `src/templates/pwa.ts`          | PWA 用の `<head>` 要素（`viewport-fit=cover`・manifest・テーマ色・説明）を生成する                                                                                      |
| `function` | `export function buildViewTransitionHelper(isTs: boolean): string`                                                         | `src/templates/pwa.ts`          | View Transitions の安全な呼び出しヘルパー（非対応環境・動きを減らす設定では即時反映）                                                                                   |
| `function` | `export function runViewTransition(update: () => void \| Promise<void>): void`                                             | `src/templates/pwa.ts`          | View Transitions の安全な呼び出しヘルパー（非対応環境・動きを減らす設定では即時反映）                                                                                   |
| `function` | `export function runViewTransition(update)`                                                                                | `src/templates/pwa.ts`          | View Transitions の安全な呼び出しヘルパー（非対応環境・動きを減らす設定では即時反映）                                                                                   |
| `function` | `export function generatePwaFiles(options: ScaffoldOptions): GeneratedFile[]`                                              | `src/templates/pwa.ts`          | Web / PWA 標準 4 点セットの静的ファイル群（manifest・画像・共通 CSS・View Transitions ヘルパー）を生成する                                                              |
| `function` | `export function generateRustCrateFiles( options: ScaffoldOptions, ): GeneratedFile[]`                                     | `src/templates/rustCrate.ts`    | Pure Rust ライブラリクレート向けのファイル群を生成する                                                                                                                  |
| `function` | `export function buildLinuxDesktopEntry(options: ScaffoldOptions): string`                                                 | `src/templates/tauri.ts`        | Linux 向け `.desktop` エントリを生成する                                                                                                                                |
| `function` | `export function generateTauriFiles(options: ScaffoldOptions): GeneratedFile[]`                                            | `src/templates/tauri.ts`        | Tauri v2 バックエンド（`src-tauri/`）・既定アイコン・CI・統一リリースワークフローを生成する                                                                             |
| `function` | `export function normalizeProjectName(raw: string): string`                                                                | `src/types.ts`                  | 入力文字列をケバブケースの安全なプロジェクト名へ正規化し検証する                                                                                                        |
| `function` | `export function toAppTitle(name: string): string`                                                                         | `src/types.ts`                  | ケバブケースのプロジェクト名から人間向けのタイトル文字列を生成する                                                                                                      |
| `function` | `export function toRustCrateIdent(name: string): string`                                                                   | `src/types.ts`                  | ケバブケースのプロジェクト名から Rust クレート識別子（スネークケース）を生成する                                                                                        |
| `function` | `export async function writeScaffold( targetDir: string, files: readonly GeneratedFile[], options: WriteScaffoldOptions =` | `src/writer.ts`                 | 生成済みファイル配列を出力先ディレクトリへ書き出し、必要な初期セットアップを実行する                                                                                    |

## 5. 品質メトリクス

### 800 行超ファイル警告

- なし（全モジュールが 800 行以下です）

### doc 未記載の公開要素

- なし（全公開要素に doc コメントが記載されています）

<!-- manual:start -->
<!-- ここにリポジトリ固有の設計メモや運用図を追記できます（再生成時に保持されます） -->
<!-- manual:end -->

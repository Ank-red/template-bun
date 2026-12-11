import { escapeHtml, sanitizeSingleLine } from "../escape.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { downloadSiteHost, hasDownloadSite } from "./downloadSite.ts";
import { GPL3_LICENSE_TEXT } from "./licenseGpl3.ts";
import { isPwaProject, staticDir } from "./pwa.ts";

/** 非公開プロプライエタリ（`UNLICENSED`）リポジトリ向けライセンス文面 */
export const PROPRIETARY_LICENSE_TEXT = `Copyright (c) ANKRED. All Rights Reserved.
Proprietary and confidential. Unauthorized copying, distribution, or modification of this repository, via any medium, is strictly prohibited.
`;

function buildStackRefs(options: ScaffoldOptions): string[] {
  const refs: string[] = [];
  if (options.projectType === "web" || options.projectType === "tauri") {
    refs.push(
      "  - `../ankred-handler-one/standards/stack-svelte-ts.md`（ローカル並列配置時のみ参照）",
    );
  }
  if (options.projectType === "tauri") {
    refs.push(
      "  - `../ankred-handler-one/standards/stack-rust-tauri.md`（ローカル並列配置時のみ参照）",
    );
  }
  if (options.projectType === "rust-crate") {
    refs.push(
      "  - `../ankred-handler-one/standards/stack-rust-tauri.md`（1. Rust 共通規約、ローカル並列配置時のみ参照）",
    );
  }
  if (options.projectType === "bun-lib") {
    refs.push(
      "  - `../ankred-handler-one/standards/stack-bun-lib.md`（ローカル並列配置時のみ参照）",
    );
  }
  return refs;
}

function buildVerificationGates(options: ScaffoldOptions): string[] {
  switch (options.projectType) {
    case "web":
      return [
        "- 型・構文・フォーマットチェック: `bun run check`（CI 同等検証: `bun run check:ci`）",
        "- ユニットテスト（テストがある場合）: `bun test`",
        "- 本番ビルド確認: `bun run build`",
        "- UI 実測検証（UI 変更時）: `chrome-devtools` MCP で実描画・レイアウト崩れ（PC 1280px / モバイル 390px）・コンソールエラーゼロを確認",
      ];
    case "tauri":
      return [
        "- フロントエンド: `bun run check`（CI 同等検証: `bun run check:ci`）・`bun test`（テストがある場合）・`bun run build`",
        "- バックエンド（`src-tauri/`）: `cargo fmt --check` / `cargo clippy -- -D warnings` / `cargo test`",
        "- UI 実測検証（UI 変更時）: 非 Tauri ブラウザモック環境で `chrome-devtools` MCP による実描画・レイアウト崩れ・コンソールエラーゼロを確認",
      ];
    case "bun-lib":
      return [
        "- 型・フォーマットチェック: `bun run check`（CI 同等検証: `bun run check:ci`）",
        "- ユニットテスト: `bun test`",
      ];
    case "rust-crate":
      return [
        "- フォーマット確認: `cargo fmt --check`",
        "- Lint 検証: `cargo clippy --all-targets -- -D warnings`",
        "- テスト: `cargo test`",
      ];
  }
}

function escapeMarkdownText(value: string): string {
  return escapeHtml(sanitizeSingleLine(value));
}

function escapeMarkdownAlt(value: string): string {
  return escapeMarkdownText(value).replace(/[[\]]/g, "");
}

function buildAgentsMd(options: ScaffoldOptions): string {
  const safeTitle = escapeMarkdownText(options.appTitle);
  const safeDesc = escapeMarkdownText(options.description);
  const stackRefs = buildStackRefs(options);
  const gates = buildVerificationGates(options);
  const isUnlicensed = options.license === "UNLICENSED";

  const commonSection = options.useCommonDocs
    ? `## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ \`ankred-handler-one\`（並列パス \`../ankred-handler-one/\`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: \`../ankred-handler-one/COMMON_AGENTS.md\`（ローカル並列配置時のみ参照）
- 共通コーディング規約: \`../ankred-handler-one/standards/common.md\`（ローカル並列配置時のみ参照）
- 適用スタック規約:
${stackRefs.join("\n")}

※横断的な仕様変更・共通化が必要な場合は、本リポジトリ内で完結させずに報告・相談すること。単体リポジトリのみを開いており \`../ankred-handler-one/\` が存在しない場合は、本ファイルと [\`README/CODING_STANDARDS.md\`](./README/CODING_STANDARDS.md) に従って作業すること。`
    : `## 1. 開発・行動ルール

- 外部の Linter / Formatter（ESLint / Biome / Prettier 等）を勝手に導入しない。
- 型チェックを緩めたり、\`any\` への逃避を行わない。
- 応答・実装計画・コードコメント・コミットメッセージは日本語で行う。`;

  const privateGuard = isUnlicensed
    ? `\n- **非公開リポジトリ安全弁（\`UNLICENSED\`）**: リモートへ push する直前に必ず \`gh repo view ${sanitizeSingleLine(options.githubOwner)}/${sanitizeSingleLine(options.name)} --json isPrivate,visibility\` で **Private** であることを確認し、万一 Public だった場合は即時中止すること。`
    : "";

  return `# AGENTS.md — ${safeTitle}

${commonSection}

## 2. ブランチ・PR 運用原則

- **1 変更 1 ブランチ 1 PR**: \`prime\` ブランチへの直接コミット／直接 push を禁止し、目的別の作業ブランチ（\`feat/*\`, \`fix/*\`, \`sec/*\`, \`docs/*\`）から \`gh pr create --base prime\` で Pull Request を提出する。
- **PR 同梱プレリリース**: プレリリース更新時は作業ブランチ上で \`bun run release:pre -- --no-push\` によりバージョン更新コミットを同梱し、\`prime\` マージ後に CI で自動タグ付け・Pre-release 公開を行う。${privateGuard}

## 3. プロジェクト概要・固有ドキュメント

**${safeTitle}** — ${safeDesc}

- エンドユーザー向け概要・使い方: [\`README.md\`](./README.md)
- 開発手順・ビルド・リリース運用: [\`README/DEVELOPMENT.md\`](./README/DEVELOPMENT.md)
- 固有コーディング規約: [\`README/CODING_STANDARDS.md\`](./README/CODING_STANDARDS.md)

## 4. 検証ゲート（完了報告前に必須実行）

コードを変更したら、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

${gates.join("\n")}

## 5. コミット規約

${COMMIT_RULES_MD}
`;
}

/** 生成する AGENTS.md に記載する 5 種のコミット規約 */
export const COMMIT_RULES_MD = `コミットメッセージの先頭には次の 5 種の接頭辞のみを使用する（\`README/CHANGELOG.md\`・リリースノート・アプリ内更新履歴の自動分類に使われる）。

| 接頭辞     | 用途                                                                                         | 履歴・リリースノート |
| :--------- | :------------------------------------------------------------------------------------------- | :------------------- |
| \`Add:\`    | 機能・画面・オプションの追加                                                                 | 掲載する             |
| \`Change:\` | 既存の仕様・表示・挙動の変更                                                                 | 掲載する             |
| \`Fix:\`    | 不具合の修正                                                                                 | 掲載する             |
| \`Remove:\` | 機能・設定の削除                                                                             | 掲載する             |
| \`Dev:\`    | 使う人から見た挙動が変わらない変更（テスト・リファクタ・ドキュメント・CI・バージョン更新） | 掲載しない           |

- \`Add:\` / \`Change:\` / \`Fix:\` / \`Remove:\` の 1 行目には関数名・ファイル名・技術用語を書かず、使う人から見た変化を平易な日本語で書く。技術的な詳細は PR 本文に記載する。
- \`Dev:\` も後から \`git log\` で意図が分かる平易な日本語で書く。`;

function buildClaudeMd(options: ScaffoldOptions): string {
  const isRust = options.projectType === "rust-crate";
  const runtimeRule = isRust
    ? "- **ツールチェーン**: Rust は `cargo`、補助スクリプトは `bun` を使用する（`npm` / `npx` / `pnpm` / `yarn` は使用しない）。"
    : "- **ランタイム**: `bun` に統一する（`npm` / `npx` / `pnpm` / `yarn` は使用しない）。";
  return `# CLAUDE.md

このリポジトリの作業規約の正本は [\`AGENTS.md\`](./AGENTS.md) です。作業開始前に必ず参照してください。本ファイルと \`AGENTS.md\` の内容が食い違う場合は \`AGENTS.md\` を優先します。

## 最小必須ルール

${runtimeRule}
- **ブランチ**: デフォルトブランチは \`prime\`。\`prime\` への直接コミット・直接 push はせず、1 変更・1 ブランチ・1 PR（\`gh pr create --base prime\`）で進める。
- **コミット**: 接頭辞は \`Add:\` / \`Change:\` / \`Fix:\` / \`Remove:\` / \`Dev:\` の 5 種のみ。前 4 種の 1 行目は関数名・ファイル名・技術用語を書かず、使う人から見た変化を平易な日本語で書く（使う人から見た挙動が変わらない変更は \`Dev:\`）。
- **検証**: PR 前に \`AGENTS.md\` の検証ゲートをエラー・警告ゼロで通過させる。
`;
}

function buildCodingStandardsMd(options: ScaffoldOptions): string {
  const safeTitle = escapeMarkdownText(options.appTitle);
  const stackRefs = buildStackRefs(options)
    .map((line) => line.replace(/^ {2}/, ""))
    .join("\n");

  const commonHeader = options.useCommonDocs
    ? `## 適用する共通規約

共通の運用ルールおよび各技術スタックの基本原則は、以下を参照してください：

- 全プロジェクト共通規約: \`../ankred-handler-one/standards/common.md\`（ローカル並列配置時のみ参照）
${stackRefs}

---`
    : "";

  let dirSection = "";
  if (options.projectType === "web" || options.projectType === "tauri") {
    const ext = options.language;
    const extraTauri =
      options.projectType === "tauri"
        ? `\n### バックエンド（\`src-tauri/src/\`）\n\n- \`commands/\`: \`#[tauri::command]\` の薄い窓口。\n- \`services/\`: 実処理モジュール群。\n- \`models/\`: フロント連携用 DTO（\`#[serde(rename_all = "camelCase")]\`）。\n- \`error.rs\`: アプリ共通エラー型（\`thiserror\`）。\n`
        : "";
    dirSection = `## 1. ディレクトリ構成と責務（${safeTitle} 固有）

### フロントエンド（\`src/\`）

- \`src/core/\`: ドメイン型定義および UI 非依存の純粋なサービス処理（\`.${ext}\`）。
- \`src/states/\`: 画面状態・イベントハンドラ（Svelte 採用時は \`.svelte.${ext}\`）。
- \`src/components/\`: 複数画面で再利用する汎用 UI パーツ。
- \`src/views/\`: 画面単位のコンポーネント。
${extraTauri}`;
  } else if (options.projectType === "bun-lib") {
    const ext = options.language;
    dirSection = `## 1. ディレクトリ構成と責務（${safeTitle} 固有）

- \`cli.${ext}\`: CLI エントリーポイント。
- \`index.${ext}\`: ライブラリ公開窓口。
- \`tools/\`: 機能単位のコアモジュール群。
- \`tests/\`: Bun 内蔵テスト（\`bun test\`）。`;
  } else {
    dirSection = `## 1. ディレクトリ構成と責務（${safeTitle} 固有）

- \`src/lib.rs\`: クレート公開 API およびエラー型定義。
- ライブラリクレートのため \`Cargo.lock\` は \`.gitignore\` 対象とする。`;
  }

  return `# ${safeTitle} 固有コーディング規約

本プロジェクトに固有のディレクトリ構成と設計ルールを定めます。

${commonHeader}

${dirSection}
`;
}

function buildOverviewSvg(options: ScaffoldOptions): string {
  const safeTitle = escapeHtml(sanitizeSingleLine(options.appTitle));
  const safeDesc = escapeHtml(sanitizeSingleLine(options.description));

  const stackSubtitle = (() => {
    switch (options.projectType) {
      case "web":
        return "Web Application / Vite";
      case "tauri":
        return "Tauri v2 Desktop Application";
      case "bun-lib":
        return "Bun CLI &amp; Library";
      case "rust-crate":
        return "Pure Rust Library Crate";
    }
  })();

  const licenseBadge =
    options.license === "UNLICENSED"
      ? "UNLICENSED (Private)"
      : escapeHtml(sanitizeSingleLine(options.license));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 220" width="800" height="220" role="img" aria-label="${safeTitle} Overview">
  <rect width="800" height="220" rx="16" fill="#111318" />
  <rect x="24" y="24" width="752" height="172" rx="12" fill="#1e222b" stroke="#991b1b" stroke-width="2" />
  <text x="400" y="84" fill="#f87171" font-family="sans-serif" font-size="24" font-weight="700" text-anchor="middle">${safeTitle}</text>
  <text x="400" y="120" fill="#e5e7eb" font-family="sans-serif" font-size="14" text-anchor="middle">${safeDesc}</text>
  <text x="400" y="156" fill="#9ca3af" font-family="sans-serif" font-size="12" text-anchor="middle">${stackSubtitle} / ${licenseBadge}</text>
</svg>
`;
}

function buildReadmeMd(options: ScaffoldOptions): string {
  const safeTitle = escapeMarkdownText(options.appTitle);
  const safeAltTitle = escapeMarkdownAlt(options.appTitle);
  const safeDesc = escapeMarkdownText(options.description);
  const safeLicenseInline = sanitizeSingleLine(options.license)
    .replace(/`/g, "'")
    .replace(/[<>]/g, "");

  let usageSection = "";
  if (options.projectType === "web") {
    usageSection = `## 使い方

1. ブラウザでアプリを開くと、トップ画面とアプリ内蔵の使い方ガイドが表示されます。
2. 画面上のコントロールから操作を試すことができます。
3. 本ファイル（\`README.md\`）を編集すると、ビルド時にアプリ内の「使い方ガイド」へ安全に自動反映されます。`;
  } else if (options.projectType === "tauri") {
    usageSection = `## 使い方

1. インストーラーまたは実行ファイルから **${safeTitle}** を起動します。
2. デスクトップ実行時はネイティブバックエンドと連携し、ブラウザ単体検証時は安全なモックフォールバックで動作します。
3. 本ファイル（\`README.md\`）を編集すると、ビルド時にアプリ内の「使い方ガイド」へ安全に自動反映されます。`;
  } else if (options.projectType === "bun-lib") {
    usageSection = `## 使い方

\`\`\`bash
# CLI として実行
bun run ./cli.${options.language}
\`\`\`

ライブラリとして利用する場合は、\`index.${options.language}\` から公開関数をインポートしてください。`;
  } else {
    usageSection = `## 使い方

\`Cargo.toml\` に依存クレートとして追加し、公開 API（\`format_greeting\` 等）をインポートして利用します。`;
  }

  let licenseBlock = "";
  if (options.license === "UNLICENSED") {
    licenseBlock = `Copyright (c) ANKRED. All Rights Reserved.
本プロジェクトは非公開プロプライエタリソフトウェア（\`UNLICENSED\` / [\`LICENSE\`](./LICENSE)）です。無断での複製・再配布・改変・公開を固く禁じます。`;
  } else if (options.license === "GPL-3.0-only") {
    licenseBlock = `本プロジェクトは [GNU General Public License v3.0 (\`GPL-3.0-only\`)](./LICENSE) の下で公開されています。

Copyleft 🄯 ANKRED All Rights Reversed.`;
  } else {
    licenseBlock = `\`${safeLicenseInline}\``;
  }

  return `# ${safeTitle}

![${safeAltTitle} 概要](./README/img/overview.svg)

${safeDesc}

${usageSection}

## 開発者向けドキュメント

ビルド手順・開発コマンド・ディレクトリ構成・リリース運用については、以下の開発者向けドキュメントを参照してください：

- [開発ガイド](./README/DEVELOPMENT.md)
- [固有コーディング規約](./README/CODING_STANDARDS.md)
- [エージェント運用ルール](./AGENTS.md)

## ライセンス

${licenseBlock}

---

ANKRED — "Creative be FREE"
`;
}

function buildDevelopmentMd(options: ScaffoldOptions): string {
  const safeTitle = escapeMarkdownText(options.appTitle);

  let commands = "";
  let dirSummary = "";
  if (options.projectType === "web") {
    commands = `\`\`\`bash
bun install
bun run dev       # 開発サーバー起動 (bun --bun vite)
bun run check     # 型・構文・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun run build     # 本番ビルド
bun run preview   # ビルド成果物のローカル確認
\`\`\``;
    dirSummary = `- \`src/\`: アプリ本体（\`core/\`, \`states/\`, コンポーネント等）
- \`README.md\`: エンドユーザー向けガイド（ビルド時に \`__APP_README_HTML__\` として内蔵）
- \`README/img/\`: ガイド用画像アセット
- \`.github/workflows/ci.yml\`: PR / \`prime\` 向け検証 CI`;
  } else if (options.projectType === "tauri") {
    commands = `\`\`\`bash
bun install
bun tauri dev     # デスクトップアプリ開発起動
bun run dev       # フロントエンド単体（ブラウザモック検証用）
bun run check     # フロントエンド型・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun run build     # フロントエンド本番ビルド
bun tauri build   # デスクトップアプリリリースビルド

# Rust 検証 (src-tauri/)
cargo fmt --check
cargo clippy -- -D warnings
cargo test
\`\`\``;
    dirSummary = `- \`src/\`: フロントエンド UI および \`src/core/tauriCompat.${options.language}\`（非 Tauri モックフォールバック）
- \`src-tauri/\`: Tauri v2 Rust バックエンド（\`commands/\`, \`services/\`, \`models/\`, \`icons/\`）
- \`README.md\`: エンドユーザー向けガイド（ビルド時に \`__APP_README_HTML__\` として内蔵）
- \`.github/workflows/ci.yml\`, \`release.yml\`: PR 検証 CI ＆ 自動プレリリース統合ワークフロー`;
  } else if (options.projectType === "bun-lib") {
    commands = `\`\`\`bash
bun install
bun run check     # 型・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun test          # ユニットテスト実行
\`\`\``;
    dirSummary = `- \`cli.${options.language}\`: CLI エントリーポイント
- \`index.${options.language}\`: ライブラリ公開窓口
- \`tools/\`: コア実装モジュール
- \`tests/\`: Bun 内蔵テスト`;
  } else {
    commands = `\`\`\`bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
\`\`\``;
    dirSummary = `- \`src/lib.rs\`: クレート公開 API およびエラー型
- \`toolkit-dev.config.json\`: リリース履歴設定
- \`.github/workflows/ci.yml\`, \`release.yml\`: PR 検証 CI ＆ 自動プレリリース統合ワークフロー`;
  }

  const releaseGuide =
    options.projectType === "rust-crate"
      ? `プレリリース更新時は作業ブランチ上で \`Cargo.toml\` のバージョンを更新（または \`bun run ../toolkit-dev/tools/release.ts pre --no-push\`）して PR を作成します。\`prime\` へマージされると \`.github/workflows/release.yml\` が未タグの \`-pre.*\` を自動検知して注釈付きタグ作成・GitHub Pre-release 公開を行います。`
      : `プレリリース更新時は作業ブランチ上で \`bun run release:pre -- --no-push\` を実行してバージョン更新コミットを PR に同梱します。\`prime\` へマージされると、リリースワークフローが未タグの \`-pre.*\` を自動検知して検証・タグ作成・GitHub Pre-release 公開を行います。`;

  const extraSections: string[] = [];
  if (isPwaProject(options)) {
    const dir = staticDir(options);
    extraSections.push(`## Web / PWA 標準 4 点セット

- **セーフエリア**: \`viewport-fit=cover\` と \`src/pwa.css\` の \`env(safe-area-inset-*)\` で画面端の余白を確保します。
- **ウィンドウ コントロール オーバーレイ**: \`${dir}/manifest.webmanifest\` の \`display_override\` と \`env(titlebar-area-height)\` でタイトルバー領域と重ならないようにします。
- **View Transitions**: \`src/core/viewTransition.${options.language}\` の \`runViewTransition\` で画面を切り替えます（非対応環境・動きを減らす設定では即時切替）。
- **リッチインストール UI**: manifest の \`description\` と \`screenshots\`（wide / narrow）を表示します。\`${dir}/pwa/screenshot-wide.png\`（1280×720）と \`${dir}/pwa/screenshot-narrow.png\`（720×1280）は仮画像のため、実際の画面のスクリーンショットへ差し替えてください。`);
  }
  if (
    options.projectType === "web" &&
    options.webDeploy === "cloudflare-pages"
  ) {
    extraSections.push(`## 配備（Cloudflare Pages）

\`.github/workflows/deploy.yml\` が次のとおり配備します（本番へは安定版のみ反映）。

| 契機                                   | 配備先                         |
| :------------------------------------- | :----------------------------- |
| \`prime\` への push（PR マージ）           | プレビュー（\`--branch=preview\`） |
| 安定版タグ \`vX.Y.Z\` の push             | 本番（\`--branch=prime\`）         |
| 手動実行（\`workflow_dispatch\`）         | 選択した配備先（本番は安定版タグ選択時のみ） |

初回のみ手動で設定してください。

- Cloudflare Pages にプロジェクト \`${sanitizeSingleLine(options.name)}\` を作成し、本番ブランチを \`prime\` にする
- GitHub リポジトリの Secrets に \`CLOUDFLARE_API_TOKEN\` と \`CLOUDFLARE_ACCOUNT_ID\` を登録する
- セキュリティヘッダーは \`${staticDir(options)}/_headers\` で設定します`);
  }
  if (hasDownloadSite(options)) {
    extraSections.push(`## 公式ダウンロードサイト（GitHub Pages）

\`site/\` の静的ページを \`https://${downloadSiteHost(options)}/\` で公開します。安定版タグ \`vX.Y.Z\` のリリースワークフローが成功したときに \`.github/workflows/deploy-site.yml\` が配備します（手動実行も可）。

初回のみ手動で設定してください。

- リポジトリの Settings → Pages で Source を「GitHub Actions」にする
- DNS に \`${downloadSiteHost(options)}\` の CNAME（\`${sanitizeSingleLine(options.githubOwner).toLowerCase()}.github.io\`）を登録する

Linux 版の実行ファイル名・アイコン名は英字のプロジェクト名（\`${sanitizeSingleLine(options.name)}\`）に固定し、メニュー表示名は \`src-tauri/linux/${sanitizeSingleLine(options.name)}.desktop\` の \`Name\` で設定します。`);
  }

  return `# ${safeTitle} — 開発ガイド

## 開発コマンド

${commands}

## ディレクトリ構成

${dirSummary}

## リリース運用

${releaseGuide}
${extraSections.map((section) => `\n${section}\n`).join("")}
## 関連ドキュメント

- [エンドユーザー向け README](../README.md)
- [固有コーディング規約](./CODING_STANDARDS.md)
- [エージェント運用ルール](../AGENTS.md)
`;
}

function buildGitignore(options: ScaffoldOptions): string {
  if (options.projectType === "rust-crate") {
    return `/target
Cargo.lock
.worktrees/
.dev.vars
.dev.vars.*
!.dev.vars.example
context*.md
.DS_Store
`;
  }

  const lines = ["node_modules", "dist", "out"];
  if (options.framework === "sveltekit") {
    lines.push("/build", "/.svelte-kit");
  }
  if (options.projectType === "web" || options.projectType === "tauri") {
    lines.push(".svelte-check");
  }
  lines.push(
    ".worktrees/",
    "*.local",
    "*.log",
    ".env",
    ".env.*",
    "!.env.example",
    ".dev.vars",
    ".dev.vars.*",
    "!.dev.vars.example",
    "context*.md",
    ".DS_Store",
    ".idea",
    ".vscode/*",
    "!.vscode/extensions.json",
  );
  return `${lines.join("\n")}\n`;
}

/**
 * 共通ドキュメント（`AGENTS.md` / `CLAUDE.md` / `README.md` / `README/DEVELOPMENT.md` / `README/CODING_STANDARDS.md` / `README/img/overview.svg` / `.gitignore` / `LICENSE`）を生成する
 */
export function generateDocFiles(options: ScaffoldOptions): GeneratedFile[] {
  const files: GeneratedFile[] = [
    { path: ".gitignore", content: buildGitignore(options) },
    { path: "AGENTS.md", content: buildAgentsMd(options) },
    { path: "CLAUDE.md", content: buildClaudeMd(options) },
    { path: "README.md", content: buildReadmeMd(options) },
    { path: "README/DEVELOPMENT.md", content: buildDevelopmentMd(options) },
    {
      path: "README/CODING_STANDARDS.md",
      content: buildCodingStandardsMd(options),
    },
    { path: "README/img/overview.svg", content: buildOverviewSvg(options) },
  ];

  if (options.license === "GPL-3.0-only") {
    files.push({ path: "LICENSE", content: GPL3_LICENSE_TEXT });
  } else if (options.license === "UNLICENSED") {
    files.push({ path: "LICENSE", content: PROPRIETARY_LICENSE_TEXT });
  }

  return files;
}

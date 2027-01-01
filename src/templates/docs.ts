/** README / AGENTS.md / LICENSE ドキュメント群のテンプレート生成 */
import { escapeHtml, sanitizeSingleLine } from "../escape.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { downloadSiteHost, hasDownloadSite } from "./downloadSite.ts";
import { GPL3_LICENSE_TEXT } from "./licenseGpl3.ts";
import { MPL2_LICENSE_TEXT } from "./licenseMpl2.ts";
import { isPwaProject, staticDir } from "./pwa.ts";

/** 非公開プロプライエタリ（`UNLICENSED`）リポジトリ向けライセンス文面 */
export const PROPRIETARY_LICENSE_TEXT = `Copyright (c) ANKRED. All Rights Reserved.
Proprietary and confidential. Unauthorized copying, distribution, or modification of this repository, via any medium, is strictly prohibited.
`;

function buildCommonDocRefs(options: ScaffoldOptions): string[] {
  const refs = [
    "- `../ankred-handler-one/README/agents.md`（ローカル並列配置時のみ参照）",
    "- `../ankred-handler-one/README/common.md`（ローカル並列配置時のみ参照）",
  ];
  if (options.projectType === "web" || options.projectType === "tauri") {
    refs.push(
      "- `../ankred-handler-one/README/web-svelte.md`（ローカル並列配置時のみ参照）",
    );
  }
  if (options.projectType === "tauri" || options.projectType === "rust-crate") {
    refs.push(
      "- `../ankred-handler-one/README/rust-tauri.md`（ローカル並列配置時のみ参照）",
    );
  }
  return refs;
}

function buildDirectorySummary(options: ScaffoldOptions): string {
  if (options.projectType === "web") {
    const ext = options.language;
    return `- \`src/main.${ext}\`・\`src/App.svelte\`・\`src/app.css\`・\`src/app.d.ts\`: エントリ・シェル・スタイル・グローバル型宣言
- \`src/views/\`: 画面層（親画面は \`View\` 接尾辞なしの \`<Screen>.svelte\`、専用サブ部品は \`<Screen><Part>.svelte\`）
- \`src/components/\`: 2 画面以上で再利用する汎用 UI 部品（\`Bar*\`・\`Dialog*\`・\`Drawer*\`・\`Field*\` 等）
- \`src/states/\`: Svelte 5 Runes を用いる画面状態（\`<domain>State.svelte.${ext}\`）
- \`src/core/\`: ドメイン型定義（\`types.${ext}\`）および UI 非依存の純粋ロジック
- \`README.md\`・\`README/img/\`: 使う人向けガイド（ビルド時に \`__APP_README_HTML__\` として内蔵）と画像アセット
- \`.github/workflows/ci.yml\`: 検証・リリース・配備を一元化する単一ワークフロー`;
  }
  if (options.projectType === "tauri") {
    const ext = options.language;
    return `- \`src/\`: フロントエンド UI（\`views/\`・\`components/\`・\`states/\`・\`core/\`）および \`src/core/tauriCompat.${ext}\`（非 Tauri モックフォールバック）
- \`src-tauri/src/\`: Tauri v2 Rust バックエンド（\`commands/\` 薄い窓口・\`services/\` 実処理・\`models/\` DTO・\`error.rs\` 共通エラー型）
- \`README.md\`・\`README/img/\`: 使う人向けガイド（ビルド時に \`__APP_README_HTML__\` として内蔵）と画像アセット
- \`.github/workflows/ci.yml\`: 検証・リリース・配布を一元化する単一ワークフロー`;
  }
  if (options.projectType === "bun-lib") {
    const ext = options.language;
    return `- \`cli.${ext}\`: CLI エントリーポイント
- \`index.${ext}\`: ライブラリ公開窓口
- \`src/\`: 機能単位のコア実装モジュール群
- \`tests/\`: Bun 内蔵テスト（\`bun test\`）
- \`.github/workflows/ci.yml\`: 検証・リリース・公開を一元化する単一ワークフロー`;
  }
  return `- \`src/lib.rs\`: クレート公開 API およびエラー型定義
- \`toolkit-dev.config.json\`: リリース履歴設定
- \`.github/workflows/ci.yml\`: 検証・リリース・公開を一元化する単一ワークフロー
- ライブラリクレートのため \`Cargo.lock\` は \`.gitignore\` 対象とする`;
}

function buildVerificationGates(options: ScaffoldOptions): string[] {
  switch (options.projectType) {
    case "web":
      return [
        "- 整形・ARCHITECTURE.md 自動更新: `bun run fmt`",
        "- 型・構文・リンター・規約・フォーマットチェック: `bun run check`",
        "- ユニットテスト（テストがある場合）: `bun test`",
        "- 本番ビルド確認: `bun run build`",
        "- UI 実測検証（UI 変更時）: `chrome-devtools` MCP で実描画・レイアウト崩れ（PC 1280px / モバイル 390px）・コンソールエラーゼロを確認",
      ];
    case "tauri":
      return [
        "- 整形・ARCHITECTURE.md 自動更新: `bun run fmt`",
        "- フロントエンド・Rust 統合チェック: `bun run check`・`bun test`（テストがある場合）・`bun run build`",
        "- バックエンド単体テスト（`src-tauri/`）: `cargo test --manifest-path src-tauri/Cargo.toml`",
        "- UI 実測検証（UI 変更時）: 非 Tauri ブラウザモック環境で `chrome-devtools` MCP による実描画・レイアウト崩れ・コンソールエラーゼロを確認",
      ];
    case "bun-lib":
      return [
        "- 整形・ARCHITECTURE.md 自動更新: `bun run fmt`",
        "- 型・リンター・規約・フォーマットチェック: `bun run check`",
        "- ユニットテスト: `bun test`",
      ];
    case "rust-crate":
      return [
        "- ARCHITECTURE.md 更新・規約確認: `bunx @ankred/toolkit-dev@latest fmt` / `bunx @ankred/toolkit-dev@latest check`",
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
  const gates = buildVerificationGates(options);
  const isUnlicensed = options.license === "UNLICENSED";

  const commonSection = options.useCommonDocs
    ? `## 1. 共通規約の参照

作業開始前に以下の共通規約を確認すること（ローカル並列配置時のみ参照。単体配置時は本ファイルに従う）。

${buildCommonDocRefs(options).join("\n")}

横断的な仕様変更・共通化が必要な場合は、独断で範囲を広げず開発者へ報告すること。`
    : `## 1. 基本ルール

- 応答・実装計画・コードコメント・コミットメッセージは自然な日本語で書く。
- 外部の Linter / Formatter（ESLint / Biome / Prettier 等）を勝手に導入しない。
- 型チェックの緩和や \`any\` への逃避を行わない。
- \`prime\` への直接コミット・直接 push は禁止し、変更は \`develop\` へ統合して PR で \`prime\` へ反映する。
- コミット接頭辞は \`Add:\` / \`Change:\` / \`Fix:\` / \`Remove:\` / \`Dev:\` の 5 種のみとし、前 4 種の 1 行目には技術用語を書かず使う人目線の変化を記載する（内部変更は \`Dev:\`）。`;

  const constraints: string[] = [];
  if (isUnlicensed) {
    constraints.push(
      `- **非公開リポジトリ安全弁（\`UNLICENSED\`）**: リモートへ push する直前に必ず \`gh repo view ${sanitizeSingleLine(options.githubOwner)}/${sanitizeSingleLine(options.name)} --json isPrivate,visibility\` で \`isPrivate: true\` を確認し、公開状態だった場合は即時中止すること。`,
    );
  }
  if (options.projectType === "tauri") {
    constraints.push(
      `- **非 Tauri ブラウザモック維持**: \`src/core/tauriCompat.${options.language}\` のフォールバックにより、通常ブラウザ環境でも主要画面が動作する状態を保つ。`,
    );
    constraints.push(
      "- **旧メジャー保守（LTS ブランチ）**: 旧メジャー（直前メジャー `N-1` まで）を保守する場合は保護ブランチ `lts/v<MAJOR>` を用い、重大な不具合・脆弱性修正のみ PR 経由で投入する（EOL 時は削除）。",
    );
  }
  if (isPwaProject(options)) {
    const dir = staticDir(options);
    constraints.push(
      `- **Web / PWA 標準 4 点セット**: \`viewport-fit=cover\` と \`src/pwa.css\` のセーフエリア余白、\`${dir}/manifest.webmanifest\` の \`display_override\`（WCO）、\`src/core/viewTransition.${options.language}\` の \`runViewTransition\` を維持する。\`${dir}/pwa/screenshot-wide.png\`（1280×720）・\`screenshot-narrow.png\`（720×1280）は仮画像のため実画面へ差し替える。`,
    );
  }
  if (
    options.projectType === "web" &&
    options.webDeploy === "cloudflare-pages"
  ) {
    constraints.push(
      `- **Cloudflare Pages 配備**: 単一の \`.github/workflows/ci.yml\` 内 \`deploy\` ジョブがプレリリース版を \`--branch=preview\`、安定版のみ \`--branch=prime\` へ配備する。初回のみ Cloudflare Pages プロジェクト \`${sanitizeSingleLine(options.name)}\` 作成と Secrets（\`CLOUDFLARE_API_TOKEN\` / \`CLOUDFLARE_ACCOUNT_ID\`）登録を行い、セキュリティヘッダーは \`${staticDir(options)}/_headers\` で管理する。`,
    );
  }
  if (hasDownloadSite(options)) {
    constraints.push(
      `- **公式ダウンロードサイト・Linux 名称分離**: \`site/\` を \`https://${downloadSiteHost(options)}/\` へ GitHub Pages Actions（\`.github/workflows/ci.yml\` 内 \`deploy-site\`）で配備する（初回のみ Settings → Pages で GitHub Actions 選択と DNS CNAME \`${sanitizeSingleLine(options.githubOwner).toLowerCase()}.github.io\` 登録が必要）。Linux 実行ファイル名・アイコン名は \`${sanitizeSingleLine(options.name)}\` 固定とし、表示名は \`src-tauri/linux/${sanitizeSingleLine(options.name)}.desktop\` の \`Name\` に記載する。`,
    );
  }

  const constraintSection =
    constraints.length > 0
      ? `\n## 3. リポジトリ固有の制約・配備設定\n\n${constraints.join("\n")}\n`
      : "";
  const verificationHeadingNumber = constraints.length > 0 ? "4" : "3";

  return `# AGENTS.md — ${safeTitle}

${commonSection}

## 2. プロジェクト概要・構成

**${safeTitle}** — ${safeDesc}（利用者向けガイド: [\`README.md\`](./README.md)）

${buildDirectorySummary(options)}
${constraintSection}
## ${verificationHeadingNumber}. 検証コマンド

コード変更後は、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

${gates.join("\n")}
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
  } else if (options.license === "MPL-2.0") {
    licenseBlock = `本プロジェクトは [Mozilla Public License 2.0 (\`MPL-2.0\`)](./LICENSE) の下で公開されています。`;
  } else {
    licenseBlock = `\`${safeLicenseInline}\``;
  }

  return `# ${safeTitle}

![${safeAltTitle} 概要](./README/img/overview.svg)

${safeDesc}

${usageSection}

## 開発者向けドキュメント

開発コマンド・ディレクトリ構成・固有制約・運用ルールについては以下を参照してください：

- [開発規約・運用ルール](./AGENTS.md)

## ライセンス

${licenseBlock}

---

ANKRED — "Creative be FREE"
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

/** 標準の `.gitattributes` 改行・バイナリ属性定義 */
const DEFAULT_GITATTRIBUTES = `* text=auto eol=lf
*.cmd text eol=crlf
*.bat text eol=crlf
*.ps1 text eol=crlf
*.png binary
*.jpg binary
*.jpeg binary
*.gif binary
*.webp binary
*.avif binary
*.ico binary
*.icns binary
*.woff binary
*.woff2 binary
*.ttf binary
*.otf binary
*.pdf binary
*.zip binary
`;

/** Bun 1.5 標準フォーマッタ・自動ソート設定（`bunfig.toml`） */
const DEFAULT_BUNFIG_TOML = `[fmt]
sortPackageJson = true
jsdoc = true
ignorePatterns = ["node_modules/**", "dist*/**", "README/CHANGELOG.md"]

[fmt.sortImports]
newlinesBetween = false
`;

/**
 * 共通ドキュメント（`AGENTS.md` / `README.md` / `README/img/overview.svg` / `.gitignore`
 * / `.gitattributes` / `bunfig.toml` / `LICENSE`）を生成する
 */
export function generateDocFiles(options: ScaffoldOptions): GeneratedFile[] {
  const files: GeneratedFile[] = [
    { path: ".gitattributes", content: DEFAULT_GITATTRIBUTES },
    { path: ".gitignore", content: buildGitignore(options) },
    { path: "AGENTS.md", content: buildAgentsMd(options) },
    { path: "README.md", content: buildReadmeMd(options) },
    { path: "README/img/overview.svg", content: buildOverviewSvg(options) },
  ];

  if (options.projectType !== "rust-crate") {
    files.push({ path: "bunfig.toml", content: DEFAULT_BUNFIG_TOML });
  }

  if (options.license === "GPL-3.0-only") {
    files.push({ path: "LICENSE", content: GPL3_LICENSE_TEXT });
  } else if (options.license === "MPL-2.0") {
    files.push({ path: "LICENSE", content: MPL2_LICENSE_TEXT });
  } else if (options.license === "UNLICENSED") {
    files.push({ path: "LICENSE", content: PROPRIETARY_LICENSE_TEXT });
  }

  return files;
}

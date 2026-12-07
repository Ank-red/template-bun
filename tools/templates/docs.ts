import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { GPL3_LICENSE_TEXT } from "./licenseGpl3.ts";

function buildStackLinks(options: ScaffoldOptions): string[] {
  const links: string[] = [];
  if (options.projectType === "web" || options.projectType === "tauri") {
    links.push(
      "  - [`../ankred-handler-one/standards/stack-svelte-ts.md`](../ankred-handler-one/standards/stack-svelte-ts.md)",
    );
  }
  if (options.projectType === "tauri") {
    links.push(
      "  - [`../ankred-handler-one/standards/stack-rust-tauri.md`](../ankred-handler-one/standards/stack-rust-tauri.md)",
    );
  }
  if (options.projectType === "rust-crate") {
    links.push(
      "  - [`../ankred-handler-one/standards/stack-rust-tauri.md`](../ankred-handler-one/standards/stack-rust-tauri.md)（1. Rust 共通規約）",
    );
  }
  if (options.projectType === "bun-lib") {
    links.push(
      "  - [`../ankred-handler-one/standards/stack-bun-lib.md`](../ankred-handler-one/standards/stack-bun-lib.md)",
    );
  }
  return links;
}

function buildVerificationGates(options: ScaffoldOptions): string[] {
  switch (options.projectType) {
    case "web":
      return [
        "- 型・構文・フォーマットチェック: `bun run check`（CI 同等検証: `bun run check:ci`）",
        "- 本番ビルド確認: `bun run build`",
      ];
    case "tauri":
      return [
        "- フロントエンド: `bun run check`（CI 同等検証: `bun run check:ci`）",
        "- バックエンド（`src-tauri/`）: `cargo fmt --check` / `cargo clippy -- -D warnings` / `cargo test`",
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

function buildAgentsMd(options: ScaffoldOptions): string {
  const stackLinks = buildStackLinks(options);
  const gates = buildVerificationGates(options);

  const commonSection = options.useCommonDocs
    ? `## 1. 共通規約の参照（作業開始前に必読）

本リポジトリでは、ワークスペース先頭の共通フォルダ \`ankred-handler-one\`（並列パス \`../ankred-handler-one/\`）の以下ルールを適用する。
※個別ルールと競合する場合は、本ファイルおよび本リポジトリ内の仕様書を優先する。

- 行動・運用ルール: [\`../ankred-handler-one/COMMON_AGENTS.md\`](../ankred-handler-one/COMMON_AGENTS.md)
- 共通コーディング規約: [\`../ankred-handler-one/standards/common.md\`](../ankred-handler-one/standards/common.md)
- 適用スタック規約:
${stackLinks.join("\n")}

※本リポジトリ単体での実装は **Processor（Undertaker）** として進め、横断的な仕様変更・共通化が必要な場合は **Handler One（PM）**（またはユーザー）へ報告すること。単体リポジトリのみを開いており \`../ankred-handler-one/\` が存在しない場合は、本ファイルと [\`README/CODING_STANDARDS.md\`](./README/CODING_STANDARDS.md) に従って作業すること。`
    : `## 1. 開発・行動ルール

- 外部の Linter / Formatter（ESLint / Biome / Prettier 等）を勝手に導入しない。
- 型チェックを緩めたり、\`any\` への逃避を行わない。
- 応答・実装計画・コードコメント・コミットメッセージは日本語で行う。`;

  return `# AGENTS.md — ${options.appTitle}

${commonSection}

## 2. プロジェクト概要・固有ドキュメント

**${options.appTitle}** — ${options.description}

- 概要・開発コマンド: [\`README.md\`](./README.md)
- 固有コーディング規約: [\`README/CODING_STANDARDS.md\`](./README/CODING_STANDARDS.md)

## 3. 検証ゲート（完了報告前に必須実行）

コードを変更したら、完了報告前に以下がエラー・警告ゼロで通過することを確認する：

${gates.join("\n")}
`;
}

function buildCodingStandardsMd(options: ScaffoldOptions): string {
  const stackLinks = buildStackLinks(options)
    .map((line) => line.replace(/^ {2}/, ""))
    .join("\n");

  const commonHeader = options.useCommonDocs
    ? `## 適用する共通規約

共通の運用ルールおよび各技術スタックの基本原則は、以下を参照してください：

- 全プロジェクト共通規約: [\`../ankred-handler-one/standards/common.md\`](../ankred-handler-one/standards/common.md)
${stackLinks}

---`
    : "";

  let dirSection = "";
  if (options.projectType === "web" || options.projectType === "tauri") {
    const ext = options.language;
    const extraTauri =
      options.projectType === "tauri"
        ? `\n### バックエンド（\`src-tauri/src/\`）\n\n- \`commands/\`: \`#[tauri::command]\` の薄い窓口。\n- \`services/\`: 実処理モジュール群。\n- \`models/\`: フロント連携用 DTO（\`#[serde(rename_all = "camelCase")]\`）。\n- \`error.rs\`: アプリ共通エラー型（\`thiserror\`）。\n`
        : "";
    dirSection = `## 1. ディレクトリ構成と責務（${options.appTitle} 固有）

### フロントエンド（\`src/\`）

- \`src/core/\`: ドメイン型定義および UI 非依存の純粋なサービス処理（\`.${ext}\`）。
- \`src/states/\`: 画面状態・イベントハンドラ（Svelte 採用時は \`.svelte.${ext}\`）。
- \`src/components/\`: 複数画面で再利用する汎用 UI パーツ。
- \`src/views/\`: 画面単位のコンポーネント。
${extraTauri}`;
  } else if (options.projectType === "bun-lib") {
    const ext = options.language;
    dirSection = `## 1. ディレクトリ構成と責務（${options.appTitle} 固有）

- \`cli.${ext}\`: CLI エントリーポイント。
- \`index.${ext}\`: ライブラリ公開窓口。
- \`tools/\`: 機能単位のコアモジュール群。
- \`tests/\`: Bun 内蔵テスト（\`bun test\`）。`;
  } else {
    dirSection = `## 1. ディレクトリ構成と責務（${options.appTitle} 固有）

- \`src/lib.rs\`: クレート公開 API およびエラー型定義。
- ライブラリクレートのため \`Cargo.lock\` は \`.gitignore\` 対象とする。`;
  }

  return `# ${options.appTitle} 固有コーディング規約

本プロジェクトに固有のディレクトリ構成と設計ルールを定めます。

${commonHeader}

${dirSection}
`;
}

function buildReadmeMd(options: ScaffoldOptions): string {
  let commands = "";
  if (options.projectType === "web") {
    commands = `\`\`\`bash
bun install
bun run dev       # 開発サーバー起動
bun run check     # 型・構文・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun run build     # 本番ビルド
bun run context   # AI コンテキスト用 Markdown 出力
\`\`\``;
  } else if (options.projectType === "tauri") {
    commands = `\`\`\`bash
bun install
bun tauri dev     # デスクトップアプリ開発起動
bun run check     # フロントエンド型・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun tauri build   # リリースビルド

# Rust 検証 (src-tauri/)
cargo fmt --check
cargo clippy -- -D warnings
cargo test
\`\`\``;
  } else if (options.projectType === "bun-lib") {
    commands = `\`\`\`bash
bun install
bun run check     # 型・フォーマットチェック（自動整形含む）
bun run check:ci  # CI 用チェック（書き込みなし）
bun test          # ユニットテスト実行
bun run context   # AI コンテキスト用 Markdown 出力
\`\`\``;
  } else {
    commands = `\`\`\`bash
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
\`\`\``;
  }

  const licenseLine =
    options.license === "GPL-3.0-only"
      ? "本プロジェクトは [GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE) の下で公開されています。"
      : `\`${options.license}\``;

  return `# ${options.appTitle}

${options.description}

## ドキュメント

- [固有コーディング規約](./README/CODING_STANDARDS.md)
- [エージェント運用ルール](./AGENTS.md)

## 開発コマンド

${commands}

## ライセンス

${licenseLine}
`;
}

function buildGitignore(options: ScaffoldOptions): string {
  if (options.projectType === "rust-crate") {
    return `/target
Cargo.lock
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
    "*.local",
    "*.log",
    ".env",
    ".env.*",
    "!.env.example",
    "context*.md",
    ".DS_Store",
    ".idea",
    ".vscode/*",
    "!.vscode/extensions.json",
  );
  return `${lines.join("\n")}\n`;
}

/**
 * 共通ドキュメント（`AGENTS.md` / `README.md` / `README/CODING_STANDARDS.md` / `.gitignore` / `LICENSE`）を生成する
 */
export function generateDocFiles(options: ScaffoldOptions): GeneratedFile[] {
  const files: GeneratedFile[] = [
    { path: ".gitignore", content: buildGitignore(options) },
    { path: "AGENTS.md", content: buildAgentsMd(options) },
    { path: "README.md", content: buildReadmeMd(options) },
    {
      path: "README/CODING_STANDARDS.md",
      content: buildCodingStandardsMd(options),
    },
  ];

  if (options.license === "GPL-3.0-only") {
    files.push({ path: "LICENSE", content: GPL3_LICENSE_TEXT });
  }

  return files;
}

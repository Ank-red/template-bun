/** Tauri v2 デスクトップアプリ（Rust 側・設定・能力定義）テンプレート生成 */
import {
  escapeRustString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "../escape.ts";
import { generateDefaultTauriIcons } from "../tauriIcons.ts";
import { DEFAULT_VERSIONS, toRustCrateIdent } from "../types.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { generateDownloadSiteFiles, hasDownloadSite } from "./downloadSite.ts";
import { DEFAULT_FAVICON_SVG } from "./frontend.ts";

/**
 * Linux 向け `.desktop` エントリを生成する
 *
 * 実行ファイル名・アイコン名は英字の `mainBinaryName`（プロジェクト名）に固定し、
 * メニューに表示する名前と説明だけを表示名（日本語可）で記載する。
 */
function buildLinuxDesktopEntry(options: ScaffoldOptions): string {
  const clean = (value: string) =>
    sanitizeSingleLine(value).replace(/\\/g, "\\\\");
  return `[Desktop Entry]
Type=Application
Name=${clean(options.appTitle)}
Comment=${clean(options.description)}
Exec=${options.name}
Icon=${options.name}
Terminal=false
Categories=Utility;
`;
}

/** Rust 2024 標準フォーマッタ設定（`rustfmt.toml`） */
export const DEFAULT_RUSTFMT_TOML = `edition = "2024"
style_edition = "2024"
newline_style = "Unix"
reorder_imports = true
reorder_modules = true
use_field_init_shorthand = true
use_try_shorthand = true
`;

/** Clippy 標準設定（`clippy.toml`） */
export const DEFAULT_CLIPPY_TOML = `allow-unwrap-in-tests = true
allow-expect-in-tests = true
doc-valid-idents = [
  "GitHub",
  "JavaScript",
  "OpenVR",
  "SteamVR",
  "Tauri",
  "TypeScript",
  "WebView",
  "WebView2",
  "..",
]
`;

/** Tauri v2 アプリ向けの既定最小権限 CSP */
export const DEFAULT_TAURI_CSP =
  "default-src 'self' ipc: http://ipc.localhost https://ipc.localhost; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: asset: http://asset.localhost https://asset.localhost; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

function buildTauriCargoToml(
  options: ScaffoldOptions,
  libIdent: string,
  enableUpdater: boolean,
): string {
  const isUnlicensed = options.license === "UNLICENSED";
  const updaterDeps = enableUpdater
    ? `tauri-plugin-process = "2"\ntauri-plugin-updater = "2"\n`
    : "";
  const licenseSection = isUnlicensed
    ? `publish = false\nlicense-file = "../LICENSE"`
    : `publish = false\nlicense = "${escapeTomlString(options.license)}"`;

  return `[package]
name = "${escapeTomlString(options.name)}"
version = "${escapeTomlString(options.version)}"
description = "${escapeTomlString(options.description)}"
authors = ["ANKRED"]
${licenseSection}
repository = "https://github.com/${escapeTomlString(options.githubOwner)}/${escapeTomlString(options.name)}.git"
edition = "2024"
rust-version = "${DEFAULT_VERSIONS.rustVersion}"

[lib]
name = "${libIdent}"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
${updaterDeps}thiserror = "2"

[profile.release]
codegen-units = 1
lto = true
opt-level = 3
panic = "abort"
strip = true

[lints.rust]
unsafe_code = "deny"
unsafe_op_in_unsafe_fn = "deny"

[lints.clippy]
pedantic = { level = "warn", priority = -1 }
dbg_macro = "deny"
expect_used = "deny"
todo = "deny"
unimplemented = "deny"
unwrap_used = "deny"
cognitive_complexity = "warn"
undocumented_unsafe_blocks = "warn"
`;
}

function buildTauriConf(
  options: ScaffoldOptions,
  enableUpdater: boolean,
  trimmedPubkey: string,
): Record<string, unknown> {
  const tauriConf: Record<string, unknown> = {
    $schema: "https://schema.tauri.app/config/2",
    productName: options.appTitle,
    mainBinaryName: options.name,
    version: options.version,
    identifier: options.tauriIdentifier,
    build: {
      beforeDevCommand: "bun run dev",
      devUrl: "http://localhost:5173",
      beforeBuildCommand: "bun run build",
      frontendDist: "../dist",
    },
    app: {
      windows: [
        {
          title: options.appTitle,
          width: 1120,
          height: 760,
          minWidth: 640,
          minHeight: 540,
          resizable: true,
        },
      ],
      security: {
        csp: DEFAULT_TAURI_CSP,
      },
    },
    bundle: {
      active: true,
      createUpdaterArtifacts: enableUpdater,
      icon: [
        "icons/32x32.png",
        "icons/128x128.png",
        "icons/128x128@2x.png",
        "icons/icon.icns",
        "icons/icon.ico",
      ],
      targets: ["nsis", "deb", "rpm", "appimage"],
      category: "Utility",
      shortDescription: options.description,
      windows: {
        nsis: {
          installMode: "currentUser",
          languages: ["Japanese"],
          displayLanguageSelector: false,
        },
      },
      linux: {
        deb: {
          section: "utils",
          desktopTemplate: `linux/${options.name}.desktop`,
        },
        rpm: {
          desktopTemplate: `linux/${options.name}.desktop`,
        },
      },
    },
  };
  if (enableUpdater) {
    tauriConf["plugins"] = {
      updater: {
        pubkey: trimmedPubkey,
        endpoints: [
          `https://github.com/${options.githubOwner}/${options.name}/releases/latest/download/latest.json`,
        ],
        windows: {
          installMode: "passive",
        },
      },
    };
  }
  return tauriConf;
}

function buildTauriRustSourceFiles(
  options: ScaffoldOptions,
  libIdent: string,
  enableUpdater: boolean,
): GeneratedFile[] {
  const escapedTitleRust = escapeRustString(options.appTitle);
  const escapedVersionRust = escapeRustString(options.version);
  const updaterPluginSetup = enableUpdater
    ? `        .plugin(tauri_plugin_process::init())\n        .plugin(tauri_plugin_updater::Builder::new().build())\n`
    : "";

  return [
    {
      path: "src-tauri/build.rs",
      content: `fn main() {\n    tauri_build::build()\n}\n`,
    },
    {
      path: "src-tauri/src/main.rs",
      content: `// Windows リリースビルドでコンソールウィンドウを表示しない
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    ${libIdent}::run();
}
`,
    },
    {
      path: "src-tauri/src/lib.rs",
      content: `//! Tauri アプリケーションライブラリエントリ

mod commands;
mod error;
mod models;
mod services;

/// Tauri アプリケーションを起動する
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
${updaterPluginSetup}        .invoke_handler(tauri::generate_handler![commands::get_app_status])
        .run(tauri::generate_context!())
        .unwrap_or_else(|err| {
            eprintln!("アプリケーションの起動に失敗しました: {err}");
        });
}
`,
    },
    {
      path: "src-tauri/src/error.rs",
      content: `use serde::Serialize;
use thiserror::Error;

/// アプリ共通エラー型
#[derive(Debug, Error)]
pub enum AppError {
    /// 入力値が不正な場合のエラー
    #[error("入力値が不正です: {0}")]
    InvalidInput(String),
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}
`,
    },
    {
      path: "src-tauri/src/models/mod.rs",
      content: `use serde::Serialize;

/// フロントエンドへ返すアプリステータス情報
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub app_name: String,
    pub version: String,
}
`,
    },
    {
      path: "src-tauri/src/services/mod.rs",
      content: `use crate::error::AppError;
use crate::models::AppStatus;

/// アプリステータスを構築する
///
/// # Errors
///
/// \`app_name\` が空白のみの場合に [\`AppError::InvalidInput\`] を返す。
pub fn build_app_status(app_name: &str, version: &str) -> Result<AppStatus, AppError> {
    if app_name.trim().is_empty() {
        return Err(AppError::InvalidInput("app_name が空です".to_string()));
    }
    Ok(AppStatus {
        app_name: app_name.to_string(),
        version: version.to_string(),
    })
}

#[cfg(test)]
#[allow(clippy::expect_used, clippy::unwrap_used)]
mod tests {
    use super::*;

    #[test]
    fn builds_valid_status() {
        let status = build_app_status("${escapedTitleRust}", "${escapedVersionRust}")
            .expect("valid status");
        assert_eq!(status.app_name, "${escapedTitleRust}");
    }
}
`,
    },
    {
      path: "src-tauri/src/commands/mod.rs",
      content: `use crate::error::AppError;
use crate::models::AppStatus;
use crate::services;

/// アプリの基本ステータスを取得する薄い窓口コマンド
///
/// # Errors
///
/// ステータス構築に失敗した場合に [\`AppError\`] を返す。
#[tauri::command]
pub fn get_app_status() -> Result<AppStatus, AppError> {
    services::build_app_status("${escapedTitleRust}", env!("CARGO_PKG_VERSION"))
}
`,
    },
  ];
}

function buildTauriDeploySiteJob(): string {
  return `
  # 公式ダウンロードページは安定版の公開時または手動指定時のみ更新する
  deploy-site:
    name: Deploy Official Site (GitHub Pages)
    needs: [verify, prepare-release, finalize-release]
    if: \${{ !failure() && !cancelled() && needs.verify.result == 'success' && ((github.event_name == 'workflow_dispatch' && inputs.deploy_site == true) || (needs.finalize-release.result == 'success' && needs.prepare-release.outputs.is_prerelease != 'true')) }}
    runs-on: ubuntu-24.04
    permissions:
      contents: read
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          persist-credentials: false

      - name: Configure GitHub Pages
        uses: actions/configure-pages@v5

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: site

      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
`;
}

function buildTauriVerifyJob(): string {
  return `  verify:
    name: Verify (Frontend & Rust)
    runs-on: ubuntu-24.04
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true
          persist-credentials: false

      - name: Install Linux dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y \\
            libwebkit2gtk-4.1-dev \\
            libayatana-appindicator3-dev \\
            librsvg2-dev \\
            patchelf \\
            libx11-dev \\
            libssl-dev \\
            libgtk-3-dev \\
            build-essential

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Setup Rust stable
        uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy

      - name: Rust cache
        uses: swatinem/rust-cache@v2
        with:
          workspaces: "./src-tauri -> target"

      - name: Install frontend dependencies
        run: bun install --frozen-lockfile

      - name: Frontend type, lint & format check
        run: bun run check

      - name: Frontend production build
        run: bun run build

      - name: Rust format check
        run: cargo fmt --manifest-path src-tauri/Cargo.toml -- --check

      - name: Rust clippy check
        run: cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings

      - name: Rust unit tests
        run: cargo test --manifest-path src-tauri/Cargo.toml --lib`;
}

function buildTauriBuildJob(enableUpdater: boolean): string {
  const signingEnv = enableUpdater
    ? `          TAURI_SIGNING_PRIVATE_KEY: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}\n          TAURI_SIGNING_PRIVATE_KEY_PASSWORD: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}\n`
    : "";
  return `  build-tauri:
    name: Build & Upload (\${{ matrix.label }})
    needs: [prepare-release]
    if: needs.prepare-release.outputs.skipped != 'true'
    permissions:
      contents: write
    strategy:
      fail-fast: false
      matrix:
        include:
          - platform: windows-latest
            label: Windows (x64 NSIS)
            args: "--target x86_64-pc-windows-msvc"
          - platform: ubuntu-24.04
            label: Linux (x64 deb/rpm/AppImage)
            args: ""
    runs-on: \${{ matrix.platform }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true
          persist-credentials: false

      - name: Install Linux system dependencies
        if: matrix.platform == 'ubuntu-24.04'
        run: |
          sudo apt-get update
          sudo apt-get install -y \\
            libwebkit2gtk-4.1-dev \\
            libayatana-appindicator3-dev \\
            librsvg2-dev \\
            patchelf \\
            libx11-dev \\
            libssl-dev \\
            libgtk-3-dev \\
            build-essential \\
            curl \\
            wget \\
            file \\
            rpm

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Setup Rust stable
        uses: dtolnay/rust-toolchain@stable

      - name: Rust cache
        uses: swatinem/rust-cache@v2
        with:
          workspaces: "./src-tauri -> target"

      - name: Install frontend dependencies
        run: bun install --frozen-lockfile

      - name: Build and upload Tauri bundle to shared draft release
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
${signingEnv}          APPIMAGE_EXTRACT_AND_RUN: "1"
        with:
          releaseId: \${{ needs.prepare-release.outputs.release_id }}
          tagName: \${{ needs.prepare-release.outputs.tag_name }}
          releaseDraft: true
          prerelease: \${{ needs.prepare-release.outputs.is_prerelease == 'true' }}
          includeUpdaterJson: ${enableUpdater}
          args: \${{ matrix.args }}`;
}

function buildTauriCiYml(
  options: ScaffoldOptions,
  enableUpdater: boolean,
): string {
  const isUnlicensed = options.license === "UNLICENSED";
  const withSite = hasDownloadSite(options);
  const workflowTitle = withSite
    ? "CI・リリース・公式サイト配備"
    : "CI & リリース";
  const deploySiteInput = withSite
    ? `      deploy_site:\n        description: "公式ダウンロードページ（GitHub Pages）を手動で再配備する"\n        required: false\n        default: false\n        type: boolean\n`
    : "";
  const draftFlags = [
    "--draft",
    ...(isUnlicensed ? ["--require-private"] : []),
    `--title-prefix ${escapeYamlDoubleQuoted(options.appTitle)}`,
    '--prerelease "$INPUT_PRERELEASE"',
  ].join(" ");
  const finalizeFlags = [
    "--finalize",
    ...(isUnlicensed ? ["--require-private"] : []),
    ...(!isUnlicensed ? ["--fix-updater-json"] : []),
    '--release-id "$RELEASE_ID"',
    '--tag "$TAG_NAME"',
    '--prerelease "$INPUT_PRERELEASE"',
  ].join(" ");
  const finalizeStepName = isUnlicensed
    ? "Re-verify private guard & publish draft release"
    : "Fix latest.json URLs & publish draft release";

  return `name: ${workflowTitle}

on:
  pull_request:
    branches:
      - prime
      - develop
  push:
    branches:
      - prime
      - develop
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      prerelease:
        description: "Pre-release 判定 (auto: タグから自動判定 / true: 強制 Pre-release / false: 安定版)"
        required: false
        default: "auto"
        type: choice
        options:
          - "auto"
          - "true"
          - "false"
${deploySiteInput}
permissions:
  contents: read

concurrency:
  group: ci-${options.name}-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

jobs:
${buildTauriVerifyJob()}

  prepare-release:
    name: Prepare Draft Release
    needs: verify
    if: github.event_name == 'workflow_dispatch' || (github.event_name == 'push' && (github.ref == 'refs/heads/prime' || startsWith(github.ref, 'refs/tags/')))
    runs-on: ubuntu-24.04
    permissions:
      contents: write
    outputs:
      skipped: \${{ steps.draft.outputs.skipped }}
      tag_name: \${{ steps.draft.outputs.tag_name }}
      is_prerelease: \${{ steps.draft.outputs.is_prerelease }}
      release_id: \${{ steps.draft.outputs.release_id }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: Tag & create single draft release
        id: draft
        env:
          GH_TOKEN: \${{ github.token }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
        run: bunx @ankred/toolkit-dev ci-release ${draftFlags}

${buildTauriBuildJob(enableUpdater)}

  finalize-release:
    name: Publish GitHub Release
    needs: [prepare-release, build-tauri]
    if: needs.prepare-release.outputs.skipped != 'true'
    runs-on: ubuntu-24.04
    permissions:
      contents: write
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          persist-credentials: false

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: ${finalizeStepName}
        env:
          GH_TOKEN: \${{ github.token }}
          RELEASE_ID: \${{ needs.prepare-release.outputs.release_id }}
          TAG_NAME: \${{ needs.prepare-release.outputs.tag_name }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
        run: bunx @ankred/toolkit-dev ci-release ${finalizeFlags}
${withSite ? buildTauriDeploySiteJob() : ""}`;
}

/** Tauri v2 バックエンド（`src-tauri/`）・既定アイコン・CI・統一リリースワークフローを生成する */
export function generateTauriFiles(options: ScaffoldOptions): GeneratedFile[] {
  const libIdent = `${toRustCrateIdent(options.name)}_lib`;
  const trimmedPubkey = options.tauriUpdaterPubkey?.trim() ?? "";
  const enableUpdater = options.tauriUpdater && trimmedPubkey.length > 0;
  const capabilities = {
    $schema: "../gen/schemas/desktop-schema.json",
    identifier: "default",
    description: "既定ウィンドウ向け権限設定",
    windows: ["main"],
    permissions: [
      "core:default",
      "opener:default",
      ...(enableUpdater ? ["updater:default", "process:default"] : []),
    ],
  };

  return [
    { path: "src-tauri/.gitignore", content: "/target\n" },
    { path: "src-tauri/rustfmt.toml", content: DEFAULT_RUSTFMT_TOML },
    { path: "src-tauri/clippy.toml", content: DEFAULT_CLIPPY_TOML },
    {
      path: "src-tauri/Cargo.toml",
      content: buildTauriCargoToml(options, libIdent, enableUpdater),
    },
    {
      path: "src-tauri/tauri.conf.json",
      content: `${JSON.stringify(buildTauriConf(options, enableUpdater, trimmedPubkey), null, 2)}\n`,
    },
    {
      path: "src-tauri/capabilities/default.json",
      content: `${JSON.stringify(capabilities, null, 2)}\n`,
    },
    ...buildTauriRustSourceFiles(options, libIdent, enableUpdater),
    ...generateDefaultTauriIcons(),
    {
      path: ".github/workflows/ci.yml",
      content: buildTauriCiYml(options, enableUpdater),
    },
    {
      path: `src-tauri/linux/${options.name}.desktop`,
      content: buildLinuxDesktopEntry(options),
    },
    ...generateDownloadSiteFiles(options, DEFAULT_FAVICON_SVG),
  ];
}

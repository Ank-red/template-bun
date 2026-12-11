import {
  escapeRustString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "../escape.ts";
import { generateDefaultTauriIcons } from "../tauriIcons.ts";
import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
  toRustCrateIdent,
} from "../types.ts";
import {
  generateDownloadSiteFiles,
  releaseWorkflowName,
} from "./downloadSite.ts";
import { DEFAULT_FAVICON_SVG } from "./frontend.ts";

/**
 * Linux 向け `.desktop` エントリを生成する
 *
 * 実行ファイル名・アイコン名は英字の `mainBinaryName`（プロジェクト名）に固定し、
 * メニューに表示する名前と説明だけを表示名（日本語可）で記載する。
 */
export function buildLinuxDesktopEntry(options: ScaffoldOptions): string {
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

/** Tauri v2 アプリ向けの既定最小権限 CSP */
export const DEFAULT_TAURI_CSP =
  "default-src 'self' ipc: http://ipc.localhost https://ipc.localhost; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: asset: http://asset.localhost https://asset.localhost; font-src 'self' data:; connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

/**
 * Tauri v2 バックエンド（`src-tauri/`）・既定アイコン・CI・統一リリースワークフローを生成する
 */
export function generateTauriFiles(options: ScaffoldOptions): GeneratedFile[] {
  const libIdent = `${toRustCrateIdent(options.name)}_lib`;
  const isSvelteKit = options.framework === "sveltekit";
  const devPort = isSvelteKit ? 1420 : 5173;
  const frontendDist = isSvelteKit ? "../build" : "../dist";
  const trimmedPubkey = options.tauriUpdaterPubkey?.trim() ?? "";
  const enableUpdater = options.tauriUpdater && trimmedPubkey.length > 0;
  const isUnlicensed = options.license === "UNLICENSED";

  const updaterDeps = enableUpdater
    ? `tauri-plugin-process = "2"
tauri-plugin-updater = "2"
`
    : "";

  const licenseSection = isUnlicensed
    ? `publish = false
license-file = "../LICENSE"`
    : `license = "${escapeTomlString(options.license)}"`;

  const cargoToml = `[package]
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
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
${updaterDeps}serde = { version = "1", features = ["derive"] }
serde_json = "1"
thiserror = "2"

[profile.release]
codegen-units = 1
lto = true
opt-level = 3
panic = "abort"
strip = true
`;

  const tauriConf: Record<string, unknown> = {
    $schema: "https://schema.tauri.app/config/2",
    productName: options.appTitle,
    mainBinaryName: options.name,
    version: options.version,
    identifier: options.tauriIdentifier,
    build: {
      beforeDevCommand: "bun run dev",
      devUrl: `http://localhost:${devPort}`,
      beforeBuildCommand: "bun run build",
      frontendDist,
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
    tauriConf.plugins = {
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

  const buildRs = `fn main() {
    tauri_build::build()
}
`;

  const tauriGitignore = `/target
`;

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

  const mainRs = `// Windows リリースビルドでコンソールウィンドウを表示しない
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    ${libIdent}::run();
}
`;

  const updaterPluginSetup = enableUpdater
    ? `        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
`
    : "";

  const libRs = `mod commands;
mod error;
mod models;
mod services;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
${updaterPluginSetup}        .invoke_handler(tauri::generate_handler![commands::get_app_status])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
`;

  const errorRs = `use serde::Serialize;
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
`;

  const modelsRs = `use serde::Serialize;

/// フロントエンドへ返すアプリステータス情報
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppStatus {
    pub app_name: String,
    pub version: String,
}
`;

  const escapedTitleRust = escapeRustString(options.appTitle);
  const escapedVersionRust = escapeRustString(options.version);

  const servicesRs = `use crate::error::AppError;
use crate::models::AppStatus;

/// アプリステータスを構築する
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
mod tests {
    use super::*;

    #[test]
    fn builds_valid_status() {
        let status = build_app_status("${escapedTitleRust}", "${escapedVersionRust}")
            .expect("valid status");
        assert_eq!(status.app_name, "${escapedTitleRust}");
    }
}
`;

  const commandsRs = `use crate::error::AppError;
use crate::models::AppStatus;
use crate::services;

/// アプリの基本ステータスを取得する薄い窓口コマンド
#[tauri::command]
pub fn get_app_status() -> Result<AppStatus, AppError> {
    services::build_app_status("${escapedTitleRust}", env!("CARGO_PKG_VERSION"))
}
`;

  const ciYml = `name: CI

on:
  push:
    branches:
      - prime
    tags:
      - "v*"
  pull_request:
    branches:
      - prime
  workflow_dispatch:

permissions:
  contents: read

jobs:
  verify:
    name: Verify (Frontend & Rust)
    runs-on: ubuntu-22.04
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Install Linux dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y \\
            libwebkit2gtk-4.1-dev \\
            libayatana-appindicator3-dev \\
            librsvg2-dev \\
            patchelf \\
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
        run: bun run check:ci

      - name: Frontend production build
        run: bun run build

      - name: Rust format, clippy, and unit tests
        working-directory: src-tauri
        run: |
          cargo fmt --check
          cargo clippy -- -D warnings
          cargo test
`;

  const signingEnv = enableUpdater
    ? `          TAURI_SIGNING_PRIVATE_KEY: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}
          TAURI_SIGNING_PRIVATE_KEY_PASSWORD: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}
`
    : "";

  const privateGuardStep = isUnlicensed
    ? `      - name: Verify repository is private (UNLICENSED guard)
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          IS_PRIVATE="\$(gh api "/repos/\${GITHUB_REPOSITORY}" --jq '.private')"
          if [ "\${IS_PRIVATE}" != "true" ]; then
            echo "::error::UNLICENSED リポジトリが Public になっています。リリースを緊急中止します。" >&2
            exit 1
          fi

`
    : "";

  const releaseYml = `name: ${escapeYamlDoubleQuoted(releaseWorkflowName(options))}

on:
  push:
    branches:
      - prime
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      prerelease:
        description: "プレリリース判定モード"
        required: false
        default: "auto"
        type: choice
        options:
          - auto
          - "true"
          - "false"

permissions:
  contents: write

jobs:
  verify:
    name: Verify (Frontend & Rust)
    runs-on: ubuntu-22.04
    outputs:
      should_release: \${{ steps.release_meta.outputs.should_release }}
      tag_name: \${{ steps.release_meta.outputs.tag_name }}
      is_prerelease: \${{ steps.release_meta.outputs.is_prerelease }}
    steps:
${privateGuardStep}      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install frontend dependencies
        run: bun install --frozen-lockfile

      - name: Resolve release tag and prerelease flag
        id: release_meta
        shell: bash
        env:
          INPUT_PRERELEASE: \${{ inputs.prerelease }}
        run: |
          SHOULD_RELEASE="true"
          CREATE_TAG="false"

          if [[ "\${GITHUB_EVENT_NAME}" == "push" && "\${GITHUB_REF}" == "refs/heads/prime" ]]; then
            PKG_VER="\$(bun -e 'const pkg = await Bun.file("package.json").json(); console.log(String(pkg.version ?? "").trim());')"
            if [[ -z "\${PKG_VER}" ]]; then
              echo "::error::package.json からバージョンを取得できませんでした。" >&2
              exit 1
            fi
            TAG_NAME="v\${PKG_VER}"
            IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
            if [[ "\${IS_PRE}" != "true" ]]; then
              echo "Not a prerelease version on prime; skipping release."
              SHOULD_RELEASE="false"
            elif git rev-parse -q --verify "refs/tags/\${TAG_NAME}" >/dev/null 2>&1; then
              echo "Tag \${TAG_NAME} already exists; skipping release."
              SHOULD_RELEASE="false"
            else
              CREATE_TAG="true"
            fi
          elif [[ "\${GITHUB_REF}" == refs/tags/* ]]; then
            TAG_NAME="\${GITHUB_REF_NAME}"
            IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
          else
            PKG_VER="\$(bun -e 'const pkg = await Bun.file("package.json").json(); console.log(String(pkg.version ?? "").trim());')"
            TAG_NAME="v\${PKG_VER}"
            if ! git rev-parse -q --verify "refs/tags/\${TAG_NAME}" >/dev/null 2>&1; then
              echo "::error::公開対象の Git タグ \${TAG_NAME} が見つかりません。先にタグを作成して push してください。" >&2
              exit 1
            fi
            if [[ "\${INPUT_PRERELEASE}" == "true" || "\${INPUT_PRERELEASE}" == "false" ]]; then
              IS_PRE="\${INPUT_PRERELEASE}"
            else
              IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
            fi
          fi

          echo "should_release=\${SHOULD_RELEASE}" >> "\$GITHUB_OUTPUT"
          echo "create_tag=\${CREATE_TAG}" >> "\$GITHUB_OUTPUT"
          echo "tag_name=\${TAG_NAME:-}" >> "\$GITHUB_OUTPUT"
          echo "is_prerelease=\${IS_PRE:-false}" >> "\$GITHUB_OUTPUT"

      - name: Install Linux dependencies
        if: steps.release_meta.outputs.should_release == 'true'
        run: |
          sudo apt-get update
          sudo apt-get install -y \\
            libwebkit2gtk-4.1-dev \\
            libayatana-appindicator3-dev \\
            librsvg2-dev \\
            patchelf \\
            libssl-dev \\
            libgtk-3-dev \\
            build-essential

      - name: Setup Rust stable
        if: steps.release_meta.outputs.should_release == 'true'
        uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy

      - name: Rust cache
        if: steps.release_meta.outputs.should_release == 'true'
        uses: swatinem/rust-cache@v2
        with:
          workspaces: "./src-tauri -> target"

      - name: Frontend type, Svelte & format check
        if: steps.release_meta.outputs.should_release == 'true'
        run: bun run check:ci

      - name: Rust format, clippy, and unit tests
        if: steps.release_meta.outputs.should_release == 'true'
        working-directory: src-tauri
        run: |
          cargo fmt --check
          cargo clippy -- -D warnings
          cargo test

      - name: Create and push prerelease tag on prime merge
        if: steps.release_meta.outputs.should_release == 'true' && steps.release_meta.outputs.create_tag == 'true'
        shell: bash
        env:
          TAG_NAME: \${{ steps.release_meta.outputs.tag_name }}
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git tag -a "\${TAG_NAME}" -m "Release \${TAG_NAME}"
          git push origin "refs/tags/\${TAG_NAME}"

  create-draft:
    name: Create Draft Release
    needs: verify
    if: needs.verify.outputs.should_release == 'true'
    runs-on: ubuntu-latest
    outputs:
      release_id: \${{ steps.draft_release.outputs.release_id }}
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

      - name: Install frontend dependencies
        run: bun install --frozen-lockfile

      - name: Create or update single draft release
        id: draft_release
        shell: bash
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          TAG_NAME: \${{ needs.verify.outputs.tag_name }}
          IS_PRERELEASE: \${{ needs.verify.outputs.is_prerelease }}
          APP_TITLE: ${escapeYamlDoubleQuoted(options.appTitle)}
        run: |
          set -euo pipefail
          NOTES_FILE="\$(mktemp)"
          trap 'rm -f "\${NOTES_FILE}"' EXIT

          bunx ank-release-notes --tag "\${TAG_NAME}" > "\${NOTES_FILE}"
          if [[ ! -s "\${NOTES_FILE}" ]] || [[ -z "\$(tr -d '[:space:]' < "\${NOTES_FILE}")" ]]; then
            printf 'Release %s\\n' "\${TAG_NAME}" > "\${NOTES_FILE}"
          fi

          EXISTING_ID="\$(gh api --paginate "/repos/\${GITHUB_REPOSITORY}/releases?per_page=100" --jq '.[] | {id, tag_name, draft}' | bun -e '
            const raw = (await Bun.stdin.text()).trim();
            const releases = raw ? raw.split("\\n").filter(Boolean).map((line) => JSON.parse(line.trim())) : [];
            const tag = process.env.TAG_NAME;
            const published = releases.find((r) => r.tag_name === tag && !r.draft);
            if (published) {
              console.error("::error::タグ " + tag + " の公開済みリリース (ID: " + published.id + ") が既に存在します。");
              process.exit(2);
            }
            const draft = releases.find((r) => r.tag_name === tag && r.draft);
            if (draft) console.log(String(draft.id));
          ')"

          PAYLOAD="\$(NOTES_FILE="\${NOTES_FILE}" EXISTING_ID="\${EXISTING_ID}" bun -e '
            const body = (await Bun.file(process.env.NOTES_FILE).text()).trimEnd();
            const payload = {
              ...(process.env.EXISTING_ID ? {} : { tag_name: process.env.TAG_NAME }),
              name: process.env.APP_TITLE + " " + process.env.TAG_NAME,
              body,
              draft: true,
              prerelease: process.env.IS_PRERELEASE === "true",
            };
            console.log(JSON.stringify(payload));
          ')"

          if [[ -n "\${EXISTING_ID}" ]]; then
            RELEASE_ID="\$(printf '%s' "\${PAYLOAD}" | gh api -X PATCH "/repos/\${GITHUB_REPOSITORY}/releases/\${EXISTING_ID}" --input - --jq '.id')"
          else
            RELEASE_ID="\$(printf '%s' "\${PAYLOAD}" | gh api -X POST "/repos/\${GITHUB_REPOSITORY}/releases" --input - --jq '.id')"
          fi

          if [[ -z "\${RELEASE_ID}" ]]; then
            echo "::error::Draft リリース ID の取得に失敗しました。" >&2
            exit 1
          fi

          echo "release_id=\${RELEASE_ID}" >> "\${GITHUB_OUTPUT}"

  publish-tauri:
    name: Build & Publish (\${{ matrix.label }})
    needs: [verify, create-draft]
    if: needs.verify.outputs.should_release == 'true'
    strategy:
      fail-fast: false
      matrix:
        include:
          - platform: windows-latest
            label: Windows (x64 NSIS)
            args: "--target x86_64-pc-windows-msvc"
          - platform: ubuntu-22.04
            label: Linux (x64 deb/rpm/AppImage)
            args: ""

    runs-on: \${{ matrix.platform }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

      - name: Install Linux system dependencies
        if: matrix.platform == 'ubuntu-22.04'
        run: |
          sudo apt-get update
          sudo apt-get install -y \\
            libwebkit2gtk-4.1-dev \\
            libayatana-appindicator3-dev \\
            librsvg2-dev \\
            patchelf \\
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

      - name: Build and upload Tauri bundle to draft release
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
${signingEnv}          APPIMAGE_EXTRACT_AND_RUN: "1"
        with:
          releaseId: \${{ needs.create-draft.outputs.release_id }}
          tagName: \${{ needs.verify.outputs.tag_name }}
          releaseDraft: true
          prerelease: \${{ needs.verify.outputs.is_prerelease == 'true' }}
          includeUpdaterJson: ${enableUpdater}
          args: \${{ matrix.args }}

  finalize-release:
    name: Publish GitHub Release
    needs: [verify, create-draft, publish-tauri]
    if: needs.verify.outputs.should_release == 'true'
    runs-on: ubuntu-latest
    steps:
      - name: Publish draft release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
          RELEASE_ID: \${{ needs.create-draft.outputs.release_id }}
        run: |
          gh api -X PATCH "/repos/\${GITHUB_REPOSITORY}/releases/\${RELEASE_ID}" -F draft=false
`;

  return [
    { path: "src-tauri/.gitignore", content: tauriGitignore },
    { path: "src-tauri/Cargo.toml", content: cargoToml },
    {
      path: "src-tauri/tauri.conf.json",
      content: `${JSON.stringify(tauriConf, null, 2)}\n`,
    },
    { path: "src-tauri/build.rs", content: buildRs },
    {
      path: "src-tauri/capabilities/default.json",
      content: `${JSON.stringify(capabilities, null, 2)}\n`,
    },
    { path: "src-tauri/src/main.rs", content: mainRs },
    { path: "src-tauri/src/lib.rs", content: libRs },
    { path: "src-tauri/src/error.rs", content: errorRs },
    { path: "src-tauri/src/models/mod.rs", content: modelsRs },
    { path: "src-tauri/src/services/mod.rs", content: servicesRs },
    { path: "src-tauri/src/commands/mod.rs", content: commandsRs },
    ...generateDefaultTauriIcons(),
    { path: ".github/workflows/ci.yml", content: ciYml },
    { path: ".github/workflows/release.yml", content: releaseYml },
    {
      path: `src-tauri/linux/${options.name}.desktop`,
      content: buildLinuxDesktopEntry(options),
    },
    ...generateDownloadSiteFiles(options, DEFAULT_FAVICON_SVG),
  ];
}

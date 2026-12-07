import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
  toRustCrateIdent,
} from "../types.ts";

/**
 * Tauri v2 バックエンド（`src-tauri/`）と統一リリースワークフローを生成する
 */
export function generateTauriFiles(options: ScaffoldOptions): GeneratedFile[] {
  const libIdent = `${toRustCrateIdent(options.name)}_lib`;
  const isSvelteKit = options.framework === "sveltekit";
  const devPort = isSvelteKit ? 1420 : 5173;
  const frontendDist = isSvelteKit ? "../build" : "../dist";

  const updaterDeps = options.tauriUpdater
    ? `tauri-plugin-process = "2"
tauri-plugin-updater = "2"
`
    : "";

  const cargoToml = `[package]
name = "${options.name}"
version = "${options.version}"
description = "${options.description}"
authors = ["ANKRED"]
license = "${options.license}"
repository = "https://github.com/${options.githubOwner}/${options.name}.git"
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
        csp: null,
      },
    },
    bundle: {
      active: true,
      createUpdaterArtifacts: options.tauriUpdater,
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
        },
      },
    },
  };

  if (options.tauriUpdater) {
    tauriConf.plugins = {
      updater: {
        pubkey: "",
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
      ...(options.tauriUpdater ? ["updater:default", "process:default"] : []),
    ],
  };

  const mainRs = `// Windows リリースビルドでコンソールウィンドウを表示しない
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    ${libIdent}::run();
}
`;

  const updaterPluginSetup = options.tauriUpdater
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
        let status = build_app_status("${options.appTitle}", "${options.version}")
            .expect("valid status");
        assert_eq!(status.app_name, "${options.appTitle}");
    }
}
`;

  const commandsRs = `use crate::error::AppError;
use crate::models::AppStatus;
use crate::services;

/// アプリの基本ステータスを取得する薄い窓口コマンド
#[tauri::command]
pub fn get_app_status() -> Result<AppStatus, AppError> {
    services::build_app_status("${options.appTitle}", env!("CARGO_PKG_VERSION"))
}
`;

  const signingEnv = options.tauriUpdater
    ? `          TAURI_SIGNING_PRIVATE_KEY: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY }}
          TAURI_SIGNING_PRIVATE_KEY_PASSWORD: \${{ secrets.TAURI_SIGNING_PRIVATE_KEY_PASSWORD }}
`
    : "";

  const releaseYml = `name: Release ${options.appTitle}

on:
  push:
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      prerelease:
        description: "Pre-release として公開する"
        required: false
        default: false
        type: boolean

permissions:
  contents: write

jobs:
  verify:
    name: Verify (Frontend & Rust)
    runs-on: ubuntu-22.04
    outputs:
      tag_name: \${{ steps.release_meta.outputs.tag_name }}
      is_prerelease: \${{ steps.release_meta.outputs.is_prerelease }}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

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

      - name: Resolve release tag and prerelease flag
        id: release_meta
        shell: bash
        env:
          INPUT_PRERELEASE: \${{ inputs.prerelease }}
        run: |
          if [[ "\${GITHUB_REF}" == refs/tags/* ]]; then
            TAG_NAME="\${GITHUB_REF_NAME}"
          else
            PKG_VER=\$(bun -e 'const pkg = await Bun.file("package.json").json(); console.log(pkg.version);')
            TAG_NAME="v\${PKG_VER}"
            if ! git rev-parse -q --verify "refs/tags/\${TAG_NAME}" >/dev/null; then
              echo "::error::公開対象の Git タグ \${TAG_NAME} が見つかりません。先にタグを作成して push してください。" >&2
              exit 1
            fi
          fi

          if [[ "\${GITHUB_EVENT_NAME}" == "workflow_dispatch" ]]; then
            IS_PRE="\${INPUT_PRERELEASE}"
          else
            IS_PRE=\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")
          fi

          echo "tag_name=\${TAG_NAME}" >> "\$GITHUB_OUTPUT"
          echo "is_prerelease=\${IS_PRE}" >> "\$GITHUB_OUTPUT"

      - name: Frontend type, Svelte & format check
        run: bun run check:ci

      - name: Rust format, clippy, and unit tests
        working-directory: src-tauri
        run: |
          cargo fmt --check
          cargo clippy -- -D warnings
          cargo test

  publish-tauri:
    name: Build & Publish (\${{ matrix.label }})
    needs: verify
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

      - name: Generate release notes via toolkit-dev
        shell: bash
        env:
          TAG_NAME: \${{ needs.verify.outputs.tag_name }}
        run: |
          BODY=\$(bunx ank-release-notes --tag "\${TAG_NAME}")
          if [[ -z "\${BODY//[[:space:]]/}" ]]; then
            BODY="Release \${TAG_NAME}"
          fi
          DELIMITER="EOF_\$(bun -e 'console.log(crypto.randomUUID())')"
          {
            echo "RELEASE_BODY<<\${DELIMITER}"
            printf '%s\\n' "\${BODY}"
            echo "\${DELIMITER}"
          } >> "\$GITHUB_ENV"

      - name: Build and upload Tauri bundle to draft release
        uses: tauri-apps/tauri-action@v0
        env:
          GITHUB_TOKEN: \${{ secrets.GITHUB_TOKEN }}
${signingEnv}          APPIMAGE_EXTRACT_AND_RUN: "1"
        with:
          tagName: \${{ needs.verify.outputs.tag_name }}
          releaseName: "${options.appTitle} \${{ needs.verify.outputs.tag_name }}"
          releaseBody: \${{ env.RELEASE_BODY }}
          releaseDraft: true
          prerelease: \${{ needs.verify.outputs.is_prerelease == 'true' }}
          includeUpdaterJson: ${options.tauriUpdater}
          args: \${{ matrix.args }}

  finalize-release:
    name: Publish GitHub Release
    needs: [verify, publish-tauri]
    runs-on: ubuntu-latest
    steps:
      - name: Publish draft release
        env:
          GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
        run: |
          gh release edit "\${{ needs.verify.outputs.tag_name }}" --repo "\${{ github.repository }}" --draft=false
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
    { path: ".github/workflows/release.yml", content: releaseYml },
  ];
}

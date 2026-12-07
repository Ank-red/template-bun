import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
  toRustCrateIdent,
} from "../types.ts";

/**
 * Pure Rust ライブラリクレート向けのファイル群を生成する
 */
export function generateRustCrateFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const crateIdent = toRustCrateIdent(options.name);

  const cargoToml = `[package]
name = "${options.name}"
version = "${options.version}"
edition = "2024"
rust-version = "${DEFAULT_VERSIONS.rustVersion}"
authors = ["ANKRED"]
license = "${options.license}"
repository = "https://github.com/${options.githubOwner}/${options.name}"
description = "${options.description}"

[dependencies]
thiserror = "2"
`;

  const libRs = `//! ${options.appTitle} — ${options.description}

use thiserror::Error;

/// クレート共通エラー型
#[derive(Debug, Error)]
pub enum CrateError {
    /// 入力値が空だった場合のエラー
    #[error("入力値が空です")]
    EmptyInput,
}

/// 対象名から挨拶メッセージを生成する
pub fn format_greeting(target: &str) -> Result<String, CrateError> {
    let trimmed = target.trim();
    if trimmed.is_empty() {
        return Err(CrateError::EmptyInput);
    }
    Ok(format!("Hello, {trimmed}!"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn greeting_handles_valid_and_empty_input() {
        assert_eq!(
            format_greeting("${crateIdent}").expect("valid greeting"),
            "Hello, ${crateIdent}!"
        );
        assert!(matches!(format_greeting("   "), Err(CrateError::EmptyInput)));
    }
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

jobs:
  verify:
    name: Format, Clippy & Test
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Rust stable
        uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy

      - name: Rust cache
        uses: swatinem/rust-cache@v2

      - name: Format check
        run: cargo fmt --check

      - name: Clippy lint
        run: cargo clippy --all-targets -- -D warnings

      - name: Run tests
        run: cargo test
`;

  const toolkitDevConfig = `${JSON.stringify(
    {
      release: {
        changelogFile: "README/CHANGELOG.md",
      },
      changelog: {
        outputFile: "README/CHANGELOG.md",
      },
    },
    null,
    2,
  )}\n`;

  const releaseYml = `name: Release

on:
  push:
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      prerelease:
        description: "プレリリースとして公開する"
        required: false
        default: false
        type: boolean

permissions:
  contents: write

jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

      - name: Setup Rust stable
        uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy

      - name: Rust cache
        uses: swatinem/rust-cache@v2

      - name: Format check
        run: cargo fmt --check

      - name: Clippy lint
        run: cargo clippy --all-targets -- -D warnings

      - name: Run tests
        run: cargo test

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Create or update GitHub Release
        env:
          GH_TOKEN: \${{ github.token }}
          EVENT_NAME: \${{ github.event_name }}
          REF_NAME: \${{ github.ref_name }}
          INPUT_PRERELEASE: \${{ inputs.prerelease }}
        run: |
          if [ "\${EVENT_NAME}" = "push" ]; then
            TAG_NAME="\${REF_NAME}"
          else
            TAG_NAME="\$(git describe --tags --abbrev=0 2>/dev/null || true)"
            if [ -z "\${TAG_NAME}" ]; then
              echo "::error::公開対象の Git タグが見つかりません。先に v* タグを作成して push してください。" >&2
              exit 1
            fi
          fi

          if [ "\${EVENT_NAME}" = "workflow_dispatch" ]; then
            IS_PRE="\${INPUT_PRERELEASE}"
          else
            IS_PRE="\$(bunx -p ${DEFAULT_VERSIONS.toolkitDev} ank-release-notes --check-prerelease "\${TAG_NAME}")"
          fi

          NOTES_FILE="\$(mktemp)"
          trap 'rm -f "\${NOTES_FILE}"' EXIT
          bunx -p ${DEFAULT_VERSIONS.toolkitDev} ank-release-notes --tag "\${TAG_NAME}" > "\${NOTES_FILE}"
          if [ ! -s "\${NOTES_FILE}" ] || [ -z "\$(tr -d '[:space:]' < "\${NOTES_FILE}")" ]; then
            echo "Release \${TAG_NAME}" > "\${NOTES_FILE}"
          fi

          if gh release view "\${TAG_NAME}" >/dev/null 2>&1; then
            if [ "\${IS_PRE}" = "true" ]; then
              gh release edit "\${TAG_NAME}" --title "\${TAG_NAME}" --notes-file "\${NOTES_FILE}" --prerelease
            else
              gh release edit "\${TAG_NAME}" --title "\${TAG_NAME}" --notes-file "\${NOTES_FILE}" --prerelease=false
            fi
          else
            if [ "\${IS_PRE}" = "true" ]; then
              gh release create "\${TAG_NAME}" --title "\${TAG_NAME}" --notes-file "\${NOTES_FILE}" --prerelease
            else
              gh release create "\${TAG_NAME}" --title "\${TAG_NAME}" --notes-file "\${NOTES_FILE}"
            fi
          fi
`;

  return [
    { path: "Cargo.toml", content: cargoToml },
    { path: "src/lib.rs", content: libRs },
    { path: "toolkit-dev.config.json", content: toolkitDevConfig },
    { path: ".github/workflows/ci.yml", content: ciYml },
    { path: ".github/workflows/release.yml", content: releaseYml },
  ];
}

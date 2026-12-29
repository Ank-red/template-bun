/** Rust クレート（`Cargo.toml` / `lib.rs` / テスト構成）テンプレート生成 */
import {
  escapeRustString,
  escapeTomlString,
  sanitizeSingleLine,
} from "../escape.ts";
import { DEFAULT_VERSIONS, toRustCrateIdent } from "../types.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { DEFAULT_CLIPPY_TOML, DEFAULT_RUSTFMT_TOML } from "./tauri.ts";

function buildRustCrateCiYml(isUnlicensed: boolean): string {
  const releasePermissions = isUnlicensed
    ? `      contents: write`
    : `      contents: write
      id-token: write`;

  const releaseSteps = isUnlicensed
    ? `      - name: Verify private guard, tag & GitHub Release
        env:
          GH_TOKEN: \${{ github.token }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
        run: >-
          bunx @ankred/toolkit-dev ci-release --require-private
          --prerelease "$INPUT_PRERELEASE"`
    : `      - name: Tag, GitHub Release & crates.io publish check
        id: prepare
        env:
          GH_TOKEN: \${{ github.token }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
        run: >-
          bunx @ankred/toolkit-dev ci-release --crates
          --prerelease "$INPUT_PRERELEASE"

      - name: Authenticate with crates.io (OIDC Trusted Publishing)
        id: auth
        if: steps.prepare.outputs.should_publish_crates == 'true'
        uses: rust-lang/crates-io-auth-action@v1

      - name: Publish crate to crates.io
        if: steps.prepare.outputs.should_publish_crates == 'true'
        env:
          CARGO_REGISTRY_TOKEN: \${{ steps.auth.outputs.token }}
        run: bunx @ankred/toolkit-dev ci-release --publish-crates-only`;

  return `name: CI & リリース

on:
  push:
    branches:
      - prime
      - develop
    tags:
      - "v*"
  pull_request:
    branches:
      - prime
  workflow_dispatch:
    inputs:
      prerelease:
        description: "プレリリース判定モード（プレリリース版は強制 true）"
        required: false
        default: "auto"
        type: choice
        options:
          - auto
          - "true"
          - "false"

permissions:
  contents: read

jobs:
  verify:
    name: Format, Clippy & Test (\${{ matrix.os }})
    runs-on: \${{ matrix.os }}
    strategy:
      fail-fast: false
      matrix:
        os:
          - ubuntu-latest
          - windows-latest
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

  release:
    name: ${isUnlicensed ? "Release" : "Release & Publish"}
    needs: verify
    if: >-
      (github.event_name == 'push' || github.event_name == 'workflow_dispatch') &&
      (github.ref == 'refs/heads/prime' || startsWith(github.ref, 'refs/tags/v'))
    runs-on: ubuntu-latest
    concurrency:
      group: release-\${{ github.repository }}
      cancel-in-progress: false
    permissions:
${releasePermissions}
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true

      - name: Setup Rust stable
        uses: dtolnay/rust-toolchain@stable

      - name: Rust cache
        uses: swatinem/rust-cache@v2

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

${releaseSteps}
`;
}

/** Pure Rust ライブラリクレート向けのファイル群を生成する */
export function generateRustCrateFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const crateIdent = toRustCrateIdent(options.name);
  const isUnlicensed = options.license === "UNLICENSED";

  const licenseSection = isUnlicensed
    ? `publish = false
license-file = "LICENSE"`
    : `license = "${escapeTomlString(options.license)}"`;

  const cargoToml = `[package]
name = "${escapeTomlString(options.name)}"
version = "${escapeTomlString(options.version)}"
edition = "2024"
rust-version = "${DEFAULT_VERSIONS.rustVersion}"
authors = ["ANKRED"]
${licenseSection}
repository = "https://github.com/${escapeTomlString(options.githubOwner)}/${escapeTomlString(options.name)}"
description = "${escapeTomlString(options.description)}"

[dependencies]
thiserror = "2"

[lints.rust]
${isUnlicensed ? "" : 'missing_docs = "warn"\n'}unsafe_code = "deny"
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

  const safeDocLine = sanitizeSingleLine(
    `${options.appTitle} — ${options.description}`,
  );
  const escapedIdentRust = escapeRustString(crateIdent);

  const libRs = `//! ${safeDocLine}

use thiserror::Error;

/// クレート共通エラー型
#[derive(Debug, Error)]
pub enum CrateError {
    /// 入力値が空だった場合のエラー
    #[error("入力値が空です")]
    EmptyInput,
}

/// 対象名から挨拶メッセージを生成する
///
/// # Errors
///
/// 入力文字列が空白のみの場合に [\`CrateError::EmptyInput\`] を返す。
pub fn format_greeting(target: &str) -> Result<String, CrateError> {
    let trimmed = target.trim();
    if trimmed.is_empty() {
        return Err(CrateError::EmptyInput);
    }
    Ok(format!("Hello, {trimmed}!"))
}

#[cfg(test)]
#[allow(clippy::expect_used, clippy::unwrap_used)]
mod tests {
    use super::*;

    #[test]
    fn greeting_handles_valid_and_empty_input() {
        assert_eq!(
            format_greeting("${escapedIdentRust}").expect("valid greeting"),
            "Hello, ${escapedIdentRust}!"
        );
        assert!(matches!(format_greeting("   "), Err(CrateError::EmptyInput)));
    }
}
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

  return [
    { path: "Cargo.toml", content: cargoToml },
    { path: "rustfmt.toml", content: DEFAULT_RUSTFMT_TOML },
    { path: "clippy.toml", content: DEFAULT_CLIPPY_TOML },
    { path: "src/lib.rs", content: libRs },
    { path: "toolkit-dev.config.json", content: toolkitDevConfig },
    {
      path: ".github/workflows/ci.yml",
      content: buildRustCrateCiYml(isUnlicensed),
    },
  ];
}

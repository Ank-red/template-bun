import {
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

  return [
    { path: "Cargo.toml", content: cargoToml },
    { path: "src/lib.rs", content: libRs },
    { path: "toolkit-dev.config.json", content: toolkitDevConfig },
    { path: ".github/workflows/ci.yml", content: ciYml },
  ];
}

import { escapeJsString } from "../escape.ts";
import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
} from "../types.ts";

/**
 * Bun CLI / ライブラリプロジェクト向けのファイル群を生成する
 */
export function generateBunLibFiles(options: ScaffoldOptions): GeneratedFile[] {
  const isTs = options.language === "ts";
  const ext = isTs ? "ts" : "js";
  const useTypeCheck = isTs || options.jsCheckJs;
  const isUnlicensed = options.license === "UNLICENSED";

  const checkCmd = useTypeCheck
    ? "bun check --no-script && bun fmt"
    : "bun fmt";
  const checkCiCmd = useTypeCheck
    ? "bun check --no-script && bun fmt --check"
    : "bun fmt --check";

  const devDependencies: Record<string, string> = {
    "@ankred/toolkit-dev": DEFAULT_VERSIONS.toolkitDev,
  };
  if (useTypeCheck) {
    devDependencies["@types/bun"] = DEFAULT_VERSIONS.bunTypes;
  }

  const pkg = {
    name: `@ankred/${options.name}`,
    appTitle: options.appTitle,
    private: true,
    version: options.version,
    type: "module",
    description: options.description,
    main: `./index.${ext}`,
    ...(isTs ? { types: `./index.${ext}` } : {}),
    bin: {
      [options.name]: `./cli.${ext}`,
    },
    exports: {
      ".": `./index.${ext}`,
      "./hello": `./tools/hello.${ext}`,
    },
    author: {
      name: "ANKRED",
      url: "https://ank.red",
      social: {
        x: "https://x.com/_ankred",
        misskey: "https://misskey.io/@Ankred",
      },
    },
    homepage: `https://github.com/${options.githubOwner}/${options.name}`,
    repository: {
      type: "git",
      url: `git+https://github.com/${options.githubOwner}/${options.name}.git`,
    },
    bugs: {
      url: `https://github.com/${options.githubOwner}/${options.name}/issues`,
    },
    license: options.license,
    scripts: {
      start: `bun run ./cli.${ext}`,
      check: checkCmd,
      "check:ci": checkCiCmd,
      test: "bun test",
      update: "ank-update",
      context: "ank-context",
      changelog: "ank-changelog",
      "release:patch": "ank-release patch",
      "release:minor": "ank-release minor",
      "release:major": "ank-release major",
      "release:pre": "ank-release pre",
      "release:r": "ank-release release",
    },
    toolkitDev: {
      release: {
        changelogFile: "README/CHANGELOG.md",
      },
      context: {
        outputFile: `context_${options.name}.md`,
      },
    },
    devDependencies,
  };

  const files: GeneratedFile[] = [
    { path: "package.json", content: `${JSON.stringify(pkg, null, 2)}\n` },
  ];

  if (isTs) {
    const tsconfig = {
      compilerOptions: {
        lib: ["ESNext"],
        target: "ESNext",
        module: "Preserve",
        moduleDetection: "force",
        allowJs: true,
        types: ["bun"],
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        erasableSyntaxOnly: true,
        noFallthroughCasesInSwitch: true,
        noUncheckedIndexedAccess: true,
        noImplicitOverride: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
      },
    };
    files.push({
      path: "tsconfig.json",
      content: `${JSON.stringify(tsconfig, null, 2)}\n`,
    });
  } else if (options.jsCheckJs) {
    const tsconfig = {
      compilerOptions: {
        lib: ["ESNext"],
        target: "ESNext",
        module: "Preserve",
        moduleDetection: "force",
        moduleResolution: "bundler",
        allowJs: true,
        checkJs: true,
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        types: ["bun"],
      },
    };
    files.push({
      path: "tsconfig.json",
      content: `${JSON.stringify(tsconfig, null, 2)}\n`,
    });
  }

  const helloContent = isTs
    ? `/**
 * 指定した対象へ挨拶メッセージを生成する
 */
export function formatGreeting(target: string): string {
  const name = target.trim() || "world";
  return \`Hello, \${name}!\`;
}
`
    : `/**
 * 指定した対象へ挨拶メッセージを生成する
 * @param {string} target
 * @returns {string}
 */
export function formatGreeting(target) {
  const name = target.trim() || "world";
  return \`Hello, \${name}!\`;
}
`;

  const indexContent = `export { formatGreeting } from "./tools/hello.${ext}";\n`;

  const cliContent = `#!/usr/bin/env bun
import { formatGreeting } from "./tools/hello.${ext}";

const target = Bun.argv[2] ?? ${escapeJsString(options.appTitle)};
console.log(formatGreeting(target));
`;

  const escapedNameJs = escapeJsString(options.name);
  const escapedGreetingJs = escapeJsString(`Hello, ${options.name}!`);

  const testContent = `import { describe, expect, test } from "bun:test";
import { formatGreeting } from "../tools/hello.${ext}";

describe("formatGreeting", () => {
  test("指定した名前で挨拶文字列を生成する", () => {
    expect(formatGreeting(${escapedNameJs})).toBe(${escapedGreetingJs});
    expect(formatGreeting("   ")).toBe("Hello, world!");
  });
});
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
    name: Typecheck, Format & Test
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: Type check & Format check
        run: bun run check:ci

      - name: Run unit tests
        run: bun test
`;

  const privateGuardStep = isUnlicensed
    ? `      - name: Verify repository is private (UNLICENSED guard)
        env:
          GH_TOKEN: \${{ github.token }}
        run: |
          IS_PRIVATE="\$(gh api "/repos/\${GITHUB_REPOSITORY}" --jq '.private')"
          if [ "\${IS_PRIVATE}" != "true" ]; then
            echo "::error::UNLICENSED リポジトリが Public になっています。リリースを緊急中止します。" >&2
            exit 1
          fi

`
    : "";

  const releaseYml = `name: Release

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
  release:
    runs-on: ubuntu-latest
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

      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: Run typecheck and format check
        run: bun run check:ci

      - name: Run unit tests
        run: bun test

      - name: Create or update GitHub Release
        env:
          GH_TOKEN: \${{ github.token }}
          EVENT_NAME: \${{ github.event_name }}
          REF_NAME: \${{ github.ref_name }}
          INPUT_PRERELEASE: \${{ inputs.prerelease }}
        run: |
          if [ "\${EVENT_NAME}" = "push" ] && [ "\${GITHUB_REF}" = "refs/heads/prime" ]; then
            VER="\$(bun -e 'const pkg = await Bun.file("package.json").json(); console.log(String(pkg.version ?? "").trim());')"
            if [ -z "\${VER}" ]; then
              echo "::error::package.json からバージョンを取得できませんでした。" >&2
              exit 1
            fi
            TAG_NAME="v\${VER}"
            IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
            if [ "\${IS_PRE}" != "true" ]; then
              echo "Not a prerelease version on prime; skipping."
              exit 0
            fi
            if git rev-parse -q --verify "refs/tags/\${TAG_NAME}" >/dev/null 2>&1; then
              echo "Tag \${TAG_NAME} already exists; skipping."
              exit 0
            fi
            git config user.name "github-actions[bot]"
            git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
            git tag -a "\${TAG_NAME}" -m "Release \${TAG_NAME}"
            git push origin "refs/tags/\${TAG_NAME}"
          elif [ "\${EVENT_NAME}" = "push" ]; then
            TAG_NAME="\${REF_NAME}"
            IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
          else
            TAG_NAME="\$(git describe --tags --abbrev=0 2>/dev/null || true)"
            if [ -z "\${TAG_NAME}" ]; then
              echo "::error::公開対象の Git タグが見つかりません。先に v* タグを作成して push してください。" >&2
              exit 1
            fi
            if [ "\${INPUT_PRERELEASE}" = "true" ] || [ "\${INPUT_PRERELEASE}" = "false" ]; then
              IS_PRE="\${INPUT_PRERELEASE}"
            else
              IS_PRE="\$(bunx ank-release-notes --check-prerelease "\${TAG_NAME}")"
            fi
          fi

          NOTES_FILE="\$(mktemp)"
          trap 'rm -f "\${NOTES_FILE}"' EXIT
          bunx ank-release-notes --tag "\${TAG_NAME}" > "\${NOTES_FILE}"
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

  files.push(
    { path: `tools/hello.${ext}`, content: helloContent },
    { path: `index.${ext}`, content: indexContent },
    { path: `cli.${ext}`, content: cliContent },
    { path: `tests/hello.test.${ext}`, content: testContent },
    { path: ".github/workflows/ci.yml", content: ciYml },
    { path: ".github/workflows/release.yml", content: releaseYml },
  );

  return files;
}

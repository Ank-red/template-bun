/** Bun ライブラリ／CLI パッケージ向けテンプレート生成 */
import { escapeJsString } from "../escape.ts";
import { DEFAULT_VERSIONS } from "../types.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";

function buildBunLibTsconfig(
  isTs: boolean,
  jsCheckJs: boolean,
): GeneratedFile | null {
  if (isTs) {
    return {
      path: "tsconfig.json",
      content: `${JSON.stringify(
        {
          compilerOptions: {
            allowImportingTsExtensions: true,
            allowJs: true,
            erasableSyntaxOnly: true,
            forceConsistentCasingInFileNames: true,
            lib: ["ESNext"],
            module: "Preserve",
            moduleDetection: "force",
            moduleResolution: "bundler",
            noEmit: true,
            noFallthroughCasesInSwitch: true,
            noImplicitOverride: true,
            noPropertyAccessFromIndexSignature: true,
            noUncheckedIndexedAccess: true,
            noUncheckedSideEffectImports: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            skipLibCheck: true,
            strict: true,
            target: "ESNext",
            types: ["bun"],
            verbatimModuleSyntax: true,
          },
          exclude: [".worktrees", "dist", "node_modules"],
        },
        null,
        2,
      )}\n`,
    };
  }
  if (jsCheckJs) {
    return {
      path: "tsconfig.json",
      content: `${JSON.stringify(
        {
          compilerOptions: {
            allowJs: true,
            checkJs: true,
            erasableSyntaxOnly: true,
            forceConsistentCasingInFileNames: true,
            lib: ["ESNext"],
            module: "Preserve",
            moduleDetection: "force",
            moduleResolution: "bundler",
            noEmit: true,
            noFallthroughCasesInSwitch: true,
            noImplicitOverride: true,
            noPropertyAccessFromIndexSignature: true,
            noUncheckedIndexedAccess: true,
            noUncheckedSideEffectImports: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            skipLibCheck: true,
            strict: true,
            target: "ESNext",
            types: ["bun"],
            verbatimModuleSyntax: true,
          },
          exclude: [".worktrees", "dist", "node_modules"],
        },
        null,
        2,
      )}\n`,
    };
  }
  return null;
}

function buildBunLibCiYml(isUnlicensed: boolean): string {
  const releasePermissions = isUnlicensed
    ? `      contents: write`
    : `      contents: write
      id-token: write`;
  const setupNodeStep = isUnlicensed
    ? ""
    : `      - name: Setup Node.js (npm Trusted Publishing)
        uses: actions/setup-node@v4
        with:
          node-version: "24"

`;
  const releaseStepName = isUnlicensed
    ? "Verify private guard, tag & GitHub Release"
    : "Tag, GitHub Release & npm Publish";
  const releaseFlags = isUnlicensed ? "--require-private" : "--npm";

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

concurrency:
  group: ci-\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

jobs:
  verify:
    name: Typecheck, Format & Test
    runs-on: ubuntu-latest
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

      - name: Type check & Format check
        run: bun run check

      - name: Run unit tests
        run: bun test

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

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

${setupNodeStep}      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: ${releaseStepName}
        env:
          GH_TOKEN: \${{ github.token }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
        run: >-
          bunx @ankred/toolkit-dev ci-release ${releaseFlags}
          --prerelease "$INPUT_PRERELEASE"
`;
}

/** Bun CLI / ライブラリプロジェクト向けのファイル群を生成する */
export function generateBunLibFiles(options: ScaffoldOptions): GeneratedFile[] {
  const isTs = options.language === "ts";
  const ext = isTs ? "ts" : "js";
  const useTypeCheck = isTs || options.jsCheckJs;
  const isUnlicensed = options.license === "UNLICENSED";

  const devDependencies: Record<string, string> = {
    "@ankred/toolkit-dev": DEFAULT_VERSIONS.toolkitDev,
  };
  if (useTypeCheck) {
    devDependencies["@types/bun"] = DEFAULT_VERSIONS.bunTypes;
  }
  devDependencies["knip"] = DEFAULT_VERSIONS.knip;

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
      [options.name]: `cli.${ext}`,
    },
    exports: {
      ".": `./index.${ext}`,
      "./hello": `./src/hello.${ext}`,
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
      fmt: "ank-fmt",
      check: "ank-check",
      test: "bun test",
      changelog: "ank-changelog",
      release: "ank-release",
      ...(!isUnlicensed ? { prepublishOnly: "ank-dev assert-stable" } : {}),
    },
    toolkitDev: {
      release: {
        changelogFile: "README/CHANGELOG.md",
      },
    },
    devDependencies,
  };

  const files: GeneratedFile[] = [
    { path: "package.json", content: `${JSON.stringify(pkg, null, 2)}\n` },
  ];
  const tsconfig = buildBunLibTsconfig(isTs, options.jsCheckJs);
  if (tsconfig) files.push(tsconfig);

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

  const indexContent = `export { formatGreeting } from "./src/hello.${ext}";\n`;
  const cliContent = `#!/usr/bin/env bun
import { formatGreeting } from "./src/hello.${ext}";

const target = Bun.argv[2] ?? ${escapeJsString(options.appTitle)};
console.log(formatGreeting(target));
`;
  const escapedNameJs = escapeJsString(options.name);
  const escapedGreetingJs = escapeJsString(`Hello, ${options.name}!`);
  const testContent = `import { describe, expect, test } from "bun:test";
import { formatGreeting } from "../src/hello.${ext}";

describe("formatGreeting", () => {
  test("指定した名前で挨拶文字列を生成する", () => {
    expect(formatGreeting(${escapedNameJs})).toBe(${escapedGreetingJs});
    expect(formatGreeting("   ")).toBe("Hello, world!");
  });
});
`;

  const knipConfig = {
    $schema: "https://unpkg.com/knip@6/schema.json",
    entry: [`tests/**/*.test.${ext}`],
    project: [`src/**/*.${ext}`, `tests/**/*.${ext}`],
    ignoreExportsUsedInFile: {
      interface: true,
      type: true,
    },
  };

  files.push(
    { path: "knip.json", content: `${JSON.stringify(knipConfig, null, 2)}\n` },
    { path: `src/hello.${ext}`, content: helloContent },
    { path: `index.${ext}`, content: indexContent },
    { path: `cli.${ext}`, content: cliContent },
    { path: `tests/hello.test.${ext}`, content: testContent },
    {
      path: ".github/workflows/ci.yml",
      content: buildBunLibCiYml(isUnlicensed),
    },
  );

  return files;
}

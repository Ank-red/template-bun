/**
 * フロントエンド／デスクトップアプリ向け GitHub Actions CI ワークフロー生成
 */
import { escapeTomlString } from "../escape.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";

function buildCfDeployJob(options: ScaffoldOptions, distDir: string): string {
  return `
  deploy:
    name: Deploy to Cloudflare Pages
    needs: [verify, release]
    if: github.event_name != 'pull_request' && needs.release.outputs.deploy_target != 'none'
    runs-on: ubuntu-latest
    permissions:
      contents: read
      deployments: write
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4
        with:
          fetch-depth: 0
          fetch-tags: true
          persist-credentials: false

      - name: Setup Bun
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: Install dependencies
        run: bun install --frozen-lockfile

      - name: Build production bundle
        run: bun run build

      - name: Deploy to Cloudflare Pages
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy ${distDir} --project-name=${options.name} --branch=\${{ needs.release.outputs.deploy_target == 'production' && 'prime' || 'preview' }}
`;
}

/**
 * Web プロジェクトの単一 CI・リリース・配備ワークフロー（`.github/workflows/ci.yml`）と
 * Cloudflare Pages 設定（`wrangler.toml`）を生成する
 */
export function generateWebCiFiles(
  options: ScaffoldOptions,
  distDir: string,
): GeneratedFile[] {
  const files: GeneratedFile[] = [];
  const isCfPages = options.webDeploy === "cloudflare-pages";
  const isUnlicensed = options.license === "UNLICENSED";
  const workflowName = isCfPages ? "CI・リリース・配備" : "CI & リリース";
  const deployInputBlock = isCfPages
    ? `      deploy_target:
        description: "配備先環境 (auto: 安定版は本番/プレリリースは Preview / preview / production)"
        required: false
        default: "auto"
        type: choice
        options:
          - "auto"
          - "preview"
          - "production"
`
    : "";
  const releaseOutputsBlock = isCfPages
    ? `    outputs:
      deploy_target: \${{ steps.release.outputs.deploy_target }}
`
    : "";
  const releaseEnvDeploy = isCfPages
    ? `          INPUT_DEPLOY_TARGET: \${{ inputs.deploy_target || 'auto' }}\n`
    : "";
  const releaseFlags = [
    ...(isUnlicensed ? ["--require-private"] : []),
    '--prerelease "$INPUT_PRERELEASE"',
    ...(isCfPages ? ['--deploy-target "$INPUT_DEPLOY_TARGET"'] : []),
  ].join(" ");
  const deployJobBlock = isCfPages ? buildCfDeployJob(options, distDir) : "";

  const ciYml = `name: ${workflowName}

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
${deployInputBlock}
permissions:
  contents: read

concurrency:
  group: ci-release-${isCfPages ? "deploy-" : ""}\${{ github.ref }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}

jobs:
  verify:
    name: Typecheck, Format & Build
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

      - name: Build production bundle
        run: bun run build

  release:
    name: Release
    needs: verify
    if: github.event_name != 'pull_request'
    runs-on: ubuntu-latest
    permissions:
      contents: write
${releaseOutputsBlock}    steps:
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

      - name: Tag & GitHub Release
        id: release
        env:
          GH_TOKEN: \${{ github.token }}
          INPUT_PRERELEASE: \${{ inputs.prerelease || 'auto' }}
${releaseEnvDeploy}        run: bunx @ankred/toolkit-dev ci-release ${releaseFlags}
${deployJobBlock}`;
  files.push({ path: ".github/workflows/ci.yml", content: ciYml });

  if (isCfPages) {
    const today = new Date().toISOString().slice(0, 10);
    const wranglerToml = `name = "${escapeTomlString(options.name)}"
compatibility_date = "${today}"
pages_build_output_dir = "./${distDir}"
`;
    files.push({ path: "wrangler.toml", content: wranglerToml });
  }

  return files;
}

import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
} from "../types.ts";

/**
 * Web アプリおよび Tauri フロントエンド向けのファイル群を生成する
 */
export function generateFrontendFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const isTs = options.language === "ts";
  const ext = isTs ? "ts" : "js";
  const isTauri = options.projectType === "tauri";
  const isSvelteKit = options.framework === "sveltekit";
  const isSvelte =
    options.framework === "svelte-vite" || options.framework === "sveltekit";
  const useBeerCss = options.ui === "beercss";
  const useTypeCheck = isTs || options.jsCheckJs;
  const devPort = isSvelteKit ? 1420 : 5173;
  const distDir = isSvelteKit ? "build" : "dist";

  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {
    "@ankred/toolkit-dev": DEFAULT_VERSIONS.toolkitDev,
    vite: DEFAULT_VERSIONS.vite,
  };

  if (useBeerCss) {
    dependencies.beercss = DEFAULT_VERSIONS.beercss;
    dependencies["material-dynamic-colors"] =
      DEFAULT_VERSIONS.materialDynamicColors;
  }

  if (isTauri) {
    dependencies["@tauri-apps/api"] = DEFAULT_VERSIONS.tauriApi;
    dependencies["@tauri-apps/plugin-opener"] =
      DEFAULT_VERSIONS.tauriPluginOpener;
    if (options.tauriUpdater) {
      dependencies["@tauri-apps/plugin-process"] =
        DEFAULT_VERSIONS.tauriPluginProcess;
      dependencies["@tauri-apps/plugin-updater"] =
        DEFAULT_VERSIONS.tauriPluginUpdater;
    }
    devDependencies["@tauri-apps/cli"] = DEFAULT_VERSIONS.tauriCli;
  }

  if (isSvelte) {
    devDependencies.svelte = DEFAULT_VERSIONS.svelte;
    devDependencies["@sveltejs/vite-plugin-svelte"] =
      DEFAULT_VERSIONS.vitePluginSvelte;
    if (useTypeCheck) {
      devDependencies["svelte-check"] = DEFAULT_VERSIONS.svelteCheck;
    }
  }

  if (isSvelteKit) {
    devDependencies["@sveltejs/adapter-static"] =
      DEFAULT_VERSIONS.adapterStatic;
    devDependencies["@sveltejs/kit"] = DEFAULT_VERSIONS.svelteKit;
  } else if (isSvelte && useTypeCheck) {
    devDependencies["@tsconfig/svelte"] = DEFAULT_VERSIONS.tsconfigSvelte;
  }

  if (useTypeCheck) {
    devDependencies["@types/bun"] = DEFAULT_VERSIONS.bunTypes;
    devDependencies["@types/node"] = DEFAULT_VERSIONS.nodeTypes;
    devDependencies["@typescript/native"] = DEFAULT_VERSIONS.typescriptNative;
    devDependencies.typescript = DEFAULT_VERSIONS.typescript;
  }

  if (
    options.projectType === "web" &&
    options.webDeploy === "cloudflare-pages"
  ) {
    devDependencies.wrangler = DEFAULT_VERSIONS.wrangler;
  }

  const scripts: Record<string, string> = {
    dev: isSvelteKit ? "vite dev" : "vite",
    build: "vite build",
    preview: "vite preview",
  };

  if (isSvelteKit) {
    scripts.prepare = "svelte-kit sync || echo ''";
  }

  if (isSvelte && useTypeCheck) {
    const svelteCheckCmd = isSvelteKit
      ? "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json --tsgo"
      : "svelte-check --tsconfig ./tsconfig.json --tsgo";
    scripts.check = "bun run check:svelte && bun check --no-script && bun fmt";
    scripts["check:ci"] =
      "bun run check:svelte && bun check --no-script && bun fmt --check";
    scripts["check:svelte"] = svelteCheckCmd;
  } else if (useTypeCheck) {
    scripts.check = "bun check --no-script && bun fmt";
    scripts["check:ci"] = "bun check --no-script && bun fmt --check";
  } else {
    scripts.check = "bun fmt";
    scripts["check:ci"] = "bun fmt --check";
  }

  scripts.update = "ank-update";
  scripts.context = "ank-context";
  scripts.changelog = "ank-changelog";
  scripts["release:patch"] = "ank-release patch";
  scripts["release:minor"] = "ank-release minor";
  scripts["release:major"] = "ank-release major";
  scripts["release:pre"] = "ank-release pre";
  scripts["release:r"] = "ank-release release";

  const toolkitDev: Record<string, unknown> = {
    release: {
      changelogFile: "README/CHANGELOG.md",
    },
    context: {
      outputFile: `context_${options.name}.md`,
    },
  };
  if (isTauri) {
    toolkitDev.releaseNotes = {
      intro: `${options.appTitle} のリリースです。`,
    };
  }

  const pkg: Record<string, unknown> = {
    name: options.name,
    appTitle: options.appTitle,
    private: true,
    version: options.version,
    type: "module",
    description: options.description,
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
    scripts,
    toolkitDev,
    ...(Object.keys(dependencies).length > 0 ? { dependencies } : {}),
    devDependencies,
  };

  const files: GeneratedFile[] = [
    { path: "package.json", content: `${JSON.stringify(pkg, null, 2)}\n` },
  ];

  // TypeScript / JavaScript 設定
  if (useTypeCheck) {
    if (isSvelteKit) {
      const tsconfig = {
        extends: "./.svelte-kit/tsconfig.json",
        compilerOptions: {
          allowArbitraryExtensions: true,
          allowImportingTsExtensions: true,
          allowJs: true,
          checkJs: true,
          erasableSyntaxOnly: true,
          esModuleInterop: true,
          forceConsistentCasingInFileNames: true,
          moduleDetection: "force",
          moduleResolution: "bundler",
          noFallthroughCasesInSwitch: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          resolveJsonModule: true,
          skipLibCheck: true,
          sourceMap: true,
          strict: true,
        },
      };
      files.push({
        path: "tsconfig.json",
        content: `${JSON.stringify(tsconfig, null, 2)}\n`,
      });
    } else {
      const tsconfig = {
        ...(isSvelte ? { extends: "@tsconfig/svelte/tsconfig.json" } : {}),
        compilerOptions: {
          target: "ES2023",
          lib: ["ES2023", "DOM", "DOM.Iterable"],
          module: "ESNext",
          moduleResolution: "bundler",
          types: [
            ...(isSvelte ? ["svelte"] : []),
            "vite/client",
            "bun",
            "node",
          ],
          allowArbitraryExtensions: true,
          allowImportingTsExtensions: true,
          allowJs: true,
          checkJs: true,
          erasableSyntaxOnly: true,
          moduleDetection: "force",
          noEmit: true,
          noFallthroughCasesInSwitch: true,
          noUnusedLocals: true,
          noUnusedParameters: true,
          skipLibCheck: true,
          strict: true,
          verbatimModuleSyntax: true,
        },
        include: [
          "src/**/*.ts",
          "src/**/*.js",
          ...(isSvelte ? ["src/**/*.svelte"] : []),
          `vite.config.${ext}`,
        ],
      };
      files.push({
        path: "tsconfig.json",
        content: `${JSON.stringify(tsconfig, null, 2)}\n`,
      });
    }
  }

  // Vite 設定
  const viteImport = isSvelteKit
    ? 'import { sveltekit } from "@sveltejs/kit/vite";'
    : isSvelte
      ? 'import { svelte } from "@sveltejs/vite-plugin-svelte";'
      : "";
  const vitePlugins = isSvelteKit
    ? "[sveltekit()]"
    : isSvelte
      ? "[svelte()]"
      : "[]";
  const viteServer = isTauri
    ? `  clearScreen: false,
  server: {
    port: ${devPort},
    strictPort: true,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },`
    : `  server: {
    port: ${devPort},
  },`;

  const viteConfig = `import { createAppDefines } from "@ankred/toolkit-dev/vite";
${viteImport ? `${viteImport}\n` : ""}import { defineConfig } from "vite";
import packageJson from "./package.json" with { type: "json" };

export default defineConfig(() => ({
  plugins: ${vitePlugins},
  define: createAppDefines({
    packageJson,
    includeChangelog: ${isTauri ? "true" : "false"},
  }),
${viteServer}
}));
`;
  files.push({ path: `vite.config.${ext}`, content: viteConfig });

  // 型宣言（TS 選択時）
  if (isTs) {
    const beerRef = useBeerCss ? 'import type {} from "beercss";\n\n' : "";
    const dtsContent = `${beerRef}declare global {
  const __APP_TITLE__: string;
  const __APP_VERSION__: string;
}

export {};
`;
    files.push({
      path: isSvelteKit ? "src/app.d.ts" : "src/vite-env.d.ts",
      content: dtsContent,
    });
  }

  // フロントエンド骨組み
  const stateContent = isSvelte
    ? isTs
      ? `/** アプリ基本状態（裏方ロジック） */
export class AppState {
  count = $state(0);

  increment(): void {
    this.count += 1;
  }
}

export const appState = new AppState();
`
      : `/** アプリ基本状態（裏方ロジック） */
export class AppState {
  count = $state(0);

  increment() {
    this.count += 1;
  }
}

export const appState = new AppState();
`
    : isTs
      ? `/** アプリ基本状態 */
export interface AppInfo {
  title: string;
  version: string;
}

export function getAppInfo(): AppInfo {
  return {
    title: "${options.appTitle}",
    version: "${options.version}",
  };
}
`
      : `/** アプリ基本状態 */
export function getAppInfo() {
  return {
    title: "${options.appTitle}",
    version: "${options.version}",
  };
}
`;

  if (isSvelteKit) {
    const svelteConfig = `import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import("@sveltejs/kit").Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      fallback: "index.html",
    }),
  },
};

export default config;
`;
    const appHtml = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${options.appTitle}</title>
    %sveltekit.head%
  </head>
  <body data-sveltekit-preload-data="hover">
    <div style="display: contents">%sveltekit.body%</div>
  </body>
</html>
`;
    const layoutTs = `export const prerender = true;
export const ssr = false;
`;
    const beerImport = useBeerCss
      ? '  import "beercss";\n  import "material-dynamic-colors";\n'
      : "";
    const layoutSvelte = `<script${isTs ? ' lang="ts"' : ""}>
${beerImport}  let { children } = $props();
</script>

{@render children()}
`;
    const pageSvelte = `<script${isTs ? ' lang="ts"' : ""}>
  import { appState } from "../states/appState.svelte.${ext}";
</script>

<main class="responsive">
  <h1>${options.appTitle}</h1>
  <p>${options.description}</p>
  <button type="button" onclick={() => appState.increment()}>
    カウント: {appState.count}
  </button>
</main>
`;
    files.push(
      { path: "svelte.config.js", content: svelteConfig },
      { path: "src/app.html", content: appHtml },
      { path: `src/routes/+layout.${ext}`, content: layoutTs },
      { path: "src/routes/+layout.svelte", content: layoutSvelte },
      { path: "src/routes/+page.svelte", content: pageSvelte },
      { path: `src/states/appState.svelte.${ext}`, content: stateContent },
    );
  } else if (isSvelte) {
    const indexHtml = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${options.appTitle}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`;
    const beerImport = useBeerCss
      ? 'import "beercss";\nimport "material-dynamic-colors";\n'
      : "";
    const mainEntry = `${beerImport}import { mount } from "svelte";
import App from "./App.svelte";

const target = document.getElementById("app");
if (target) {
  mount(App, { target });
}
`;
    const appSvelte = `<script${isTs ? ' lang="ts"' : ""}>
  import { appState } from "./states/appState.svelte.${ext}";
</script>

<main class="responsive">
  <h1>${options.appTitle}</h1>
  <p>${options.description}</p>
  <button type="button" onclick={() => appState.increment()}>
    カウント: {appState.count}
  </button>
</main>
`;
    files.push(
      { path: "index.html", content: indexHtml },
      { path: `src/main.${ext}`, content: mainEntry },
      { path: "src/App.svelte", content: appSvelte },
      { path: `src/states/appState.svelte.${ext}`, content: stateContent },
    );
  } else {
    const indexHtml = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${options.appTitle}</title>
  </head>
  <body>
    <main id="app" class="responsive"></main>
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`;
    const beerImport = useBeerCss
      ? 'import "beercss";\nimport "material-dynamic-colors";\n'
      : "";
    const mainEntry = `${beerImport}import { getAppInfo } from "./core/app.${ext}";

const root = document.getElementById("app");
if (root) {
  const info = getAppInfo();
  root.innerHTML = \`<h1>\${info.title}</h1><p>v\${info.version}</p>\`;
}
`;
    files.push(
      { path: "index.html", content: indexHtml },
      { path: `src/main.${ext}`, content: mainEntry },
      { path: `src/core/app.${ext}`, content: stateContent },
    );
  }

  // Web プロジェクトのデプロイ / CI 設定
  if (options.projectType === "web") {
    if (options.webDeploy === "cloudflare-pages") {
      const today = new Date().toISOString().slice(0, 10);
      const wranglerToml = `name = "${options.name}"
compatibility_date = "${today}"
pages_build_output_dir = "./${distDir}"
`;
      const deployYml = `name: 公開ページのデプロイ

on:
  push:
    branches:
      - prime

jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      deployments: write
    steps:
      - name: Checkout Code
        uses: actions/checkout@v4

      - name: Bunのセットアップ
        uses: oven-sh/setup-bun@v2
        with:
          bun-version: latest

      - name: パッケージのインストール
        run: bun install --frozen-lockfile

      - name: 型・構文・フォーマットチェック
        run: bun run check:ci

      - name: ビルド処理
        run: bun run build

      - name: Cloudflare Pagesに公開
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: \${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: \${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy ${distDir} --project-name=${options.name} --branch=prime
`;
      files.push(
        { path: "wrangler.toml", content: wranglerToml },
        { path: ".github/workflows/deploy.yml", content: deployYml },
      );
    } else {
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
    name: Check & Build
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

      - name: Type, Lint & Format check
        run: bun run check:ci

      - name: Production build
        run: bun run build
`;
      files.push({ path: ".github/workflows/ci.yml", content: ciYml });
    }
  }

  return files;
}

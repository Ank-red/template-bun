import {
  escapeHtml,
  escapeJsString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "../escape.ts";
import {
  DEFAULT_VERSIONS,
  type GeneratedFile,
  type ScaffoldOptions,
} from "../types.ts";
import {
  buildPwaHeadTags,
  generatePwaFiles,
  isPwaProject,
  PWA_VIEWPORT,
} from "./pwa.ts";

/** 既定のファビコン（Web / Tauri フロントエンド・公式ダウンロードサイト共通） */
export const DEFAULT_FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect x="4" y="4" width="56" height="56" rx="14" fill="#111318" stroke="#991b1b" stroke-width="4" />
  <polygon points="32,14 50,32 32,50 14,32" fill="#991b1b" />
  <polygon points="32,22 42,32 32,42 22,32" fill="#f87171" />
</svg>
`;

const MINIMAL_APP_CSS = `:root {
  --app-gutter: 1.5rem;
  color-scheme: light dark;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.6;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: var(--app-gutter);
}

.app-shell {
  max-width: 56rem;
  margin: 0 auto;
  display: grid;
  gap: 1.5rem;
}

.app-header {
  display: grid;
  gap: 0.5rem;
}

.app-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

button {
  font: inherit;
  padding: 0.55rem 1rem;
  border-radius: 0.5rem;
  border: 1px solid currentColor;
  background: transparent;
  cursor: pointer;
}

.runtime-badge {
  font-size: 0.875rem;
  opacity: 0.85;
}

.guide-card {
  padding: 1.25rem;
  border-radius: 0.75rem;
  border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
}

.guide-toc ul {
  margin: 0.5rem 0 1rem;
  padding-left: 1.25rem;
}

.guide-content img {
  max-width: 100%;
  height: auto;
}
`;

function buildTauriCompatFile(isTs: boolean): string {
  if (isTs) {
    return `import { invoke } from "@tauri-apps/api/core";

/** Tauri バックエンド（または非 Tauri ブラウザモック）が返すステータス */
export interface AppRuntimeStatus {
  appName: string;
  version: string;
  runtime: "tauri" | "browser-mock";
}

interface RawTauriAppStatus {
  appName: string;
  version: string;
}

/**
 * 現在の実行環境が Tauri デスクトップ WebView かどうかを判定する
 */
export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window &&
    window.__TAURI_INTERNALS__ !== undefined
  );
}

/**
 * アプリステータスを取得する（非 Tauri ブラウザ検証時は安全なモックへフォールバック）
 */
export async function fetchAppStatus(): Promise<AppRuntimeStatus> {
  if (!isTauriRuntime()) {
    return {
      appName: __APP_TITLE__,
      version: __APP_VERSION__,
      runtime: "browser-mock",
    };
  }
  const status = await invoke<RawTauriAppStatus>("get_app_status");
  return {
    appName: status.appName,
    version: status.version,
    runtime: "tauri",
  };
}
`;
  }

  return `import { invoke } from "@tauri-apps/api/core";

/**
 * @typedef {{ appName: string; version: string; runtime: "tauri" | "browser-mock" }} AppRuntimeStatus
 */

/**
 * 現在の実行環境が Tauri デスクトップ WebView かどうかを判定する
 * @returns {boolean}
 */
export function isTauriRuntime() {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window &&
    /** @type {{ __TAURI_INTERNALS__?: unknown }} */ (window)
      .__TAURI_INTERNALS__ !== undefined
  );
}

/**
 * アプリステータスを取得する（非 Tauri ブラウザ検証時は安全なモックへフォールバック）
 * @returns {Promise<AppRuntimeStatus>}
 */
export async function fetchAppStatus() {
  if (!isTauriRuntime()) {
    return {
      appName: __APP_TITLE__,
      version: __APP_VERSION__,
      runtime: "browser-mock",
    };
  }
  /** @type {{ appName: string; version: string }} */
  const status = await invoke("get_app_status");
  return {
    appName: status.appName,
    version: status.version,
    runtime: "tauri",
  };
}
`;
}

/**
 * Web アプリおよび Tauri フロントエンド向けのファイル群を生成する
 */
export function generateFrontendFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const isTs = options.language === "ts";
  const ext = isTs ? "ts" : "js";
  const isTauri = options.projectType === "tauri";
  const enableUpdater =
    isTauri &&
    options.tauriUpdater &&
    Boolean(options.tauriUpdaterPubkey?.trim());
  const isSvelteKit = options.framework === "sveltekit";
  const isSvelte =
    options.framework === "svelte-vite" || options.framework === "sveltekit";
  const useBeerCss = options.ui === "beercss";
  const useTypeCheck = isTs || options.jsCheckJs;
  const devPort = isSvelteKit ? 1420 : 5173;
  const distDir = isSvelteKit ? "build" : "dist";
  const mainClass = useBeerCss ? "responsive" : "app-shell";
  const isPwa = isPwaProject(options);
  const viewport = isPwa
    ? PWA_VIEWPORT
    : isSvelteKit
      ? "width=device-width, initial-scale=1"
      : "width=device-width, initial-scale=1.0";
  const pwaHead = isPwa ? `\n${buildPwaHeadTags(options, "    ")}` : "";
  const pwaCssImport = (base: string, indent = "") =>
    isPwa ? `${indent}import "${base}pwa.css";\n` : "";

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
    if (enableUpdater) {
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
    devDependencies.typescript = DEFAULT_VERSIONS.typescript;
  }

  if (
    options.projectType === "web" &&
    options.webDeploy === "cloudflare-pages"
  ) {
    devDependencies.wrangler = DEFAULT_VERSIONS.wrangler;
  }

  const scripts: Record<string, string> = {
    dev: isSvelteKit ? "bun --bun vite dev" : "bun --bun vite",
    build: "bun --bun vite build",
    preview: "bun --bun vite preview",
  };

  if (isSvelteKit) {
    scripts.prepare = "bun --bun svelte-kit sync || echo ''";
  }

  if (isSvelte && useTypeCheck) {
    const svelteCheckCmd = isSvelteKit
      ? "bun --bun svelte-kit sync && bun --bun svelte-check --tsconfig ./tsconfig.json"
      : "bun --bun svelte-check --tsconfig ./tsconfig.json";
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
    {
      path: isSvelteKit ? "static/favicon.svg" : "public/favicon.svg",
      content: DEFAULT_FAVICON_SVG,
    },
  ];

  if (!useBeerCss) {
    files.push({ path: "src/app.css", content: MINIMAL_APP_CSS });
  }

  files.push(...generatePwaFiles(options));

  if (isTauri) {
    files.push({
      path: `src/core/tauriCompat.${ext}`,
      content: buildTauriCompatFile(isTs),
    });
  }

  // TypeScript / JavaScript (checkJs) 設定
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
          resolveJsonModule: true,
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

    // グローバル型宣言（TS および JS + checkJs の双方で生成）
    const beerRef = useBeerCss ? 'import type {} from "beercss";\n\n' : "";
    const tauriWindowDecl = isTauri
      ? `  interface Window {
    __TAURI_INTERNALS__?: Record<string, unknown>;
  }
`
      : "";
    const dtsContent = `${beerRef}declare global {
${tauriWindowDecl}  const __APP_TITLE__: string;
  const __APP_VERSION__: string;
  const __APP_HOMEPAGE__: string;
  const __APP_DESCRIPTION__: string;
  const __APP_AUTHOR_NAME__: string;
  const __APP_AUTHOR_URL__: string;
  const __APP_REPOSITORY_URL__: string;
  const __APP_REPOSITORY_NAME__: string;
  const __APP_LICENSE__: string;
  const __APP_CHANGELOG__: ReadonlyArray<{
    version: string;
    date: string;
    commits: ReadonlyArray<{
      hash: string;
      date: string;
      category: "add" | "change" | "fix" | "remove" | "other";
      message: string;
      summary: string;
    }>;
  }>;
  const __APP_README_HTML__: string;
  const __APP_README_TOC__: ReadonlyArray<{
    level: 1 | 2 | 3 | 4;
    id: string;
    text: string;
  }>;
}

export {};
`;
    files.push({
      path: isSvelteKit ? "src/app.d.ts" : "src/vite-env.d.ts",
      content: dtsContent,
    });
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
    includeChangelog: true,
    includeReadme: true,
  }),
${viteServer}
}));
`;
  files.push({ path: `vite.config.${ext}`, content: viteConfig });

  const escapedTitleHtml = escapeHtml(sanitizeSingleLine(options.appTitle));
  const escapedTitleJs = escapeJsString(options.appTitle);
  const escapedDescJs = escapeJsString(options.description);
  const escapedVersionJs = escapeJsString(options.version);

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
  description: string;
  version: string;
}

export function getAppInfo(): AppInfo {
  return {
    title: ${escapedTitleJs},
    description: ${escapedDescJs},
    version: ${escapedVersionJs},
  };
}
`
      : `/**
 * アプリ基本状態
 * @returns {{ title: string; description: string; version: string }}
 */
export function getAppInfo() {
  return {
    title: ${escapedTitleJs},
    description: ${escapedDescJs},
    version: ${escapedVersionJs},
  };
}
`;

  const buildSveltePageBody = (
    stateImportPath: string,
    tauriCompatImportPath: string,
    viewTransitionImportPath: string,
  ): string => {
    const vtImports = isPwa
      ? `  import { tick } from "svelte";\n  import { runViewTransition } from "${viewTransitionImportPath}";\n`
      : "";
    const incrementHandler = isPwa
      ? `() =>
        runViewTransition(async () => {
          appState.increment();
          await tick();
        })`
      : "() => appState.increment()";
    const tauriImports = isTauri
      ? `  import { fetchAppStatus, isTauriRuntime } from "${tauriCompatImportPath}";\n`
      : "";
    const tauriStateDecl = isTauri
      ? isTs
        ? `  let runtimeLabel = $state(isTauriRuntime() ? "Tauri Desktop" : "Browser Mock");
  $effect(() => {
    void fetchAppStatus().then((status) => {
      runtimeLabel =
        status.runtime === "tauri"
          ? \`Tauri Desktop (v\${status.version})\`
          : \`Browser Mock (v\${status.version})\`;
    });
  });
`
        : `  let runtimeLabel = $state(isTauriRuntime() ? "Tauri Desktop" : "Browser Mock");
  $effect(() => {
    void fetchAppStatus().then((status) => {
      runtimeLabel =
        status.runtime === "tauri"
          ? \`Tauri Desktop (v\${status.version})\`
          : \`Browser Mock (v\${status.version})\`;
    });
  });
`
      : "";

    const tauriBadgeMarkup = isTauri
      ? `    <p class="runtime-badge">実行環境: {runtimeLabel}</p>\n`
      : "";

    const guideSectionClass = useBeerCss
      ? "border round padding"
      : "guide-card";

    return `<script${isTs ? ' lang="ts"' : ""}>
${vtImports}${tauriImports}  import { appState } from "${stateImportPath}";

  const appTitle = ${escapedTitleJs};
  const appDescription = ${escapedDescJs};
  const readmeHtml = __APP_README_HTML__;
  const readmeToc = __APP_README_TOC__;
${tauriStateDecl}</script>

<main class="${mainClass}">
  <header class="app-header">
    <h1>{appTitle}</h1>
    <p>{appDescription}</p>
${tauriBadgeMarkup}  </header>

  <div class="app-actions">
    <button type="button" onclick={${incrementHandler}}>
      カウント: {appState.count}
    </button>
  </div>

  <section aria-labelledby="usage-guide-heading" class="${guideSectionClass}">
    <h2 id="usage-guide-heading">使い方ガイド</h2>
    {#if readmeToc.length > 0}
      <nav aria-label="目次" class="guide-toc">
        <ul>
          {#each readmeToc as item (item.id)}
            <li><a href={\`#\${item.id}\`}>{item.text}</a></li>
          {/each}
        </ul>
      </nav>
    {/if}
    {#if readmeHtml}
      <div class="guide-content">
        {@html readmeHtml}
      </div>
    {:else}
      <p>ルート README.md を編集すると、この領域に使い方ガイドが自動反映されます。</p>
    {/if}
  </section>
</main>
`;
  };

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
    <meta name="viewport" content="${viewport}" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />${pwaHead}
    <title>${escapedTitleHtml}</title>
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
    const styleImport = useBeerCss
      ? '  import "beercss";\n  import "material-dynamic-colors";\n'
      : '  import "../app.css";\n';
    const navTransition = isPwa
      ? `  import { onNavigate } from "$app/navigation";

  // ページ遷移を View Transitions で切り替える（非対応環境・動きを減らす設定では即時遷移）
  onNavigate((navigation) => {
    if (
      typeof document.startViewTransition !== "function" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    return new Promise((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
    });
  });

`
      : "";
    const layoutSvelte = `<script${isTs ? ' lang="ts"' : ""}>
${styleImport}${pwaCssImport("../", "  ")}${navTransition}  let { children } = $props();
</script>

{@render children()}
`;
    const pageSvelte = buildSveltePageBody(
      `../states/appState.svelte.${ext}`,
      `../core/tauriCompat.${ext}`,
      `../core/viewTransition.${ext}`,
    );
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
    <meta name="viewport" content="${viewport}" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />${pwaHead}
    <title>${escapedTitleHtml}</title>
  </head>
  <body>
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`;
    const styleImport = useBeerCss
      ? 'import "beercss";\nimport "material-dynamic-colors";\n'
      : 'import "./app.css";\n';
    const mainEntry = `${styleImport}${pwaCssImport("./")}import { mount } from "svelte";
import App from "./App.svelte";

// BeerCSS の標準構成に合わせ、ラッパー要素を挟まず body 直下へマウントする
mount(App, { target: document.body });
`;
    const appSvelte = buildSveltePageBody(
      `./states/appState.svelte.${ext}`,
      `./core/tauriCompat.${ext}`,
      `./core/viewTransition.${ext}`,
    );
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
    <meta name="viewport" content="${viewport}" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />${pwaHead}
    <title>${escapedTitleHtml}</title>
  </head>
  <body>
    <main id="app" class="${mainClass}"></main>
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`;
    const styleImport = useBeerCss
      ? 'import "beercss";\nimport "material-dynamic-colors";\n'
      : 'import "./app.css";\n';
    const tauriImport = isTauri
      ? `import { fetchAppStatus, isTauriRuntime } from "./core/tauriCompat.${ext}";\n`
      : "";
    const tauriBlock = isTauri
      ? `  const runtimeBadge = document.createElement("p");
  runtimeBadge.className = "runtime-badge";
  runtimeBadge.textContent = isTauriRuntime()
    ? "実行環境: Tauri Desktop"
    : "実行環境: Browser Mock";
  header.append(runtimeBadge);
  void fetchAppStatus().then((status) => {
    runtimeBadge.textContent =
      status.runtime === "tauri"
        ? \`実行環境: Tauri Desktop (v\${status.version})\`
        : \`実行環境: Browser Mock (v\${status.version})\`;
  });
`
      : "";
    const guideClass = useBeerCss ? "border round padding" : "guide-card";
    const vtImport = isPwa
      ? `import { runViewTransition } from "./core/viewTransition.${ext}";\n`
      : "";
    const mainEntry = `${styleImport}${pwaCssImport("./")}import { getAppInfo } from "./core/app.${ext}";
${tauriImport}${vtImport}
const root = document.getElementById("app");
if (root) {
  const info = getAppInfo();
  const header = document.createElement("header");
  header.className = "app-header";

  const heading = document.createElement("h1");
  heading.textContent = info.title;

  const desc = document.createElement("p");
  desc.textContent = \`\${info.description} (v\${info.version})\`;

  header.append(heading, desc);
${tauriBlock}
  const guideSection = document.createElement("section");
  guideSection.className = "${guideClass}";
  guideSection.setAttribute("aria-labelledby", "usage-guide-heading");

  const guideHeading = document.createElement("h2");
  guideHeading.id = "usage-guide-heading";
  guideHeading.textContent = "使い方ガイド";
  guideSection.append(guideHeading);

  const readmeToc =
    typeof __APP_README_TOC__ !== "undefined" ? __APP_README_TOC__ : [];
  if (readmeToc.length > 0) {
    const nav = document.createElement("nav");
    nav.className = "guide-toc";
    nav.setAttribute("aria-label", "目次");
    const list = document.createElement("ul");
    for (const item of readmeToc) {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.href = \`#\${item.id}\`;
      link.textContent = item.text;
      li.append(link);
      list.append(li);
    }
    nav.append(list);
    guideSection.append(nav);
  }

  const guideBody = document.createElement("div");
  guideBody.className = "guide-content";
  const readmeHtml =
    typeof __APP_README_HTML__ !== "undefined" ? __APP_README_HTML__ : "";
  if (readmeHtml) {
    const parsed = new DOMParser().parseFromString(readmeHtml, "text/html");
    guideBody.replaceChildren(
      ...Array.from(parsed.body.childNodes, (node) =>
        document.importNode(node, true),
      ),
    );
  } else {
    const fallback = document.createElement("p");
    fallback.textContent =
      "ルート README.md を編集すると、この領域に使い方ガイドが自動反映されます。";
    guideBody.append(fallback);
  }
  guideSection.append(guideBody);

  ${isPwa ? "runViewTransition(() => root.replaceChildren(header, guideSection));" : "root.replaceChildren(header, guideSection);"}
}
`;
    files.push(
      { path: "index.html", content: indexHtml },
      { path: `src/main.${ext}`, content: mainEntry },
      { path: `src/core/app.${ext}`, content: stateContent },
    );
  }

  // Web プロジェクトの CI / デプロイ設定（cloudflare-pages でも PR 検証用 ci.yml を必ず生成）
  if (options.projectType === "web") {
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

    if (options.webDeploy === "cloudflare-pages") {
      const today = new Date().toISOString().slice(0, 10);
      const wranglerToml = `name = "${escapeTomlString(options.name)}"
compatibility_date = "${today}"
pages_build_output_dir = "./${distDir}"
`;
      const deployYml = `name: ${escapeYamlDoubleQuoted("公開ページのデプロイ")}

# 出荷配備（Release-Gated Deploy）
# - prime への push: プレビュー環境（--branch=preview）
# - 安定版タグ vX.Y.Z の push: 本番環境（--branch=prime）。-pre.* などのプレリリースタグは対象外
# - 手動実行: 配備先を選択。本番は安定版タグを選んで実行した場合のみ許可
on:
  push:
    branches:
      - prime
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      target:
        description: ${escapeYamlDoubleQuoted("配備先（production は安定版タグ vX.Y.Z を選択して実行）")}
        type: choice
        options:
          - preview
          - production
        default: preview

permissions:
  contents: read
  deployments: write

concurrency:
  group: deploy-\${{ github.ref }}
  cancel-in-progress: false

jobs:
  deploy:
    if: github.ref_type != 'tag' || !contains(github.ref_name, '-')
    runs-on: ubuntu-latest
    steps:
      - name: 配備先の判定
        id: target
        env:
          EVENT_NAME: \${{ github.event_name }}
          REF_TYPE: \${{ github.ref_type }}
          REF_NAME: \${{ github.ref_name }}
          INPUT_TARGET: \${{ inputs.target }}
        run: |
          if [ "\$EVENT_NAME" = "workflow_dispatch" ]; then
            TARGET="\$INPUT_TARGET"
          elif [ "\$REF_TYPE" = "tag" ]; then
            TARGET="production"
          else
            TARGET="preview"
          fi
          if [ "\$TARGET" = "production" ]; then
            if [ "\$REF_TYPE" != "tag" ] || ! printf '%s' "\$REF_NAME" | grep -Eq '^v[0-9]+\\.[0-9]+\\.[0-9]+\$'; then
              echo "::error::本番配備は安定版タグ vX.Y.Z からのみ実行できます（現在: \$REF_TYPE \$REF_NAME）"
              exit 1
            fi
            echo "branch=prime" >> "\$GITHUB_OUTPUT"
          else
            echo "branch=preview" >> "\$GITHUB_OUTPUT"
          fi

      - name: Checkout Code
        uses: actions/checkout@v4
        with:
          persist-credentials: false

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
          command: pages deploy ${distDir} --project-name=${options.name} --branch=\${{ steps.target.outputs.branch }}
`;
      files.push(
        { path: "wrangler.toml", content: wranglerToml },
        { path: ".github/workflows/deploy.yml", content: deployYml },
      );
    }
  }

  return files;
}

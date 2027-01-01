/** Svelte 5 / Vite + aquarim フロントエンドプロジェクトのテンプレート生成 */
import { escapeHtml, escapeJsString, sanitizeSingleLine } from "../escape.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";
import { DEFAULT_VERSIONS } from "../types.ts";
import { generateWebCiFiles } from "./frontendCi.ts";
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
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.6;
  color-scheme: light dark;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  padding: var(--app-gutter);
}

.app-shell {
  display: grid;
  gap: 1.5rem;
  max-width: 56rem;
  margin: 0 auto;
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
  padding: 0.55rem 1rem;
  font: inherit;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 0.5rem;
  cursor: pointer;
}

:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.runtime-badge {
  font-size: 0.875rem;
  opacity: 0.85;
}

.guide-card {
  padding: 1.25rem;
  border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
  border-radius: 0.75rem;
}

.guide-toc ul {
  margin: 0.5rem 0 1rem;
  padding-left: 1.25rem;
}

.guide-content img {
  max-width: 100%;
  height: auto;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
`;

function buildTauriRuntimeExportBlock(
  isTs: boolean,
  useAquarim: boolean,
): string {
  if (useAquarim) {
    return `import { isTauriRuntime } from "aquarim";\n\nexport { isTauriRuntime };\n`;
  }
  if (isTs) {
    return `/**
 * 現在の実行環境が Tauri デスクトップ WebView かどうかを判定する
 */
export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in window &&
    window.__TAURI_INTERNALS__ !== undefined
  );
}
`;
  }
  return `/**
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
`;
}

function buildTauriCompatFile(isTs: boolean, useAquarim: boolean): string {
  const runtimeExport = buildTauriRuntimeExportBlock(isTs, useAquarim);

  if (isTs) {
    return `/** Tauri 実行環境判定と非 Tauri ブラウザモック互換レイヤー */
import { invoke } from "@tauri-apps/api/core";
${runtimeExport}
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

  return `/** Tauri 実行環境判定と非 Tauri ブラウザモック互換レイヤー */
import { invoke } from "@tauri-apps/api/core";
${runtimeExport}
/**
 * @typedef {{ appName: string; version: string; runtime: "tauri" | "browser-mock" }} AppRuntimeStatus
 */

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

function buildFrontendPackageDeps(
  options: ScaffoldOptions,
  enableUpdater: boolean,
): {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
} {
  const isTs = options.language === "ts";
  const isTauri = options.projectType === "tauri";
  const isSvelte = options.framework === "svelte-vite";
  const useAquarim = options.ui === "aquarim";
  const useTypeCheck = isTs || options.jsCheckJs;

  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {
    "@ankred/toolkit-dev": DEFAULT_VERSIONS.toolkitDev,
    knip: DEFAULT_VERSIONS.knip,
    vite: DEFAULT_VERSIONS.vite,
  };

  if (useAquarim) {
    dependencies["@fontsource-variable/noto-sans-jp"] =
      DEFAULT_VERSIONS.fontsourceNotoSansJp;
    dependencies["@fontsource/monaspace-neon"] =
      DEFAULT_VERSIONS.fontsourceMonaspaceNeon;
    dependencies["aquarim"] = DEFAULT_VERSIONS.aquarim;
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
    devDependencies["svelte"] = DEFAULT_VERSIONS.svelte;
    devDependencies["@sveltejs/vite-plugin-svelte"] =
      DEFAULT_VERSIONS.vitePluginSvelte;
    if (useTypeCheck) {
      devDependencies["svelte-check"] = DEFAULT_VERSIONS.svelteCheck;
      devDependencies["@tsconfig/svelte"] = DEFAULT_VERSIONS.tsconfigSvelte;
    }
  }
  if (useTypeCheck) {
    devDependencies["@types/bun"] = DEFAULT_VERSIONS.bunTypes;
    devDependencies["@types/node"] = DEFAULT_VERSIONS.nodeTypes;
    devDependencies["typescript"] = DEFAULT_VERSIONS.typescript;
  }
  if (
    options.projectType === "web" &&
    options.webDeploy === "cloudflare-pages"
  ) {
    devDependencies["wrangler"] = DEFAULT_VERSIONS.wrangler;
  }
  return { dependencies, devDependencies };
}

function buildFrontendPackageJson(
  options: ScaffoldOptions,
  enableUpdater: boolean,
): Record<string, unknown> {
  const { dependencies, devDependencies } = buildFrontendPackageDeps(
    options,
    enableUpdater,
  );
  const scripts: Record<string, string> = {
    dev: "bun --bun vite",
    build: "bun --bun vite build",
    preview: "bun --bun vite preview",
    fmt: "ank-fmt",
    check: "ank-check",
    changelog: "ank-changelog",
    release: "ank-release",
  };
  const toolkitDev: Record<string, unknown> = {
    release: { changelogFile: "README/CHANGELOG.md" },
  };
  if (options.projectType === "tauri") {
    toolkitDev["releaseNotes"] = {
      intro: `${options.appTitle} のリリースです。`,
    };
  }
  return {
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
}

function buildFrontendTsconfigFiles(
  options: ScaffoldOptions,
  ext: string,
): GeneratedFile[] {
  const isSvelte = options.framework === "svelte-vite";
  const isTauri = options.projectType === "tauri";
  const typesList = [
    "bun",
    "node",
    ...(isSvelte ? ["svelte"] : []),
    "vite/client",
  ];
  const includeList = [
    "src/**/*.d.ts",
    "src/**/*.js",
    ...(isSvelte ? ["src/**/*.svelte"] : []),
    "src/**/*.ts",
    `vite.config.${ext}`,
  ];
  const tsconfig = {
    ...(isSvelte ? { extends: "@tsconfig/svelte/tsconfig.json" } : {}),
    compilerOptions: {
      allowArbitraryExtensions: true,
      allowImportingTsExtensions: true,
      allowJs: true,
      checkJs: true,
      erasableSyntaxOnly: true,
      forceConsistentCasingInFileNames: true,
      lib: ["ES2023", "DOM", "DOM.Iterable"],
      module: "ESNext",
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
      resolveJsonModule: true,
      skipLibCheck: true,
      strict: true,
      target: "ES2023",
      types: typesList,
      verbatimModuleSyntax: true,
    },
    include: includeList,
    exclude: [".worktrees", "dist", "node_modules"],
  };
  const svelteRef = isSvelte ? '/// <reference types="svelte" />\n' : "";
  const tauriWindowDecl = isTauri
    ? `\ndeclare global {
  interface Window {
    __TAURI_INTERNALS__?: Record<string, unknown>;
  }
}

export {};
`
    : "";
  return [
    {
      path: "tsconfig.json",
      content: `${JSON.stringify(tsconfig, null, 2)}\n`,
    },
    {
      path: "src/app.d.ts",
      content: `${svelteRef}/// <reference types="vite/client" />
/// <reference types="@ankred/toolkit-dev/env" />
${tauriWindowDecl}`,
    },
  ];
}

function buildFrontendStateContent(options: ScaffoldOptions): string {
  const isTs = options.language === "ts";
  const isSvelte = options.framework === "svelte-vite";
  const escapedTitleJs = escapeJsString(options.appTitle);
  const escapedDescJs = escapeJsString(options.description);
  const escapedVersionJs = escapeJsString(options.version);
  if (isSvelte) {
    return isTs
      ? `/** アプリ基本状態（Svelte 5 Runes） */
export class AppState {
  count = $state(0);

  increment(): void {
    this.count += 1;
  }
}

export const appState = new AppState();
`
      : `/** アプリ基本状態（Svelte 5 Runes） */
export class AppState {
  count = $state(0);

  increment() {
    this.count += 1;
  }
}

export const appState = new AppState();
`;
  }
  return isTs
    ? `/** アプリ基本情報モジュール */

/** アプリ基本状態 */
export interface AppInfo {
  title: string;
  description: string;
  version: string;
}

/** アプリの基本メタ情報を返す */
export function getAppInfo(): AppInfo {
  return {
    title: ${escapedTitleJs},
    description: ${escapedDescJs},
    version: ${escapedVersionJs},
  };
}
`
    : `/** アプリ基本情報モジュール */

/**
 * アプリの基本メタ情報を返す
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
}

function buildAquarimSvelteAppComponent(
  options: ScaffoldOptions,
  ext: string,
): string {
  const isTs = options.language === "ts";
  const isTauri = options.projectType === "tauri";
  const isPwa = isPwaProject(options);
  const escapedTitleJs = escapeJsString(options.appTitle);
  const escapedDescJs = escapeJsString(options.description);
  const vtImports = isPwa
    ? `  import { tick } from "svelte";\n  import { runViewTransition } from "./core/viewTransition.${ext}";\n`
    : "";
  const incrementHandler = isPwa
    ? `() =>
              runViewTransition(async () => {
                appState.increment();
                await tick();
              })`
    : "() => appState.increment()";
  const tauriImports = isTauri
    ? `  import { createTauriWindowAdapter } from "aquarim/tauri";\n  import { fetchAppStatus, isTauriRuntime } from "./core/tauriCompat.${ext}";\n`
    : "";
  const tauriStateDecl = isTauri
    ? `  const windowAdapter = createTauriWindowAdapter();
  let runtimeLabel = $state(isTauriRuntime() ? "Tauri Desktop" : "Browser Mock");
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
  const titlebarAdapterAttr = isTauri ? " {windowAdapter}" : "";
  const tauriBadgeMarkup = isTauri
    ? `        <p class="aq-text-muted">実行環境: {runtimeLabel}</p>\n`
    : "";

  return `<script${isTs ? ' lang="ts"' : ""}>
  import { BarTitle, Button, Card, TectPane, TectShell } from "aquarim/svelte";
${vtImports}${tauriImports}  import { appState } from "./states/appState.svelte.${ext}";

  const appTitle = ${escapedTitleJs};
  const appDescription = ${escapedDescJs};
  const readmeHtml = __APP_README_HTML__;
  const readmeToc = __APP_README_TOC__;
${tauriStateDecl}</script>

<TectShell>
  {#snippet titlebar()}
    <BarTitle
      title={appTitle}
      version={__APP_VERSION__}
      position="flow"
      showThemeToggle${titlebarAdapterAttr}
    />
  {/snippet}

  <TectPane as="main">
    <div class="aq-stack aq-p-6">
      <header class="aq-stack">
        <h1>{appTitle}</h1>
        <p>{appDescription}</p>
${tauriBadgeMarkup}      </header>

      <div>
        <Button variant="filled" onClick={${incrementHandler}}>
          カウント: {appState.count}
        </Button>
      </div>

      <Card>
        <section aria-labelledby="usage-guide-heading" class="aq-stack">
          <h2 id="usage-guide-heading">使い方ガイド</h2>
          {#if readmeToc.length > 0}
            <nav aria-label="目次">
              <ul>
                {#each readmeToc as item (item.id)}
                  <li><a href={\`#\${item.id}\`}>{item.text}</a></li>
                {/each}
              </ul>
            </nav>
          {/if}
          {#if readmeHtml}
            <div>
              {@html readmeHtml}
            </div>
          {:else}
            <p>ルート README.md を編集すると、この領域に使い方ガイドが自動反映されます。</p>
          {/if}
        </section>
      </Card>
    </div>
  </TectPane>
</TectShell>
`;
}

function buildMinimalSvelteAppComponent(
  options: ScaffoldOptions,
  ext: string,
): string {
  const isTs = options.language === "ts";
  const isTauri = options.projectType === "tauri";
  const isPwa = isPwaProject(options);
  const escapedTitleJs = escapeJsString(options.appTitle);
  const escapedDescJs = escapeJsString(options.description);
  const vtImports = isPwa
    ? `  import { tick } from "svelte";\n  import { runViewTransition } from "./core/viewTransition.${ext}";\n`
    : "";
  const incrementHandler = isPwa
    ? `() =>
        runViewTransition(async () => {
          appState.increment();
          await tick();
        })`
    : "() => appState.increment()";
  const tauriImports = isTauri
    ? `  import { fetchAppStatus, isTauriRuntime } from "./core/tauriCompat.${ext}";\n`
    : "";
  const tauriStateDecl = isTauri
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
    : "";
  const tauriBadgeMarkup = isTauri
    ? `    <p class="runtime-badge">実行環境: {runtimeLabel}</p>\n`
    : "";

  return `<script${isTs ? ' lang="ts"' : ""}>
${vtImports}${tauriImports}  import { appState } from "./states/appState.svelte.${ext}";

  const appTitle = ${escapedTitleJs};
  const appDescription = ${escapedDescJs};
  const readmeHtml = __APP_README_HTML__;
  const readmeToc = __APP_README_TOC__;
${tauriStateDecl}</script>

<main class="app-shell">
  <header class="app-header">
    <h1>{appTitle}</h1>
    <p>{appDescription}</p>
${tauriBadgeMarkup}  </header>

  <div class="app-actions">
    <button type="button" onclick={${incrementHandler}}>
      カウント: {appState.count}
    </button>
  </div>

  <section aria-labelledby="usage-guide-heading" class="guide-card">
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
}

function buildVanillaMainEntry(
  options: ScaffoldOptions,
  ext: string,
  styleImport: string,
  pwaCssImport: string,
): string {
  const isTauri = options.projectType === "tauri";
  const useAquarim = options.ui === "aquarim";
  const isPwa = isPwaProject(options);
  const mainClass = useAquarim ? "aq-stack aq-p-6" : "app-shell";
  const guideClass = useAquarim ? "aq-card aq-p-5" : "guide-card";
  const tauriImport = isTauri
    ? `import { fetchAppStatus, isTauriRuntime } from "./core/tauriCompat.${ext}";\n`
    : "";
  const tauriBlock = isTauri
    ? `const runtimeBadge = document.createElement("p");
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
  const vtImport = isPwa
    ? `import { runViewTransition } from "./core/viewTransition.${ext}";\n`
    : "";
  return `/** フロントエンドのブラウザマウントエントリ */
${styleImport}${pwaCssImport}import { getAppInfo } from "./core/app.${ext}";
${tauriImport}${vtImport}
// ラッパー要素を index.html に置かず、document.body 直下へマウントする
const root = document.createElement("main");
root.className = "${mainClass}";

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
root.append(header, guideSection);

${isPwa ? "runViewTransition(() => document.body.append(root));" : "document.body.append(root);"}
`;
}

function buildFrontendViteConfigFile(
  options: ScaffoldOptions,
  ext: string,
): GeneratedFile {
  const isTauri = options.projectType === "tauri";
  const isSvelte = options.framework === "svelte-vite";
  const useAquarim = options.ui === "aquarim";
  const devPort = 5173;

  const aquarimViteImport = useAquarim
    ? 'import { aquarimVitePlugin } from "aquarim/vite";\n'
    : "";
  const viteImport = isSvelte
    ? 'import { svelte } from "@sveltejs/vite-plugin-svelte";\n'
    : "";
  const aquarimPluginCall = isTauri
    ? "aquarimVitePlugin({ injectZeroFouc: false })"
    : "aquarimVitePlugin()";
  const vitePluginItems = [
    ...(useAquarim ? [aquarimPluginCall] : []),
    "readmeAssetsPlugin()",
    ...(isSvelte ? ["svelte()"] : []),
  ];
  const vitePlugins = `[${vitePluginItems.join(", ")}]`;
  const viteServer = isTauri
    ? `  clearScreen: false,\n  server: {\n    port: ${devPort},\n    strictPort: true,\n    watch: {\n      ignored: ["**/src-tauri/**"],\n    },\n  },`
    : `  server: {\n    port: ${devPort},\n  },`;
  const content = `/** Vite ビルド・開発サーバー設定 */
import { createAppDefines, readmeAssetsPlugin } from "@ankred/toolkit-dev/vite";
${aquarimViteImport}${viteImport}import { defineConfig } from "vite";
import packageJson from "./package.json" with { type: "json" };

export default defineConfig(() => ({
  plugins: ${vitePlugins},
  css: {
    transformer: "lightningcss",
  },
  define: createAppDefines({
    packageJson,
    includeChangelog: true,
    includeReadme: true,
  }),
${viteServer}
}));
`;
  return { path: `vite.config.${ext}`, content };
}

/** Web アプリおよび Tauri フロントエンド向けのファイル群を生成する */
export function generateFrontendFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const isTs = options.language === "ts";
  const ext = isTs ? "ts" : "js";
  const isTauri = options.projectType === "tauri";
  const enableUpdater = Boolean(
    isTauri && options.tauriUpdater && options.tauriUpdaterPubkey?.trim(),
  );
  const isSvelte = options.framework === "svelte-vite";
  const useAquarim = options.ui === "aquarim";
  const useTypeCheck = isTs || options.jsCheckJs;
  const distDir = "dist";
  const isPwa = isPwaProject(options);
  const viewport = isPwa
    ? PWA_VIEWPORT
    : "width=device-width, initial-scale=1.0";
  const pwaHead = isPwa ? `\n${buildPwaHeadTags(options, "    ")}` : "";
  const pwaCssImport = isPwa ? `import "./pwa.css";\n` : "";
  const pkg = buildFrontendPackageJson(options, enableUpdater);

  const knipConfig = {
    $schema: "https://unpkg.com/knip@6/schema.json",
    entry: [`src/main.${ext}`],
    project: isSvelte
      ? ["src/**/*.svelte", `src/**/*.${ext}`]
      : [`src/**/*.${ext}`],
    ignoreExportsUsedInFile: {
      interface: true,
      type: true,
    },
  };

  const files: GeneratedFile[] = [
    { path: "package.json", content: `${JSON.stringify(pkg, null, 2)}\n` },
    { path: "knip.json", content: `${JSON.stringify(knipConfig, null, 2)}\n` },
    { path: "public/favicon.svg", content: DEFAULT_FAVICON_SVG },
  ];
  if (!useAquarim) {
    files.push({ path: "src/app.css", content: MINIMAL_APP_CSS });
  }
  files.push(...generatePwaFiles(options));
  if (isTauri) {
    files.push({
      path: `src/core/tauriCompat.${ext}`,
      content: buildTauriCompatFile(isTs, useAquarim),
    });
  }
  if (useTypeCheck) {
    files.push(...buildFrontendTsconfigFiles(options, ext));
  }
  files.push(buildFrontendViteConfigFile(options, ext));

  const escapedTitleHtml = escapeHtml(sanitizeSingleLine(options.appTitle));
  const styleImport = useAquarim
    ? 'import "@fontsource-variable/noto-sans-jp";\nimport "@fontsource/monaspace-neon";\nimport "aquarim/styles.css";\n'
    : 'import "./app.css";\n';
  const stateContent = buildFrontendStateContent(options);

  if (isSvelte) {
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
    const mainEntry = `/** アプリケーションのブラウザマウントエントリ */
${styleImport}${pwaCssImport}import { mount } from "svelte";
import App from "./App.svelte";

// ラッパー要素を挟まず document.body 直下へ直接マウントする
mount(App, { target: document.body });
`;
    files.push(
      { path: "index.html", content: indexHtml },
      { path: `src/main.${ext}`, content: mainEntry },
      {
        path: "src/App.svelte",
        content: useAquarim
          ? buildAquarimSvelteAppComponent(options, ext)
          : buildMinimalSvelteAppComponent(options, ext),
      },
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
    <script type="module" src="/src/main.${ext}"></script>
  </body>
</html>
`;
    files.push(
      { path: "index.html", content: indexHtml },
      {
        path: `src/main.${ext}`,
        content: buildVanillaMainEntry(options, ext, styleImport, pwaCssImport),
      },
      { path: `src/core/app.${ext}`, content: stateContent },
    );
  }

  if (options.projectType === "web") {
    files.push(...generateWebCiFiles(options, distDir));
  }
  return files;
}

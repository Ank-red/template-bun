import { describe, expect, test } from "bun:test";
import { inflateSync } from "node:zlib";
import {
  escapeHtml,
  escapeHtmlAttr,
  escapeJsString,
  escapeRustString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "../src/escape.ts";
import { generateScaffoldFiles } from "../src/generator.ts";
import { buildDefaultOptions } from "../src/prompt.ts";
import { PROPRIETARY_LICENSE_TEXT } from "../src/templates/docs.ts";
import { MPL2_LICENSE_TEXT } from "../src/templates/licenseMpl2.ts";
import { DEFAULT_TAURI_CSP } from "../src/templates/tauri.ts";
import { DEFAULT_VERSIONS } from "../src/types.ts";
import type { GeneratedFile } from "../src/types.ts";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function getFile(files: readonly GeneratedFile[], relPath: string): string {
  const hit = files.find((f) => f.path === relPath);
  if (!hit) {
    throw new Error(`期待したファイルが生成されていません: ${relPath}`);
  }
  return hit.content;
}

function assertAllStructuredFilesValid(files: readonly GeneratedFile[]): void {
  for (const file of files) {
    if (file.path.endsWith(".json")) {
      expect(() => JSON.parse(file.content)).not.toThrow();
    } else if (file.path.endsWith(".yml") || file.path.endsWith(".yaml")) {
      expect(() => Bun.YAML.parse(file.content)).not.toThrow();
    } else if (file.path.endsWith(".toml")) {
      expect(() => Bun.TOML.parse(file.content)).not.toThrow();
    }
  }
}

function decodeBase64File(content: string): Buffer {
  expect(content.startsWith("base64:")).toBe(true);
  expect(content.endsWith("\n")).toBe(false);
  return Buffer.from(content.slice("base64:".length), "base64");
}

function assertValidPng(
  buf: Buffer,
  expectedWidth: number,
  expectedHeight: number,
): void {
  expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
  expect(buf.subarray(12, 16).toString("ascii")).toBe("IHDR");
  expect(buf.readUInt32BE(16)).toBe(expectedWidth);
  expect(buf.readUInt32BE(20)).toBe(expectedHeight);
  expect(buf[24]).toBe(8); // bit depth
  expect(buf[25]).toBe(6); // RGBA
  // IDAT チャンクの zlib ペイロードが正常に解凍できスキャンライン長が一致する
  const idatOffset = 8 + 4 + 4 + 13 + 4; // sig + IHDR
  const idatLen = buf.readUInt32BE(idatOffset);
  expect(buf.subarray(idatOffset + 4, idatOffset + 8).toString("ascii")).toBe(
    "IDAT",
  );
  const inflated = inflateSync(
    buf.subarray(idatOffset + 8, idatOffset + 8 + idatLen),
  );
  expect(inflated.length).toBe(expectedHeight * (1 + expectedWidth * 4));
  // IEND チャンクが末尾に存在する
  expect(buf.subarray(buf.length - 8, buf.length - 4).toString("ascii")).toBe(
    "IEND",
  );
}

describe("escape helpers", () => {
  test("TOML / YAML / HTML / JS / Rust / 単一行エスケープが特殊文字を安全化する", () => {
    const nasty = "A\"B'C\\D<script>alert(1)</script>\n\r\t\u0007";

    const tomlRaw = `v = "${escapeTomlString(nasty)}"\n`;
    const parsedToml = Bun.TOML.parse(tomlRaw) as { v: string };
    expect(parsedToml.v).toBe(nasty);

    const yamlRaw = `v: ${escapeYamlDoubleQuoted(nasty)}\n`;
    const parsedYaml = Bun.YAML.parse(yamlRaw) as { v: string };
    expect(parsedYaml.v).toBe(nasty);

    expect(escapeHtml(nasty)).not.toContain("<script>");
    expect(escapeHtml(nasty)).toContain("&lt;script&gt;");
    expect(escapeHtml(nasty)).toContain("&quot;");
    expect(escapeHtml(nasty)).toContain("&#39;");

    expect(escapeHtmlAttr('a"\nb\rc')).toBe("a&quot;&#10;b&#13;c");

    const jsLiteral = escapeJsString(nasty);
    expect(jsLiteral).not.toContain("</script>");
    expect(jsLiteral).toContain("\\u003c");
    expect(JSON.parse(jsLiteral)).toBe(nasty);

    const rustInner = escapeRustString(nasty);
    expect(rustInner).toContain('\\"');
    expect(rustInner).toContain("\\\\");
    expect(rustInner).toContain("\\n");
    expect(rustInner).toContain("\\r");
    expect(rustInner).toContain("\\t");
    expect(rustInner).toContain("\\u{7}");

    expect(sanitizeSingleLine("Line1\nLine2\r\n\u0007  Line3")).toBe(
      "Line1 Line2 Line3",
    );
  });
});

describe("generateScaffoldFiles: 全プロジェクト種別マトリクス", () => {
  test("web + svelte-vite + ts + aquarim + cloudflare-pages（PR ci.yml + bun --bun + README 内蔵）", () => {
    const opts = buildDefaultOptions("demo-web", {
      projectType: "web",
      language: "ts",
      framework: "svelte-vite",
      ui: "aquarim",
      webDeploy: "cloudflare-pages",
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("vite.config.ts");
    expect(paths).toContain("tsconfig.json");
    expect(paths).toContain("wrangler.toml");
    expect(paths).not.toContain(".github/workflows/deploy.yml");
    expect(paths).not.toContain(".github/workflows/release.yml");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).toContain("public/favicon.svg");
    expect(paths).toContain("AGENTS.md");
    expect(paths).not.toContain("README/DEVELOPMENT.md");
    expect(paths).not.toContain("README/CODING_STANDARDS.md");
    expect(paths).toContain("README/img/overview.svg");
    expect(paths).not.toContain("src/app.css");
    expect(paths.some((p) => p.startsWith("src-tauri/"))).toBe(false);

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      author: {
        name: string;
        url: string;
        social: { x: string; misskey: string };
      };
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    expect(pkg.author.social).toEqual({
      x: "https://x.com/_ankred",
      misskey: "https://misskey.io/@Ankred",
    });
    expect(pkg.devDependencies["@ankred/toolkit-dev"]).toBe("^1.6.1");
    expect(pkg.devDependencies["knip"]).toBe("^6.59.0");
    expect(pkg.devDependencies["@typescript/native"]).toBeUndefined();
    expect(pkg.scripts["dev"]).toBe("bun --bun vite");
    expect(pkg.scripts["build"]).toBe("bun --bun vite build");
    expect(pkg.scripts["preview"]).toBe("bun --bun vite preview");
    expect(pkg.scripts["check:svelte"]).toBeUndefined();
    expect(pkg.scripts["fmt"]).toBe("ank-fmt");
    expect(pkg.scripts["check"]).toBe("ank-check");
    expect(pkg.scripts["update"]).toBeUndefined();
    expect(pkg.scripts["release"]).toBe("ank-release");
    expect(pkg.scripts["release:pre"]).toBeUndefined();
    expect(pkg.scripts["release:patch"]).toBeUndefined();
    expect(pkg.scripts["release:minor"]).toBeUndefined();
    expect(pkg.scripts["release:major"]).toBeUndefined();
    expect(pkg.scripts["release:r"]).toBeUndefined();
    expect(pkg.scripts["tauri"]).toBeUndefined();
    expect(pkg.dependencies["aquarim"]).toBe(DEFAULT_VERSIONS.aquarim);
    expect(pkg.dependencies["@fontsource-variable/noto-sans-jp"]).toBe(
      DEFAULT_VERSIONS.fontsourceNotoSansJp,
    );
    expect(pkg.dependencies["@fontsource/monaspace-neon"]).toBe(
      DEFAULT_VERSIONS.fontsourceMonaspaceNeon,
    );
    expect(pkg.dependencies["beercss"]).toBeUndefined();
    expect(pkg.dependencies["@ankred/toolkit-ui"]).toBeUndefined();
    expect(pkg.dependencies["material-dynamic-colors"]).toBeUndefined();

    expect(paths).toContain(".gitattributes");
    expect(paths).toContain("bunfig.toml");
    expect(paths).toContain("knip.json");
    expect(getFile(files, "bunfig.toml")).toContain("sortPackageJson = true");
    expect(getFile(files, "bunfig.toml")).toContain("newlinesBetween = false");

    const webTsConfig = JSON.parse(getFile(files, "tsconfig.json")) as {
      compilerOptions: Record<string, unknown>;
    };
    expect(
      webTsConfig.compilerOptions["noPropertyAccessFromIndexSignature"],
    ).toBe(true);
    expect(webTsConfig.compilerOptions["noUncheckedSideEffectImports"]).toBe(
      true,
    );
    expect(
      webTsConfig.compilerOptions["forceConsistentCasingInFileNames"],
    ).toBe(true);

    const appDts = getFile(files, "src/app.d.ts");
    expect(appDts).toContain('/// <reference types="svelte" />');
    expect(appDts).toContain('/// <reference types="vite/client" />');
    expect(appDts).toContain(
      '/// <reference types="@ankred/toolkit-dev/env" />',
    );
    expect(appDts).not.toContain("beercss");
    expect(appDts).not.toContain("const __APP_CHANGELOG__:");

    const viteConfig = getFile(files, "vite.config.ts");
    expect(viteConfig).toContain('transformer: "lightningcss"');
    expect(viteConfig).toContain("aquarimVitePlugin()");
    expect(viteConfig).not.toContain("beerCssFontSanitizerPlugin");
    expect(viteConfig).toContain("readmeAssetsPlugin()");
    expect(viteConfig).toContain("includeChangelog: true");
    expect(viteConfig).toContain("includeReadme: true");

    const mainTs = getFile(files, "src/main.ts");
    expect(mainTs).toContain('import "@fontsource-variable/noto-sans-jp";');
    expect(mainTs).toContain('import "@fontsource/monaspace-neon";');
    expect(mainTs).toContain('import "aquarim/styles.css";');

    const appSvelte = getFile(files, "src/App.svelte");
    expect(appSvelte).toContain('from "aquarim/svelte"');
    expect(appSvelte).toContain("<TectShell>");
    expect(appSvelte).toContain("<BarTitle");
    expect(appSvelte).toContain("__APP_README_HTML__");
    expect(appSvelte).toContain("使い方ガイド");

    expect(getFile(files, "index.html")).toContain(
      '<link rel="icon" type="image/svg+xml" href="./favicon.svg" />',
    );

    const ciParsed = Bun.YAML.parse(
      getFile(files, ".github/workflows/ci.yml"),
    ) as { permissions?: { contents?: string } };
    expect(ciParsed.permissions?.contents).toBe("read");

    const wranglerToml = getFile(files, "wrangler.toml");
    expect(wranglerToml).toContain('pages_build_output_dir = "./dist"');
    expect(wranglerToml).not.toContain("[site]");
    expect(wranglerToml).not.toContain("bucket =");
  });

  test("web + svelte-vite + cloudflare-pages + ui:none は最小 CSS・public/favicon・ci.yml を生成する", () => {
    const opts = buildDefaultOptions("demo-vite-pages", {
      projectType: "web",
      language: "ts",
      framework: "svelte-vite",
      ui: "none",
      webDeploy: "cloudflare-pages",
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("public/favicon.svg");
    expect(paths).toContain("src/app.css");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).not.toContain(".github/workflows/deploy.yml");
    expect(paths).not.toContain(".github/workflows/release.yml");
    expect(getFile(files, "index.html")).toContain(
      '<link rel="icon" type="image/svg+xml" href="./favicon.svg" />',
    );
    expect(getFile(files, "src/main.ts")).toContain('import "./app.css";');
    const appSvelte = getFile(files, "src/App.svelte");
    expect(appSvelte).not.toContain('class="responsive"');
    expect(appSvelte).toContain('class="app-shell"');
    expect(appSvelte).toContain("使い方ガイド");

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["dev"]).toBe("bun --bun vite");
    expect(pkg.scripts["check:svelte"]).toBeUndefined();
    expect(pkg.scripts["fmt"]).toBe("ank-fmt");
    expect(pkg.scripts["check"]).toBe("ank-check");

    const wranglerToml = getFile(files, "wrangler.toml");
    expect(wranglerToml).toContain('pages_build_output_dir = "./dist"');
  });

  test("web + svelte-vite + ts + none + ci-only (useCommonDocs: false)", () => {
    const opts = buildDefaultOptions("demo-vite-ci", {
      projectType: "web",
      language: "ts",
      framework: "svelte-vite",
      ui: "none",
      webDeploy: "ci-only",
      useCommonDocs: false,
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).not.toContain("svelte.config.js");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).not.toContain("wrangler.toml");
    expect(paths).not.toContain(".github/workflows/deploy.yml");
    const agentsMd = getFile(files, "AGENTS.md");
    expect(agentsMd).not.toContain("../ankred-handler-one/README/");
    expect(agentsMd).not.toContain("COMMON_AGENTS.md");
    expect(agentsMd).not.toContain("司令");
    expect(agentsMd).toContain("`develop` へ統合して PR で `prime` へ反映する");
    expect(agentsMd).toContain(
      "`Add:` / `Change:` / `Fix:` / `Remove:` / `Dev:`",
    );
  });

  test("web + svelte-vite + aquarim はルート直下 index.html からラッパーなしで body 直下へマウントする", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-body-mount", {
        projectType: "web",
        framework: "svelte-vite",
        ui: "aquarim",
      }),
    );
    const indexHtml = getFile(files, "index.html");
    expect(indexHtml).not.toContain(`id="app"`);
    expect(indexHtml).toContain(
      `<script type="module" src="/src/main.ts"></script>`,
    );
    const mainTs = getFile(files, "src/main.ts");
    expect(mainTs).toContain("mount(App, { target: document.body });");
    expect(mainTs).not.toContain("getElementById");
    const app = getFile(files, "src/App.svelte");
    expect(app).toContain("<TectShell>");
    expect(app).toContain('<TectPane as="main">');
  });

  test("web + vanilla + ts/js(checkJs) は resolveJsonModule: true・innerHTML 廃止・型宣言を満たす", () => {
    const tsFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-vanilla-ts", {
        projectType: "web",
        language: "ts",
        framework: "vanilla",
        ui: "none",
        webDeploy: "ci-only",
      }),
    );
    assertAllStructuredFilesValid(tsFiles);
    const tsConfig = JSON.parse(getFile(tsFiles, "tsconfig.json")) as {
      compilerOptions: { resolveJsonModule?: boolean };
    };
    expect(tsConfig.compilerOptions.resolveJsonModule).toBe(true);
    const mainTs = getFile(tsFiles, "src/main.ts");
    expect(mainTs).not.toContain("innerHTML");
    expect(mainTs).toContain("document.createElement");
    expect(mainTs).toContain("document.body.append(root)");
    expect(mainTs).toContain('root.className = "app-shell"');
    expect(mainTs).toContain("textContent");
    expect(mainTs).toContain("使い方ガイド");
    expect(getFile(tsFiles, "index.html")).not.toContain('id="app"');
    expect(getFile(tsFiles, "index.html")).not.toContain('class="responsive"');

    const jsCheckFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-vanilla-js-check", {
        projectType: "web",
        language: "js",
        framework: "vanilla",
        ui: "none",
        webDeploy: "ci-only",
        jsCheckJs: true,
      }),
    );
    assertAllStructuredFilesValid(jsCheckFiles);
    expect(jsCheckFiles.map((f) => f.path)).toContain("src/app.d.ts");
    const jsTsConfig = JSON.parse(getFile(jsCheckFiles, "tsconfig.json")) as {
      compilerOptions: { resolveJsonModule?: boolean; checkJs?: boolean };
    };
    expect(jsTsConfig.compilerOptions.resolveJsonModule).toBe(true);
    expect(jsTsConfig.compilerOptions.checkJs).toBe(true);
    expect(getFile(jsCheckFiles, "src/app.d.ts")).toContain(
      '/// <reference types="@ankred/toolkit-dev/env" />',
    );

    const jsNoCheckFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-vanilla-js", {
        projectType: "web",
        language: "js",
        framework: "vanilla",
        ui: "none",
        webDeploy: "ci-only",
        jsCheckJs: false,
      }),
    );
    assertAllStructuredFilesValid(jsNoCheckFiles);
    expect(jsNoCheckFiles.map((f) => f.path)).not.toContain("tsconfig.json");
    const pkg = JSON.parse(getFile(jsNoCheckFiles, "package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts["fmt"]).toBe("ank-fmt");
    expect(pkg.scripts["check"]).toBe("ank-check");
  });

  test("web + svelte-vite + js (checkJs 有効) で @tsconfig/svelte と src/app.d.ts が生成される", () => {
    const opts = buildDefaultOptions("demo-svelte-js", {
      projectType: "web",
      language: "js",
      framework: "svelte-vite",
      ui: "none",
      webDeploy: "ci-only",
      jsCheckJs: true,
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      devDependencies: Record<string, string>;
    };
    expect(pkg.devDependencies["@tsconfig/svelte"]).toBe(
      DEFAULT_VERSIONS.tsconfigSvelte,
    );
    expect(pkg.devDependencies["svelte-check"]).toBe(
      DEFAULT_VERSIONS.svelteCheck,
    );
    expect(pkg.devDependencies["@typescript/native"]).toBeUndefined();

    const tsconfig = JSON.parse(getFile(files, "tsconfig.json")) as {
      extends?: string;
      compilerOptions: { resolveJsonModule?: boolean };
    };
    expect(tsconfig.extends).toBe("@tsconfig/svelte/tsconfig.json");
    expect(tsconfig.compilerOptions.resolveJsonModule).toBe(true);
    expect(getFile(files, "src/app.d.ts")).toContain(
      '/// <reference types="@ankred/toolkit-dev/env" />',
    );
  });

  test("tauri: 既定（pubkey 未設定）ではローカルビルド安全構成・6種有効アイコン・ci.yml・tauriCompat を生成する", () => {
    const opts = buildDefaultOptions("demo-desktop", {
      projectType: "tauri",
      language: "ts",
      framework: "svelte-vite",
      ui: "aquarim",
      tauriUpdater: true,
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).not.toContain(".github/workflows/release.yml");
    expect(paths).not.toContain(".github/workflows/deploy-site.yml");
    expect(paths).toContain("src/core/tauriCompat.ts");
    expect(getFile(files, "src/core/tauriCompat.ts")).toContain('"aquarim"');
    expect(getFile(files, "src/core/tauriCompat.ts")).not.toContain(
      "@ankred/toolkit-ui",
    );
    expect(getFile(files, "src/App.svelte")).toContain("fetchAppStatus");
    expect(getFile(files, "src/App.svelte")).toContain(
      "createTauriWindowAdapter",
    );
    expect(getFile(files, "vite.config.ts")).toContain(
      "aquarimVitePlugin({ injectZeroFouc: false })",
    );

    // pubkey 未設定時は Updater 依存と plugins.updater を出力しない
    const pkg = JSON.parse(getFile(files, "package.json")) as {
      dependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    expect(pkg.dependencies["@tauri-apps/plugin-updater"]).toBeUndefined();
    expect(pkg.scripts["tauri"]).toBeUndefined();
    expect(pkg.scripts["dev"]).toBe("bun --bun vite");

    expect(paths).toContain("src-tauri/rustfmt.toml");
    expect(paths).toContain("src-tauri/clippy.toml");
    expect(getFile(files, "src-tauri/rustfmt.toml")).toContain(
      'style_edition = "2024"',
    );
    expect(getFile(files, "src-tauri/clippy.toml")).toContain(
      "allow-unwrap-in-tests = true",
    );

    const cargoToml = getFile(files, "src-tauri/Cargo.toml");
    expect(cargoToml).not.toContain("tauri-plugin-updater");
    expect(cargoToml).toContain("publish = false");
    expect(cargoToml).toContain('unsafe_op_in_unsafe_fn = "deny"');
    expect(cargoToml).toContain('undocumented_unsafe_blocks = "warn"');

    const tauriConf = JSON.parse(
      getFile(files, "src-tauri/tauri.conf.json"),
    ) as {
      app: { security: { csp: string | null } };
      bundle: { createUpdaterArtifacts: boolean; icon: string[] };
      plugins?: { updater?: unknown };
    };
    expect(tauriConf.app.security.csp).toBe(DEFAULT_TAURI_CSP);
    expect(tauriConf.bundle.createUpdaterArtifacts).toBe(false);
    expect(tauriConf.bundle.icon).toEqual([
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico",
    ]);
    expect(tauriConf.plugins?.updater).toBeUndefined();

    // Tauri アイコン 6 ファイルのバイナリヘッダ厳格検証
    const png32 = decodeBase64File(getFile(files, "src-tauri/icons/32x32.png"));
    const png128 = decodeBase64File(
      getFile(files, "src-tauri/icons/128x128.png"),
    );
    const png256 = decodeBase64File(
      getFile(files, "src-tauri/icons/128x128@2x.png"),
    );
    const iconPng = decodeBase64File(
      getFile(files, "src-tauri/icons/icon.png"),
    );
    const iconIco = decodeBase64File(
      getFile(files, "src-tauri/icons/icon.ico"),
    );
    const iconIcns = decodeBase64File(
      getFile(files, "src-tauri/icons/icon.icns"),
    );

    assertValidPng(png32, 32, 32);
    assertValidPng(png128, 128, 128);
    assertValidPng(png256, 256, 256);
    assertValidPng(iconPng, 256, 256);

    // ICO ヘッダ (ICONDIR + ICONDIRENTRY + 32x32 PNG)
    expect(iconIco.readUInt16LE(0)).toBe(0);
    expect(iconIco.readUInt16LE(2)).toBe(1);
    expect(iconIco.readUInt16LE(4)).toBe(1);
    expect(iconIco[6]).toBe(32);
    expect(iconIco[7]).toBe(32);
    expect(iconIco.readUInt16LE(12)).toBe(32);
    expect(iconIco.readUInt32LE(14)).toBe(iconIco.length - 22);
    expect(iconIco.readUInt32LE(18)).toBe(22);
    assertValidPng(iconIco.subarray(22), 32, 32);

    // ICNS ヘッダ ("icns" + totalSize + "ic07" + entrySize + 128x128 PNG)
    expect(iconIcns.subarray(0, 4).toString("ascii")).toBe("icns");
    expect(iconIcns.readUInt32BE(4)).toBe(iconIcns.length);
    expect(iconIcns.subarray(8, 12).toString("ascii")).toBe("ic07");
    expect(iconIcns.readUInt32BE(12)).toBe(iconIcns.length - 8);
    assertValidPng(iconIcns.subarray(16), 128, 128);

    // Tauri ci.yml の単一ワークフロー・最小権限・draft/finalize/fix-updater-json 確認
    const ciYml = getFile(files, ".github/workflows/ci.yml");
    const parsedCiYml = Bun.YAML.parse(ciYml) as {
      permissions?: { contents?: string };
      on: {
        push: { branches: string[]; tags: string[] };
        workflow_dispatch: {
          inputs: {
            prerelease: {
              default: string;
              type: string;
              options: string[];
            };
            deploy_site?: {
              type: string;
              default: boolean;
            };
          };
        };
      };
      jobs: Record<
        string,
        {
          if?: string;
          needs?: string | string[];
          outputs?: Record<string, string>;
          steps?: Array<{
            uses?: string;
            run?: string;
            with?: Record<string, unknown>;
          }>;
        }
      >;
    };
    expect(parsedCiYml.permissions?.contents).toBe("read");
    expect(parsedCiYml.on.push.branches).toEqual(["prime", "develop"]);
    expect(parsedCiYml.on.workflow_dispatch.inputs.prerelease.type).toBe(
      "choice",
    );
    expect(parsedCiYml.on.workflow_dispatch.inputs.prerelease.default).toBe(
      "auto",
    );
    expect(parsedCiYml.on.workflow_dispatch.inputs.prerelease.options).toEqual([
      "auto",
      "true",
      "false",
    ]);
    expect(parsedCiYml.on.workflow_dispatch.inputs.deploy_site?.type).toBe(
      "boolean",
    );
    expect(Object.keys(parsedCiYml.jobs)).toEqual([
      "verify",
      "prepare-release",
      "build-tauri",
      "finalize-release",
      "deploy-site",
    ]);
    expect(ciYml).toContain("ci-release --draft");
    expect(ciYml).toContain("ci-release --finalize --fix-updater-json");
    const tauriActionStep = parsedCiYml.jobs["build-tauri"]?.steps?.find((s) =>
      s.uses?.startsWith("tauri-apps/tauri-action"),
    );
    expect(tauriActionStep?.with?.["includeUpdaterJson"]).toBe(false);
  });

  test("tauri + updater ON かつ pubkey 指定時は Updater プラグインと設定を完全出力する", () => {
    const opts = buildDefaultOptions("demo-with-upd", {
      projectType: "tauri",
      framework: "svelte-vite",
      tauriUpdater: true,
      tauriUpdaterPubkey: "dW50cnVzdGVkIGNvbW1lbnQ6IHB1YmtleQ==",
    });
    const files = generateScaffoldFiles(opts);
    assertAllStructuredFilesValid(files);

    const cargoToml = getFile(files, "src-tauri/Cargo.toml");
    expect(cargoToml).toContain('tauri-plugin-updater = "2"');
    expect(cargoToml).toContain('tauri-plugin-process = "2"');

    const tauriConf = JSON.parse(
      getFile(files, "src-tauri/tauri.conf.json"),
    ) as {
      bundle: { createUpdaterArtifacts: boolean };
      plugins?: { updater?: { pubkey: string } };
    };
    expect(tauriConf.bundle.createUpdaterArtifacts).toBe(true);
    expect(tauriConf.plugins?.updater?.pubkey).toBe(
      "dW50cnVzdGVkIGNvbW1lbnQ6IHB1YmtleQ==",
    );

    const ciParsed = Bun.YAML.parse(
      getFile(files, ".github/workflows/ci.yml"),
    ) as {
      jobs: {
        "build-tauri": {
          steps: Array<{ uses?: string; with?: Record<string, unknown> }>;
        };
      };
    };
    const tauriActionStep = ciParsed.jobs["build-tauri"].steps.find((s) =>
      s.uses?.startsWith("tauri-apps/tauri-action"),
    );
    expect(tauriActionStep?.with?.["includeUpdaterJson"]).toBe(true);
  });

  test("bun-lib (ts / js+checkJs) は jsconfig.json ではなく tsconfig.json を出力し自動プレリリース対応となる", () => {
    const tsFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-lib", {
        projectType: "bun-lib",
        language: "ts",
      }),
    );
    assertAllStructuredFilesValid(tsFiles);
    expect(tsFiles.map((f) => f.path)).toContain("tsconfig.json");
    expect(tsFiles.map((f) => f.path)).toContain("knip.json");
    expect(tsFiles.map((f) => f.path)).toContain("bunfig.toml");
    expect(tsFiles.map((f) => f.path)).toContain(".gitattributes");
    expect(tsFiles.map((f) => f.path)).toContain("tests/hello.test.ts");

    const tsPkg = JSON.parse(getFile(tsFiles, "package.json")) as {
      bin: Record<string, string>;
      scripts: Record<string, string>;
    };
    expect(tsPkg.bin["demo-lib"]).toBe("cli.ts");
    expect(tsPkg.scripts["prepublishOnly"]).toContain("ank-dev assert-stable");
    expect(tsPkg.scripts["release"]).toBe("ank-release");
    expect(tsPkg.scripts["update"]).toBeUndefined();
    expect(tsPkg.scripts["release:pre"]).toBeUndefined();

    expect(tsFiles.map((f) => f.path)).not.toContain(
      ".github/workflows/release.yml",
    );
    const ciRaw = getFile(tsFiles, ".github/workflows/ci.yml");
    expect(ciRaw).toContain("ankred/toolkit-dev ci-release --npm");
    const ciParsed = Bun.YAML.parse(ciRaw) as {
      permissions?: { contents?: string };
      on: {
        push: { branches: string[] };
        workflow_dispatch: {
          inputs: { prerelease: { type: string; default: string } };
        };
      };
      jobs: {
        release: { permissions?: { contents?: string; "id-token"?: string } };
      };
    };
    expect(ciParsed.permissions?.contents).toBe("read");
    expect(ciParsed.jobs.release.permissions?.["id-token"]).toBe("write");
    expect(ciParsed.on.push.branches).toEqual(["prime", "develop"]);
    expect(ciParsed.on.workflow_dispatch.inputs.prerelease.type).toBe("choice");
    expect(ciParsed.on.workflow_dispatch.inputs.prerelease.default).toBe(
      "auto",
    );

    const jsFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-lib-js", {
        projectType: "bun-lib",
        language: "js",
        jsCheckJs: true,
      }),
    );
    assertAllStructuredFilesValid(jsFiles);
    expect(jsFiles.map((f) => f.path)).toContain("tsconfig.json");
    expect(jsFiles.map((f) => f.path)).not.toContain("jsconfig.json");
    const jsTsConfig = JSON.parse(getFile(jsFiles, "tsconfig.json")) as {
      compilerOptions: Record<string, unknown>;
    };
    expect(jsTsConfig.compilerOptions["allowJs"]).toBe(true);
    expect(jsTsConfig.compilerOptions["checkJs"]).toBe(true);
    expect(jsTsConfig.compilerOptions["noEmit"]).toBe(true);
    expect(jsTsConfig.compilerOptions["noUncheckedIndexedAccess"]).toBe(true);
    expect(
      jsTsConfig.compilerOptions["noPropertyAccessFromIndexSignature"],
    ).toBe(true);
    expect(jsTsConfig.compilerOptions["verbatimModuleSyntax"]).toBe(true);
    expect(jsFiles.map((f) => f.path)).toContain("tests/hello.test.js");
  });

  test("rust-crate は純粋 Rust 構成・最小権限 CI・自動プレリリース release.yml を生成する", () => {
    const files = generateScaffoldFiles({
      ...buildDefaultOptions("sample-crate", {
        projectType: "rust-crate",
      }),
      // 入力境界（buildDefaultOptions）を迂回してもテンプレート層で Rust 2024 キーワードを安全に crate_gen 化できることを検証
      name: "gen",
    });
    assertAllStructuredFilesValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("Cargo.toml");
    expect(paths).toContain("rustfmt.toml");
    expect(paths).toContain("clippy.toml");
    expect(paths).toContain(".gitattributes");
    expect(paths).not.toContain("bunfig.toml");
    expect(paths).toContain("src/lib.rs");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).not.toContain(".github/workflows/release.yml");
    expect(paths).not.toContain("package.json");

    // Rust 2024 キーワード "gen" が安全に crate_gen として扱われる
    expect(getFile(files, "src/lib.rs")).toContain(
      'format_greeting("crate_gen")',
    );
    expect(getFile(files, "Cargo.toml")).toContain('missing_docs = "warn"');

    const rustCiYml = getFile(files, ".github/workflows/ci.yml");
    expect(rustCiYml).not.toContain("@ankred/toolkit-dev@latest");
    expect(rustCiYml).toContain("ci-release --crates");
    expect(rustCiYml).toContain("rust-lang/crates-io-auth-action@v1");
    expect(rustCiYml).toContain("ci-release --publish-crates-only");
    const ciParsed = Bun.YAML.parse(rustCiYml) as {
      permissions?: { contents?: string };
      on: {
        push: { branches: string[] };
        workflow_dispatch: {
          inputs: { prerelease: { type: string; default: string } };
        };
      };
      jobs: {
        release: { permissions?: { contents?: string; "id-token"?: string } };
      };
    };
    expect(ciParsed.permissions?.contents).toBe("read");
    expect(ciParsed.jobs.release.permissions?.["id-token"]).toBe("write");
    expect(ciParsed.on.push.branches).toEqual(["prime", "develop"]);
    expect(ciParsed.on.workflow_dispatch.inputs.prerelease.type).toBe("choice");
    expect(ciParsed.on.workflow_dispatch.inputs.prerelease.default).toBe(
      "auto",
    );
  });

  test("特殊文字（quote / <script> / 改行 / バックスラッシュ）を全種別テンプレートへ安全にエスケープ展開できる", () => {
    const evilTitle = "Evil \"App\" 'One' <script>alert(1)</script>\nLine2";
    const evilDesc = 'Desc "quoted" \\ </script>\n[injected]\nkey = "bad"';

    const cases = [
      {
        ...buildDefaultOptions("evil-web-svelte", {
          projectType: "web",
          framework: "svelte-vite",
        }),
        appTitle: evilTitle,
        description: evilDesc,
      },
      {
        ...buildDefaultOptions("evil-web-vanilla", {
          projectType: "web",
          framework: "vanilla",
        }),
        appTitle: evilTitle,
        description: evilDesc,
      },
      {
        ...buildDefaultOptions("evil-tauri", {
          projectType: "tauri",
          framework: "svelte-vite",
        }),
        appTitle: evilTitle,
        description: evilDesc,
      },
      {
        ...buildDefaultOptions("evil-bun", {
          projectType: "bun-lib",
        }),
        appTitle: evilTitle,
        description: evilDesc,
      },
      {
        ...buildDefaultOptions("evil-rust", {
          projectType: "rust-crate",
        }),
        appTitle: evilTitle,
        description: evilDesc,
      },
    ];

    for (const opts of cases) {
      const files = generateScaffoldFiles(opts);
      assertAllStructuredFilesValid(files);

      for (const file of files) {
        if (file.content.startsWith("base64:")) continue;
        // HTML / SVG / Markdown / Svelte / JS / TS に生 <script>alert(1)</script> や未エスケープ注入が残らない
        if (
          file.path.endsWith(".html") ||
          file.path.endsWith(".svg") ||
          file.path.endsWith(".md") ||
          file.path.endsWith(".svelte") ||
          file.path.endsWith(".ts") ||
          file.path.endsWith(".js")
        ) {
          expect(file.content).not.toContain("<script>alert(1)</script>");
          expect(file.content).not.toContain("</script>\n[injected]");
        }
        if (file.path.endsWith(".rs")) {
          expect(file.content).not.toContain("\nLine2");
          expect(file.content).not.toContain("\n[injected]");
          if (
            file.path.endsWith("commands/mod.rs") ||
            file.path.endsWith("services/mod.rs")
          ) {
            expect(file.content).toContain('Evil \\"App\\"');
            expect(file.content).toContain("\\nLine2");
          }
        }
        if (file.path.endsWith(".svelte")) {
          const closingCount = file.content.split("</script>").length - 1;
          expect(closingCount).toBe(1);
        }
        if (file.path === "index.html") {
          const titleMatch = /<title>([^<]*)<\/title>/.exec(file.content);
          expect(titleMatch).not.toBeNull();
          expect(titleMatch?.[1]).not.toContain("\n");
          expect(titleMatch?.[1]).toContain("&lt;script&gt;");
        }
      }
    }

    // Cargo.toml が TOML として正しく description を保持し、[injected] セクションが生成されないこと
    const tauriCase = cases.find((c) => c.name === "evil-tauri");
    expect(tauriCase).toBeDefined();
    const tauriFiles = generateScaffoldFiles(tauriCase!);
    const parsedTauriCargo = Bun.TOML.parse(
      getFile(tauriFiles, "src-tauri/Cargo.toml"),
    ) as { package: { description: string }; injected?: unknown };
    expect(parsedTauriCargo.package.description).toBe(evilDesc);
    expect(parsedTauriCargo.injected).toBeUndefined();

    const rustCase = cases.find((c) => c.name === "evil-rust");
    expect(rustCase).toBeDefined();
    const rustFiles = generateScaffoldFiles(rustCase!);
    const parsedRustCargo = Bun.TOML.parse(
      getFile(rustFiles, "Cargo.toml"),
    ) as {
      package: { description: string };
      injected?: unknown;
    };
    expect(parsedRustCargo.package.description).toBe(evilDesc);
    expect(parsedRustCargo.injected).toBeUndefined();
    // src/lib.rs 先頭の doc コメントが改行脱出していないこと
    const firstLibLine = getFile(rustFiles, "src/lib.rs").split("\n")[0] ?? "";
    expect(firstLibLine.startsWith("//! ")).toBe(true);
    expect(getFile(rustFiles, "src/lib.rs")).not.toContain("\n[injected]");
  });

  test("UNLICENSED 指定時は全種別でプロプライエタリ LICENSE・publish=false・Private 強制ガードを出力する", () => {
    for (const projectType of [
      "web",
      "tauri",
      "bun-lib",
      "rust-crate",
    ] as const) {
      const files = generateScaffoldFiles(
        buildDefaultOptions(`priv-${projectType}`, {
          projectType,
          license: "UNLICENSED",
        }),
      );
      assertAllStructuredFilesValid(files);

      expect(getFile(files, "LICENSE")).toBe(PROPRIETARY_LICENSE_TEXT);
      const readme = getFile(files, "README.md");
      expect(readme).toContain("Copyright (c) ANKRED. All Rights Reserved.");
      expect(readme).toContain("UNLICENSED");
      expect(readme).not.toContain("Copyleft");

      if (projectType === "tauri" || projectType === "rust-crate") {
        const cargoPath =
          projectType === "tauri" ? "src-tauri/Cargo.toml" : "Cargo.toml";
        const parsedCargo = Bun.TOML.parse(getFile(files, cargoPath)) as {
          package: {
            publish?: boolean;
            license?: string;
            "license-file"?: string;
          };
        };
        expect(parsedCargo.package.publish).toBe(false);
        expect(parsedCargo.package.license).toBeUndefined();
        expect(parsedCargo.package["license-file"]).toBe(
          projectType === "tauri" ? "../LICENSE" : "LICENSE",
        );
      }

      expect(
        files.some((f) => f.path === ".github/workflows/release.yml"),
      ).toBe(false);
      expect(files.some((f) => f.path === ".github/workflows/deploy.yml")).toBe(
        false,
      );
      expect(
        files.some((f) => f.path === ".github/workflows/deploy-site.yml"),
      ).toBe(false);
      const ciYml = getFile(files, ".github/workflows/ci.yml");
      expect(ciYml).toContain("--require-private");
      if (projectType === "bun-lib") {
        const pkg = JSON.parse(getFile(files, "package.json")) as {
          scripts: Record<string, string>;
        };
        expect(pkg.scripts["prepublishOnly"]).toBeUndefined();
      }
      if (projectType === "tauri") {
        expect(ciYml).toContain("ci-release --draft --require-private");
        expect(ciYml).toContain("ci-release --finalize --require-private");
        expect(ciYml).not.toContain("--fix-updater-json");
        expect(ciYml).not.toContain("deploy-site");
      }
    }
  });

  test("GPL-3.0-only 指定時は全種別で GNU GPL v3.0 LICENSE と Copyleft 表記を生成する", async () => {
    const expectedLicense = (
      await Bun.file(new URL("../LICENSE", import.meta.url)).text()
    ).replace(/\r\n/g, "\n");
    const normalizedExpected = expectedLicense.endsWith("\n")
      ? expectedLicense
      : `${expectedLicense}\n`;

    for (const projectType of [
      "web",
      "tauri",
      "bun-lib",
      "rust-crate",
    ] as const) {
      const files = generateScaffoldFiles(
        buildDefaultOptions(`demo-${projectType}`, { projectType }),
      );
      expect(getFile(files, "LICENSE")).toBe(normalizedExpected);
      const readme = getFile(files, "README.md");
      expect(readme).toContain(
        "本プロジェクトは [GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE) の下で公開されています。",
      );
      expect(readme).toContain("Copyleft 🄯 ANKRED All Rights Reversed.");
    }
  });

  test("MPL-2.0 指定時は全種別で Mozilla Public License 2.0 LICENSE とリンク表記を生成する", () => {
    for (const projectType of [
      "web",
      "tauri",
      "bun-lib",
      "rust-crate",
    ] as const) {
      const files = generateScaffoldFiles(
        buildDefaultOptions(`mpl-${projectType}`, {
          projectType,
          license: "MPL-2.0",
        }),
      );
      expect(getFile(files, "LICENSE")).toBe(MPL2_LICENSE_TEXT);
      expect(getFile(files, "README.md")).toContain(
        "本プロジェクトは [Mozilla Public License 2.0 (`MPL-2.0`)](./LICENSE) の下で公開されています。",
      );
    }
  });

  test("GPL-3.0-only / MPL-2.0 / UNLICENSED 以外のライセンス指定時は LICENSE を生成せず SPDX 表記のみ出力する", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-mit", {
        projectType: "bun-lib",
        license: "MIT",
      }),
    );
    expect(files.map((f) => f.path)).not.toContain("LICENSE");
    expect(getFile(files, "README.md")).toContain("`MIT`");
  });

  test("リポジトリ自身と全生成テンプレートで非リンク表記・.gitignore・CI/Release・README 分離が最新規約に準拠する", async () => {
    // template-bun 自身の検証
    const selfPkg = (await Bun.file(
      new URL("../package.json", import.meta.url),
    ).json()) as {
      bin: Record<string, string>;
      devDependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    expect(selfPkg.bin["ank-create"]).toBe("cli.ts");
    expect(selfPkg.bin["create-ankred"]).toBe("cli.ts");
    expect(selfPkg.devDependencies["@ankred/toolkit-dev"]).toBe("^1.6.1");
    expect(selfPkg.scripts["release"]).toBe("ank-release");
    expect(DEFAULT_VERSIONS.toolkitDev).toBe("^1.6.1");
    expect(DEFAULT_VERSIONS.aquarim).toBe("^1.0.1");
    expect(DEFAULT_VERSIONS.toolkitVr).toBe("2.2.1");

    const selfGitignore = await Bun.file(
      new URL("../.gitignore", import.meta.url),
    ).text();
    expect(selfGitignore).toContain(".worktrees/");
    expect(selfGitignore).toContain(".dev.vars");

    const selfCi = Bun.YAML.parse(
      await Bun.file(
        new URL("../.github/workflows/ci.yml", import.meta.url),
      ).text(),
    ) as {
      permissions?: { contents?: string };
      on: {
        push: { branches: string[] };
        workflow_dispatch: {
          inputs: { prerelease: { type: string; default: string } };
        };
      };
    };
    expect(selfCi.permissions?.contents).toBe("read");
    expect(selfCi.on.push.branches).toEqual(["prime"]);
    expect(selfCi.on.workflow_dispatch.inputs.prerelease.type).toBe("choice");
    expect(selfCi.on.workflow_dispatch.inputs.prerelease.default).toBe("auto");

    for (const relPath of ["../AGENTS.md", "../README.md"]) {
      const content = await Bun.file(new URL(relPath, import.meta.url)).text();
      expect(content).not.toContain("../docs/");
      expect(content).not.toContain("COMMON_AGENTS.md");
      expect(content).not.toContain("standards/");
      expect(content).not.toContain("DEVELOPMENT.md");
      expect(content).not.toContain("CODING_STANDARDS.md");
      expect(content).not.toMatch(/\]\(\.\.\/ankred-handler-one\//);
    }

    const selfReadme = await Bun.file(
      new URL("../README.md", import.meta.url),
    ).text();
    expect(selfReadme).toContain("./README/img/overview.svg");
    expect(selfReadme).toContain("./AGENTS.md");
    expect(selfReadme).toContain("Copyleft 🄯 ANKRED All Rights Reversed.");

    const selfAgents = await Bun.file(
      new URL("../AGENTS.md", import.meta.url),
    ).text();
    expect(selfAgents).not.toContain("Handler One");
    expect(selfAgents).not.toContain("Processor");
    expect(selfAgents).not.toContain("司令");
    expect(selfAgents).not.toContain("戦区");
    expect(selfAgents).not.toContain("作戦");
    expect(selfAgents).toContain("`../ankred-handler-one/README/agents.md`");
    expect(selfAgents).toContain("`../ankred-handler-one/README/common.md`");
    expect(selfAgents).toContain("## 4. 検証コマンド");

    // 全生成テンプレートの検証
    for (const projectType of [
      "web",
      "tauri",
      "bun-lib",
      "rust-crate",
    ] as const) {
      const files = generateScaffoldFiles(
        buildDefaultOptions(`demo-docs-${projectType}`, { projectType }),
      );
      for (const file of files) {
        if (file.content.startsWith("base64:")) continue;
        expect(file.content).not.toContain("../docs/");
        expect(file.content).not.toContain("COMMON_AGENTS.md");
        expect(file.content).not.toContain("standards/");
        expect(file.content).not.toMatch(/\]\(\.\.\/ankred-handler-one\//);
      }
      const paths = files.map((f) => f.path);
      expect(paths).not.toContain("README/DEVELOPMENT.md");
      expect(paths).not.toContain("README/CODING_STANDARDS.md");
      expect(paths).not.toContain("README/ARCHITECTURE.md");

      const gitignore = getFile(files, ".gitignore");
      expect(gitignore).toContain(".worktrees/");
      expect(gitignore).toContain(".dev.vars");
      expect(gitignore).toContain("!.dev.vars.example");

      const agentsMd = getFile(files, "AGENTS.md");
      expect(agentsMd).toContain("`../ankred-handler-one/README/agents.md`");
      expect(agentsMd).toContain("`../ankred-handler-one/README/common.md`");
      if (projectType === "web" || projectType === "tauri") {
        expect(agentsMd).toContain(
          "`../ankred-handler-one/README/web-svelte.md`",
        );
      } else {
        expect(agentsMd).not.toContain("web-svelte.md");
      }
      if (projectType === "tauri" || projectType === "rust-crate") {
        expect(agentsMd).toContain(
          "`../ankred-handler-one/README/rust-tauri.md`",
        );
      } else {
        expect(agentsMd).not.toContain("rust-tauri.md");
      }
      expect(agentsMd).not.toContain("Handler One");
      expect(agentsMd).not.toContain("Processor");
      expect(agentsMd).not.toContain("司令");
      expect(agentsMd).not.toContain("アンダーテイカー");
      expect(agentsMd).not.toContain("戦区");
      expect(agentsMd).not.toContain("作戦");
      expect(agentsMd).not.toContain("DEVELOPMENT.md");
      expect(agentsMd).not.toContain("CODING_STANDARDS.md");
      expect(agentsMd).not.toContain("bun run context");
      expect(files.some((f) => f.path === "CLAUDE.md")).toBe(false);
      expect(files.some((f) => f.path === "GEMINI.md")).toBe(false);
      const readmeMd = getFile(files, "README.md");
      expect(readmeMd).toContain(`ANKRED — "Creative be FREE"`);
      expect(readmeMd).toContain("./README/img/overview.svg");
      expect(readmeMd).toContain("./AGENTS.md");
      expect(readmeMd).not.toContain("DEVELOPMENT.md");
      expect(readmeMd).not.toContain("CODING_STANDARDS.md");
      const pkgFile = files.find((f) => f.path === "package.json");
      if (pkgFile) {
        const pkg = JSON.parse(pkgFile.content) as {
          scripts: Record<string, string>;
          toolkitDev: Record<string, unknown>;
          devDependencies: Record<string, string>;
        };
        expect(pkg.scripts["context"]).toBeUndefined();
        expect(pkg.toolkitDev["context"]).toBeUndefined();
        expect(pkg.scripts["update"]).toBeUndefined();
        expect(pkg.scripts["release"]).toBe("ank-release");
        expect(pkg.scripts["release:pre"]).toBeUndefined();
        expect(pkg.scripts["release:patch"]).toBeUndefined();
        expect(pkg.scripts["release:minor"]).toBeUndefined();
        expect(pkg.scripts["release:major"]).toBeUndefined();
        expect(pkg.scripts["release:r"]).toBeUndefined();
        expect(pkg.devDependencies["@ankred/toolkit-dev"]).toBe("^1.6.1");
      }
      if (projectType === "web" || projectType === "tauri") {
        expect(agentsMd).toContain("chrome-devtools");
      }
      if (projectType === "tauri") {
        expect(agentsMd).toContain("lts/v<MAJOR>");
      } else {
        expect(agentsMd).not.toContain("lts/v<MAJOR>");
      }

      expect(getFile(files, "README/img/overview.svg")).toContain("<svg");
    }
  });
});

describe("generateScaffoldFiles: Web / PWA 標準 4 点セットと出荷配備", () => {
  test.each([
    ["svelte-vite", "public", "index.html"],
    ["vanilla", "public", "index.html"],
  ] as const)(
    "web + %s は manifest・画像・セーフエリア・View Transitions を備える",
    (framework, dir, htmlPath) => {
      const files = generateScaffoldFiles(
        buildDefaultOptions(`demo-pwa-${framework}`, {
          projectType: "web",
          framework,
          description: "PWA の説明",
        }),
      );
      assertAllStructuredFilesValid(files);

      const manifest = JSON.parse(
        getFile(files, `${dir}/manifest.webmanifest`),
      ) as {
        description: string;
        display_override: string[];
        icons: Array<{ src: string; sizes: string }>;
        screenshots: Array<{ src: string; sizes: string; form_factor: string }>;
      };
      expect(manifest.description).toBe("PWA の説明");
      expect(manifest.display_override).toEqual([
        "window-controls-overlay",
        "standalone",
      ]);
      expect(manifest.screenshots.map((s) => s.form_factor).sort()).toEqual([
        "narrow",
        "wide",
      ]);
      for (const image of [...manifest.icons, ...manifest.screenshots]) {
        const [w, h] = image.sizes.split("x").map(Number);
        assertValidPng(
          decodeBase64File(getFile(files, `${dir}/${image.src}`)),
          w ?? 0,
          h ?? 0,
        );
      }

      const html = getFile(files, htmlPath);
      expect(html).toContain("viewport-fit=cover");
      expect(html).toContain(
        '<link rel="manifest" href="./manifest.webmanifest" />',
      );
      expect(html).toContain(
        '<meta name="description" content="PWA の説明" />',
      );

      const css = getFile(files, "src/pwa.css");
      expect(css).toContain("env(safe-area-inset-top, 0px)");
      expect(css).toContain("env(titlebar-area-height, 0px)");
      expect(css).toContain("@view-transition");
      expect(css).toContain("prefers-reduced-motion: reduce");

      expect(getFile(files, "src/core/viewTransition.ts")).toContain(
        'typeof document.startViewTransition !== "function"',
      );
      const entry = getFile(files, "src/main.ts");
      expect(entry).toContain("pwa.css");
      if (framework === "svelte-vite") {
        expect(getFile(files, "src/App.svelte")).toContain("runViewTransition");
      } else {
        expect(entry).toContain("runViewTransition(() =>");
      }
    },
  );

  test("Tauri では PWA ファイルを生成しない", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-tauri-nopwa", { projectType: "tauri" }),
    );
    const paths = files.map((f) => f.path);
    expect(paths).not.toContain("public/manifest.webmanifest");
    expect(paths).not.toContain("src/pwa.css");
    expect(getFile(files, "index.html")).not.toContain("viewport-fit=cover");
  });

  test("Cloudflare Pages 配備は単一 ci.yml 内で deploy_target に連動し、安定版のみ本番へ配備する", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-deploy", {
        projectType: "web",
        webDeploy: "cloudflare-pages",
      }),
    );
    expect(files.some((f) => f.path === ".github/workflows/deploy.yml")).toBe(
      false,
    );
    expect(files.some((f) => f.path === ".github/workflows/release.yml")).toBe(
      false,
    );
    const yml = getFile(files, ".github/workflows/ci.yml");
    const wf = Bun.YAML.parse(yml) as {
      on: {
        push: { branches: string[]; tags: string[] };
        workflow_dispatch: {
          inputs: {
            prerelease: { type: string; options: string[] };
            deploy_target: { type: string; options: string[] };
          };
        };
      };
      jobs: {
        release: { outputs?: Record<string, string> };
        deploy: { if: string; steps: Array<{ with?: { command?: string } }> };
      };
    };
    expect(wf.on.push.branches).toEqual(["prime"]);
    expect(wf.on.push.tags).toEqual(["v*"]);
    expect(wf.on.workflow_dispatch.inputs.deploy_target.type).toBe("choice");
    expect(wf.on.workflow_dispatch.inputs.deploy_target.options).toEqual([
      "auto",
      "preview",
      "production",
    ]);
    expect(wf.jobs.release.outputs?.["deploy_target"]).toBe(
      "${{ steps.release.outputs.deploy_target }}",
    );
    expect(yml).toContain('ci-release --prerelease "$INPUT_PRERELEASE"');
    expect(yml).toContain('--deploy-target "$INPUT_DEPLOY_TARGET"');
    expect(wf.jobs.deploy.steps.at(-1)?.with?.command).toBe(
      "pages deploy dist --project-name=demo-deploy --branch=${{ needs.release.outputs.deploy_target == 'production' && 'prime' || 'preview' }}",
    );
    expect(getFile(files, "public/_headers")).toContain(
      "X-Content-Type-Options: nosniff",
    );

    const ciOnlyFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-ci-only", {
        projectType: "web",
        webDeploy: "ci-only",
      }),
    );
    const ciOnly = ciOnlyFiles.map((f) => f.path);
    expect(ciOnly).toContain(".github/workflows/ci.yml");
    expect(ciOnly).not.toContain(".github/workflows/deploy.yml");
    expect(ciOnly).not.toContain("public/_headers");
    const ciOnlyYml = getFile(ciOnlyFiles, ".github/workflows/ci.yml");
    expect(ciOnlyYml).toContain("ci-release --prerelease");
    expect(ciOnlyYml).not.toContain("deploy_target");
  });
});

describe("generateScaffoldFiles: Public Tauri の配布サイトと Linux 名称", () => {
  test("Public Tauri は <repo>.ank.red の配布サイトと単一 ci.yml 内 deploy-site ジョブを生成する", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-desk", {
        projectType: "tauri",
        appTitle: "デモ デスク",
        license: "GPL-3.0-only",
      }),
    );
    assertAllStructuredFilesValid(files);
    expect(files.some((f) => f.path === ".github/workflows/release.yml")).toBe(
      false,
    );
    expect(
      files.some((f) => f.path === ".github/workflows/deploy-site.yml"),
    ).toBe(false);
    expect(getFile(files, "site/CNAME")).toBe("demo-desk.ank.red\n");
    const site = getFile(files, "site/index.html");
    expect(site).toContain(
      'href="https://github.com/Ank-red/demo-desk/releases/latest"',
    );
    expect(site).toContain("デモ デスク");
    expect(site).toContain(`ANKRED — "Creative be FREE"`);

    const ci = Bun.YAML.parse(getFile(files, ".github/workflows/ci.yml")) as {
      jobs: {
        "deploy-site": {
          needs: string[];
          if: string;
          steps: Array<{ with?: { path?: string } }>;
        };
      };
    };
    expect(ci.jobs["deploy-site"].needs).toEqual([
      "verify",
      "prepare-release",
      "finalize-release",
    ]);
    expect(ci.jobs["deploy-site"].if).toContain("is_prerelease != 'true'");
    expect(ci.jobs["deploy-site"].if).toContain("inputs.deploy_site == true");
    expect(
      ci.jobs["deploy-site"].steps.find((s) => s.with?.path === "site"),
    ).toBeDefined();
  });

  test("Linux は英字の実行ファイル名と、表示名を記載した .desktop を分離する", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-desk", {
        projectType: "tauri",
        appTitle: "デモ デスク",
      }),
    );
    const conf = JSON.parse(getFile(files, "src-tauri/tauri.conf.json")) as {
      mainBinaryName: string;
      bundle: {
        linux: {
          deb: { desktopTemplate: string };
          rpm: { desktopTemplate: string };
        };
      };
    };
    expect(conf.mainBinaryName).toBe("demo-desk");
    expect(conf.bundle.linux.deb.desktopTemplate).toBe(
      "linux/demo-desk.desktop",
    );
    expect(conf.bundle.linux.rpm.desktopTemplate).toBe(
      "linux/demo-desk.desktop",
    );
    const desktop = getFile(files, "src-tauri/linux/demo-desk.desktop");
    expect(desktop).toContain("Name=デモ デスク\n");
    expect(desktop).toContain("Exec=demo-desk\n");
    expect(desktop).toContain("Icon=demo-desk\n");
  });

  test("UNLICENSED（Private）の Tauri は配布サイトを生成しない", () => {
    const paths = generateScaffoldFiles(
      buildDefaultOptions("demo-private", {
        projectType: "tauri",
        license: "UNLICENSED",
      }),
    ).map((f) => f.path);
    expect(paths.some((p) => p.startsWith("site/"))).toBe(false);
    expect(paths).not.toContain(".github/workflows/deploy-site.yml");
    expect(paths).toContain("src-tauri/linux/demo-private.desktop");
  });
});

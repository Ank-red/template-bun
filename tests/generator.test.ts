import { describe, expect, test } from "bun:test";
import { generateScaffoldFiles } from "../tools/generator.ts";
import { buildDefaultOptions } from "../tools/prompt.ts";
import { DEFAULT_VERSIONS, type GeneratedFile } from "../tools/types.ts";

function getFile(files: readonly GeneratedFile[], relPath: string): string {
  const hit = files.find((f) => f.path === relPath);
  if (!hit) {
    throw new Error(`期待したファイルが生成されていません: ${relPath}`);
  }
  return hit.content;
}

function assertAllJsonValid(files: readonly GeneratedFile[]): void {
  for (const file of files) {
    if (file.path.endsWith(".json")) {
      expect(() => JSON.parse(file.content)).not.toThrow();
    }
  }
}

describe("generateScaffoldFiles: 全プロジェクト種別マトリクス", () => {
  test("web + svelte-vite + ts + beercss + cloudflare-pages", () => {
    const opts = buildDefaultOptions("demo-web", {
      projectType: "web",
      language: "ts",
      framework: "svelte-vite",
      ui: "beercss",
      webDeploy: "cloudflare-pages",
    });
    const files = generateScaffoldFiles(opts);
    assertAllJsonValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("vite.config.ts");
    expect(paths).toContain("tsconfig.json");
    expect(paths).toContain("wrangler.toml");
    expect(paths).toContain(".github/workflows/deploy.yml");
    expect(paths.some((p) => p.startsWith("src-tauri/"))).toBe(false);

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      author: {
        name: string;
        url: string;
        social: { x: string; misskey: string };
      };
      scripts: Record<string, string>;
      dependencies: Record<string, string>;
    };
    expect(pkg.author.social).toEqual({
      x: "https://x.com/_ankred",
      misskey: "https://misskey.io/@Ankred",
    });
    expect(pkg.scripts.check).toContain("bun fmt");
    expect(pkg.scripts["check:ci"]).toContain("bun fmt --check");
    expect(pkg.scripts.update).toBe("ank-update");
    expect(pkg.scripts.tauri).toBeUndefined();
    expect(pkg.dependencies.beercss).toBeDefined();

    expect(getFile(files, "src/vite-env.d.ts")).toContain(
      'import type {} from "beercss";',
    );
    expect(getFile(files, "AGENTS.md")).toContain(
      "../ankred-handler-one/COMMON_AGENTS.md",
    );
    expect(getFile(files, "AGENTS.md")).toContain("Handler One（PM）");
    expect(getFile(files, "AGENTS.md")).toContain("Processor（Undertaker）");
  });

  test("web + sveltekit + ts + none + ci-only", () => {
    const opts = buildDefaultOptions("demo-kit", {
      projectType: "web",
      language: "ts",
      framework: "sveltekit",
      ui: "none",
      webDeploy: "ci-only",
      useCommonDocs: false,
    });
    const files = generateScaffoldFiles(opts);
    assertAllJsonValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("svelte.config.js");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).not.toContain("wrangler.toml");
    expect(paths).not.toContain(".github/workflows/deploy.yml");
    expect(getFile(files, "AGENTS.md")).not.toContain(
      "../ankred-handler-one/COMMON_AGENTS.md",
    );
  });

  test("web + vanilla + js (checkJs 無効)", () => {
    const opts = buildDefaultOptions("demo-vanilla", {
      projectType: "web",
      language: "js",
      framework: "vanilla",
      ui: "none",
      webDeploy: "ci-only",
      jsCheckJs: false,
    });
    const files = generateScaffoldFiles(opts);
    assertAllJsonValid(files);

    const paths = files.map((f) => f.path);
    expect(paths).toContain("vite.config.js");
    expect(paths).toContain("src/main.js");
    expect(paths).not.toContain("tsconfig.json");

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.check).toBe("bun fmt");
    expect(pkg.scripts["check:ci"]).toBe("bun fmt --check");
  });

  test("tauri + sveltekit + ts + beercss + updater ON", () => {
    const opts = buildDefaultOptions("demo-desktop", {
      projectType: "tauri",
      language: "ts",
      framework: "sveltekit",
      ui: "beercss",
      tauriUpdater: true,
    });
    const files = generateScaffoldFiles(opts);
    assertAllJsonValid(files);

    const pkg = JSON.parse(getFile(files, "package.json")) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.tauri).toBeUndefined();
    expect(pkg.scripts["tauri:dev"]).toBeUndefined();
    expect(pkg.scripts.update).toBe("ank-update");

    const releaseYml = getFile(files, ".github/workflows/release.yml");
    expect(releaseYml).toContain("prerelease:");
    expect(releaseYml).toContain("ank-release-notes --check-prerelease");
    expect(releaseYml).toContain("ank-release-notes --tag");
    expect(releaseYml).toContain("finalize-release:");
    expect(releaseYml).toContain(
      'git rev-parse -q --verify "refs/tags/${TAG_NAME}"',
    );
    expect(releaseYml).toContain('IS_PRE="${INPUT_PRERELEASE}"');
    expect(releaseYml).not.toContain("RELEASE_BODY<<EOF");
    expect(releaseYml).toContain("crypto.randomUUID()");
    expect(releaseYml).toContain('BODY="Release ${TAG_NAME}"');

    const tauriConf = JSON.parse(
      getFile(files, "src-tauri/tauri.conf.json"),
    ) as {
      bundle: { createUpdaterArtifacts: boolean };
      plugins?: { updater?: unknown };
    };
    expect(tauriConf.bundle.createUpdaterArtifacts).toBe(true);
    expect(tauriConf.plugins?.updater).toBeDefined();
  });

  test("tauri + updater OFF の場合は updater プラグインを含めない", () => {
    const opts = buildDefaultOptions("demo-no-upd", {
      projectType: "tauri",
      framework: "svelte-vite",
      tauriUpdater: false,
    });
    const files = generateScaffoldFiles(opts);
    assertAllJsonValid(files);

    const cargoToml = getFile(files, "src-tauri/Cargo.toml");
    expect(cargoToml).not.toContain("tauri-plugin-updater");
    expect(cargoToml).toContain('edition = "2024"');
    expect(cargoToml).toContain('rust-version = "1.90"');

    const tauriConf = JSON.parse(
      getFile(files, "src-tauri/tauri.conf.json"),
    ) as {
      plugins?: { updater?: unknown };
    };
    expect(tauriConf.plugins?.updater).toBeUndefined();
  });

  test("bun-lib (ts / js)", () => {
    const tsFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-lib", {
        projectType: "bun-lib",
        language: "ts",
      }),
    );
    assertAllJsonValid(tsFiles);
    expect(tsFiles.map((f) => f.path)).toContain("tsconfig.json");
    expect(tsFiles.map((f) => f.path)).toContain("tests/hello.test.ts");
    const tsPkg = JSON.parse(getFile(tsFiles, "package.json")) as {
      author: {
        name: string;
        url: string;
        social: { x: string; misskey: string };
      };
      scripts: Record<string, string>;
    };
    expect(tsPkg.author.social).toEqual({
      x: "https://x.com/_ankred",
      misskey: "https://misskey.io/@Ankred",
    });
    expect(tsPkg.scripts.update).toBe("ank-update");
    const bunLibReleaseYml = getFile(tsFiles, ".github/workflows/release.yml");
    expect(bunLibReleaseYml).toContain("prerelease:");
    expect(bunLibReleaseYml).toContain("ank-release-notes --check-prerelease");
    expect(bunLibReleaseYml).toContain("ank-release-notes --tag");
    expect(bunLibReleaseYml).toContain('if [ -z "${TAG_NAME}" ]; then');
    expect(bunLibReleaseYml).toContain('IS_PRE="${INPUT_PRERELEASE}"');
    expect(bunLibReleaseYml).toContain("tr -d '[:space:]'");

    const jsFiles = generateScaffoldFiles(
      buildDefaultOptions("demo-lib-js", {
        projectType: "bun-lib",
        language: "js",
        jsCheckJs: true,
      }),
    );
    assertAllJsonValid(jsFiles);
    expect(jsFiles.map((f) => f.path)).toContain("jsconfig.json");
    expect(jsFiles.map((f) => f.path)).toContain("tests/hello.test.js");
  });

  test("rust-crate は package.json を生成せず純粋 Rust 構成になる", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-crate", {
        projectType: "rust-crate",
      }),
    );
    const paths = files.map((f) => f.path);
    expect(paths).toContain("Cargo.toml");
    const rustCargoToml = getFile(files, "Cargo.toml");
    expect(rustCargoToml).toContain('edition = "2024"');
    expect(rustCargoToml).toContain('rust-version = "1.90"');
    expect(paths).toContain("src/lib.rs");
    expect(paths).toContain(".github/workflows/ci.yml");
    expect(paths).toContain(".github/workflows/release.yml");
    expect(paths).not.toContain("package.json");
    const rustReleaseYml = getFile(files, ".github/workflows/release.yml");
    expect(rustReleaseYml).toContain("prerelease:");
    expect(rustReleaseYml).toContain(
      `bunx -p ${DEFAULT_VERSIONS.toolkitDev} ank-release-notes --check-prerelease`,
    );
    expect(rustReleaseYml).toContain(
      `bunx -p ${DEFAULT_VERSIONS.toolkitDev} ank-release-notes --tag`,
    );
    expect(rustReleaseYml).not.toContain(
      `bunx ${DEFAULT_VERSIONS.toolkitDev} release-notes`,
    );
    expect(rustReleaseYml).toContain('if [ -z "${TAG_NAME}" ]; then');
    expect(rustReleaseYml).toContain('IS_PRE="${INPUT_PRERELEASE}"');
    expect(rustReleaseYml).toContain("tr -d '[:space:]'");
    expect(rustReleaseYml).toContain(
      "cargo clippy --all-targets -- -D warnings",
    );
    expect(getFile(files, ".gitignore")).toContain("Cargo.lock");
  });

  test("GPL-3.0-only 指定時は全プロジェクト種別で GNU GPL v3.0 LICENSE と統一 README 表記を生成する", async () => {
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
      expect(getFile(files, "README.md")).toContain(
        "本プロジェクトは [GNU General Public License v3.0 (`GPL-3.0-only`)](./LICENSE) の下で公開されています。",
      );
    }
  });

  test("GPL-3.0-only 以外のライセンス指定時は GPL LICENSE を生成せず SPDX 表記のみ出力する", () => {
    const files = generateScaffoldFiles(
      buildDefaultOptions("demo-mit", {
        projectType: "bun-lib",
        license: "MIT",
      }),
    );
    expect(files.map((f) => f.path)).not.toContain("LICENSE");
    expect(getFile(files, "README.md")).toContain("`MIT`");
  });

  test("リポジトリ自身と全生成テンプレートに旧 ../docs/ 参照が残らず最新規約へ同期されている", async () => {
    for (const relPath of [
      "../AGENTS.md",
      "../README.md",
      "../README/CODING_STANDARDS.md",
    ]) {
      const content = await Bun.file(new URL(relPath, import.meta.url)).text();
      expect(content).not.toContain("../docs/");
      expect(content).toContain("../ankred-handler-one/");
    }

    const selfAgents = await Bun.file(
      new URL("../AGENTS.md", import.meta.url),
    ).text();
    expect(selfAgents).toContain("Handler One（PM）");
    expect(selfAgents).toContain("Processor（Undertaker）");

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
        expect(file.content).not.toContain("../docs/");
      }
      const agentsMd = getFile(files, "AGENTS.md");
      expect(agentsMd).toContain("../ankred-handler-one/");
      expect(agentsMd).toContain("Handler One（PM）");
      expect(agentsMd).toContain("Processor（Undertaker）");
      expect(getFile(files, "README/CODING_STANDARDS.md")).toContain(
        "../ankred-handler-one/standards/common.md",
      );
    }
  });
});

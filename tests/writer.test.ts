import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { generateScaffoldFiles } from "../src/generator.ts";
import { buildDefaultOptions } from "../src/prompt.ts";
import { writeScaffold } from "../src/writer.ts";

describe("writeScaffold: 実ディレクトリ書き出し＆生成物検証", () => {
  test("bun-lib (TS) を一時ディレクトリへ書き出し bun test が通過し、非空ディレクトリ上書きを拒否する", async () => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "ank-template-bun-"));
    try {
      const opts = buildDefaultOptions("tmp-lib", {
        projectType: "bun-lib",
        language: "ts",
        initGit: false,
        installDeps: false,
      });
      const files = generateScaffoldFiles(opts);

      const res = await writeScaffold(tempDir, files, {
        initGit: false,
        installDeps: false,
        isBunProject: true,
      });
      expect(res.writtenCount).toBe(files.length);
      expect(existsSync(path.join(tempDir, "LICENSE"))).toBe(true);
      expect(existsSync(path.join(tempDir, "package.json"))).toBe(true);
      expect(existsSync(path.join(tempDir, "tests", "hello.test.ts"))).toBe(
        true,
      );

      // 非空ディレクトリは --force なしでエラーになる
      await expect(writeScaffold(tempDir, files)).rejects.toThrow();

      // 生成されたユニットテストがそのまま通過する
      const testProc = Bun.spawnSync(["bun", "test"], {
        cwd: tempDir,
        stdout: "pipe",
        stderr: "pipe",
      });
      expect(testProc.exitCode).toBe(0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  test("全プロジェクト種別で、整形付き書き出し直後の生成物が bun fmt --check をそのまま通過する", async () => {
    for (const projectType of [
      "web",
      "tauri",
      "bun-lib",
      "rust-crate",
    ] as const) {
      const tempDir = await mkdtemp(
        path.join(tmpdir(), `ank-template-fmt-${projectType}-`),
      );
      try {
        const files = generateScaffoldFiles(
          buildDefaultOptions(`fmt-${projectType}`, {
            projectType,
            initGit: false,
            installDeps: false,
          }),
        );
        await writeScaffold(tempDir, files, {
          isBunProject: projectType !== "rust-crate",
          formatFiles: true,
        });
        expect(existsSync(path.join(tempDir, "AGENTS.md"))).toBe(true);
        expect(existsSync(path.join(tempDir, "CLAUDE.md"))).toBe(false);
        const check = Bun.spawnSync(["bun", "fmt", "--no-script", "--check"], {
          cwd: tempDir,
          stdout: "pipe",
          stderr: "pipe",
        });
        expect(`${projectType}: ${check.exitCode}`).toBe(`${projectType}: 0`);
      } finally {
        await rm(tempDir, { recursive: true, force: true });
      }
    }
  });

  test("全プロジェクト種別（vanilla・checkJs・MPL-2.0・UNLICENSED 含む）の生成物が ank-architecture + ank-verify を違反ゼロで通過する", async () => {
    const localDevCli = path.resolve(
      import.meta.dir,
      "../../toolkit-dev/cli.ts",
    );
    const archRunner = existsSync(localDevCli)
      ? ["bun", "run", localDevCli, "architecture"]
      : ["bunx", "ank-architecture"];
    const verifyRunner = existsSync(localDevCli)
      ? ["bun", "run", localDevCli, "verify"]
      : ["bunx", "ank-verify"];

    const matrix = [
      buildDefaultOptions("vfy-web-svelte", {
        projectType: "web",
        framework: "svelte-vite",
      }),
      buildDefaultOptions("vfy-web-vanilla", {
        projectType: "web",
        framework: "vanilla",
        ui: "none",
      }),
      buildDefaultOptions("vfy-tauri", {
        projectType: "tauri",
        framework: "svelte-vite",
      }),
      buildDefaultOptions("vfy-bun-mpl", {
        projectType: "bun-lib",
        license: "MPL-2.0",
      }),
      buildDefaultOptions("vfy-bun-js", {
        projectType: "bun-lib",
        language: "js",
        jsCheckJs: true,
      }),
      buildDefaultOptions("vfy-rust-pub", {
        projectType: "rust-crate",
        license: "MPL-2.0",
      }),
      buildDefaultOptions("vfy-rust-priv", {
        projectType: "rust-crate",
        license: "UNLICENSED",
      }),
    ];

    for (const opts of matrix) {
      const tempDir = await mkdtemp(
        path.join(tmpdir(), `ank-template-vfy-${opts.name}-`),
      );
      try {
        await writeScaffold(tempDir, generateScaffoldFiles(opts), {
          isBunProject: opts.projectType !== "rust-crate",
          formatFiles: false,
        });
        const archProc = Bun.spawnSync([...archRunner, "--dir", tempDir], {
          cwd: path.resolve(import.meta.dir, ".."),
          stdout: "pipe",
          stderr: "pipe",
        });
        if (archProc.exitCode !== 0) {
          throw new Error(
            `${opts.name} architecture failed:\n${archProc.stderr.toString("utf8")}`,
          );
        }
        const proc = Bun.spawnSync([...verifyRunner, "--dir", tempDir], {
          cwd: path.resolve(import.meta.dir, ".."),
          stdout: "pipe",
          stderr: "pipe",
        });
        if (proc.exitCode !== 0) {
          throw new Error(
            `${opts.name} verify failed:\n${proc.stderr.toString("utf8")}`,
          );
        }
        expect(proc.exitCode).toBe(0);
      } finally {
        await rm(tempDir, { recursive: true, force: true });
      }
    }
  });
});

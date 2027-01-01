import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildDefaultOptions, parseCliArgs } from "../src/prompt.ts";
import { writeScaffold } from "../src/writer.ts";

// 1x1 透過 PNG（標準 PNG シグネチャ 89 50 4E 47 0D 0A 1A 0A を含む）
const PNG_1X1_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

describe("writeScaffold: 境界検証・シンボリックリンク拒否・バイナリ書き出し", () => {
  test("パストラバーサルおよび絶対パス・制御文字を含むファイルパスを拒否する", async () => {
    const baseDir = await mkdtemp(path.join(tmpdir(), "ank-tb-traversal-"));
    const targetDir = path.join(baseDir, "out");
    try {
      const invalidPaths = [
        "../evil.txt",
        "/etc/passwd",
        "a/../../evil.txt",
        "C:\\evil.txt",
        "\\etc\\passwd",
        "a\\..\\..\\evil.txt",
        "",
        "   ",
        "sub/evil\0.txt",
        "sub/evil\n.txt",
        ".",
        "sub/",
      ];

      for (const badPath of invalidPaths) {
        await expect(
          writeScaffold(
            targetDir,
            [
              { path: "safe.txt", content: "ok\n" },
              { path: badPath, content: "malicious\n" },
            ],
            { force: true },
          ),
        ).rejects.toThrow();
      }

      expect(existsSync(path.join(baseDir, "evil.txt"))).toBe(false);
      expect(existsSync(path.join(targetDir, "safe.txt"))).toBe(false);
    } finally {
      await rm(baseDir, { recursive: true, force: true });
    }
  });

  test("シンボリックリンク／ジャンクション経由の出力先および中間ディレクトリ書き込みを拒否する", async () => {
    const baseDir = await mkdtemp(path.join(tmpdir(), "ank-tb-symlink-"));
    const outsideDir = path.join(baseDir, "outside");
    const targetDir = path.join(baseDir, "target");
    const targetLink = path.join(baseDir, "target-link");
    const dirLinkType = process.platform === "win32" ? "junction" : "dir";

    try {
      await mkdir(outsideDir, { recursive: true });
      await mkdir(targetDir, { recursive: true });

      // 1. 出力先ディレクトリ自体がシンボリックリンク（Windows はジャンクション）
      await symlink(outsideDir, targetLink, dirLinkType);
      await expect(
        writeScaffold(targetLink, [{ path: "escape.txt", content: "bad\n" }], {
          force: true,
        }),
      ).rejects.toThrow(/シンボリックリンク/);
      expect(existsSync(path.join(outsideDir, "escape.txt"))).toBe(false);

      // 2. 中間ディレクトリが外部ディレクトリへのシンボリックリンク
      const nestedLink = path.join(targetDir, "linked");
      await symlink(outsideDir, nestedLink, dirLinkType);
      await expect(
        writeScaffold(
          targetDir,
          [{ path: "linked/sub/escape.txt", content: "bad\n" }],
          { force: true },
        ),
      ).rejects.toThrow(/シンボリックリンク/);
      expect(existsSync(path.join(outsideDir, "sub", "escape.txt"))).toBe(
        false,
      );

      // 3. 既存ファイルがシンボリックリンク（Windows 非管理者環境で EPERM となる場合のみスキップ）
      const outsideFile = path.join(outsideDir, "secret.txt");
      await writeFile(outsideFile, "original\n", "utf8");
      const fileLink = path.join(targetDir, "secret-link.txt");
      let fileSymlinkCreated = false;
      try {
        await symlink(outsideFile, fileLink, "file");
        fileSymlinkCreated = true;
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "EPERM") {
          throw err;
        }
      }

      if (fileSymlinkCreated) {
        await expect(
          writeScaffold(
            targetDir,
            [{ path: "secret-link.txt", content: "overwritten\n" }],
            { force: true },
          ),
        ).rejects.toThrow(/シンボリックリンク/);
        expect(await Bun.file(outsideFile).text()).toBe("original\n");
      }
    } finally {
      await rm(baseDir, { recursive: true, force: true });
    }
  });

  test("base64: プレフィックス付きのバイナリ PNG を正確に往復書き出しできる", async () => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "ank-tb-binary-"));
    try {
      const expectedBytes = Uint8Array.from(
        Buffer.from(PNG_1X1_BASE64, "base64"),
      );

      const result = await writeScaffold(tempDir, [
        {
          path: "src-tauri/icons/icon.png",
          content: `base64:${PNG_1X1_BASE64}`,
        },
        {
          path: "README.txt",
          content: "plain text\n",
        },
      ]);

      expect(result.writtenCount).toBe(2);

      const iconPath = path.join(tempDir, "src-tauri", "icons", "icon.png");
      const writtenBytes = new Uint8Array(
        await Bun.file(iconPath).arrayBuffer(),
      );
      expect(writtenBytes).toEqual(expectedBytes);
      // PNG マジックバイト検証
      expect(Array.from(writtenBytes.slice(0, 8))).toEqual([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ]);

      const readmeText = await Bun.file(
        path.join(tempDir, "README.txt"),
      ).text();
      expect(readmeText).toBe("plain text\n");
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});

describe("parseCliArgs: 単一ハイフン未知オプション拒否と引数検証", () => {
  test("未知の単一ハイフンオプションを targetDir として受理せずエラーを投げる", () => {
    expect(() => parseCliArgs(["-f"])).toThrow("未対応のオプションです: -f");
    expect(() => parseCliArgs(["-x", "my-app"])).toThrow(
      "未対応のオプションです: -x",
    );
    expect(() => parseCliArgs(["my-app", "-z"])).toThrow(
      "未対応のオプションです: -z",
    );
    expect(() => parseCliArgs(["-"])).toThrow("未対応のオプションです: -");
    expect(() => parseCliArgs(["--unknown-flag"])).toThrow(
      "未対応のオプションです: --unknown-flag",
    );
  });

  test("既知の短縮フラグ (-h / -y) と -- 区切りは正常に処理する", () => {
    expect(parseCliArgs(["-h"]).help).toBe(true);
    const yesParsed = parseCliArgs(["-y", "my-app"]);
    expect(yesParsed.yes).toBe(true);
    expect(yesParsed.targetDir).toBe("my-app");

    const sepParsed = parseCliArgs(["--", "my-app"]);
    expect(sepParsed.targetDir).toBe("my-app");
  });

  test("CLI 値付きオプションに不正値を渡した場合に拒否する", () => {
    expect(() => parseCliArgs(["app", "--version", "v1.0.0"])).toThrow();
    expect(() => parseCliArgs(["app", "--license", "MIT\nevil"])).toThrow();
    expect(() => parseCliArgs(["app", "--owner", "-bad-owner"])).toThrow();
    expect(() =>
      parseCliArgs(["app", "--identifier", "city.con.app"]),
    ).toThrow();
    expect(() => parseCliArgs(["app", "--title", "Bad\nTitle"])).toThrow();
    expect(() =>
      parseCliArgs(["app", "--description", "Bad\0Description"]),
    ).toThrow();
    expect(() =>
      parseCliArgs(["app", "--updater-pubkey", "bad key with space"]),
    ).toThrow();

    const withPubkey = parseCliArgs([
      "app",
      "--type",
      "tauri",
      "--updater-pubkey",
      "dW50cnVzdGVkIGNvbW1lbnQ6IHB1YmtleQ==",
    ]);
    expect(withPubkey.overrides.tauriUpdater).toBe(true);
    expect(withPubkey.overrides.tauriUpdaterPubkey).toBe(
      "dW50cnVzdGVkIGNvbW1lbnQ6IHB1YmtleQ==",
    );
  });
});

describe("buildDefaultOptions: プロジェクト名・メタデータバリデーションと既定値", () => {
  test("tauriUpdater の既定値は false で、明示上書き時のみ true になる", () => {
    expect(buildDefaultOptions("sample-app").tauriUpdater).toBe(false);
    expect(
      buildDefaultOptions("sample-app", { tauriUpdater: true }).tauriUpdater,
    ).toBe(true);
  });

  test("Windows デバイス予約名を拒否する", () => {
    for (const reserved of [
      "con",
      "CON",
      "nul",
      "prn",
      "aux",
      "com1",
      "com9",
      "lpt1",
      "lpt9",
    ]) {
      expect(() => buildDefaultOptions(reserved)).toThrow(
        /Windows (?:予約デバイス|デバイス予約)名/,
      );
    }
  });

  test("Rust 2024 予約キーワードを拒否する", () => {
    for (const keyword of [
      "gen",
      "GEN",
      "match",
      "fn",
      "mod",
      "crate",
      "async",
      "await",
      "type",
      "struct",
      "true",
      "false",
    ]) {
      expect(() => buildDefaultOptions(keyword)).toThrow(
        /Rust 2024 予約キーワード/,
      );
    }
  });

  test("不正な SemVer の version を拒否し、正当な SemVer を許可する", () => {
    for (const badVersion of [
      "v1.0.0",
      "1.0",
      "1.0.0-",
      "1.0.0\n",
      "not-semver",
      "   ",
      "1.0.0;echo",
    ]) {
      expect(() =>
        buildDefaultOptions("demo-app", { version: badVersion }),
      ).toThrow();
    }

    expect(
      buildDefaultOptions("demo-app", { version: "2.3.4-beta.1" }).version,
    ).toBe("2.3.4-beta.1");
  });

  test("不正な githubOwner を拒否し、正当なオーナー名を許可する", () => {
    for (const badOwner of [
      "-ankred",
      "ankred-",
      "ank/red",
      "ank red",
      "ank\nred",
      "a".repeat(40),
      "",
    ]) {
      expect(() =>
        buildDefaultOptions("demo-app", { githubOwner: badOwner }),
      ).toThrow();
    }

    expect(
      buildDefaultOptions("demo-app", { githubOwner: "Ank-red" }).githubOwner,
    ).toBe("Ank-red");
    expect(
      buildDefaultOptions("demo-app", { githubOwner: "a" }).githubOwner,
    ).toBe("a");
  });

  test("不正な tauriIdentifier を拒否し、正当な逆ドメイン形式を許可する", () => {
    for (const badId of [
      "singleword",
      "123.example.app",
      "city.123.app",
      "city.con.app",
      "city.NUL.app",
      "city.lpt1.app",
      "city..app",
      "city.machibayashi.app\n",
      "city.machibayashi.app/evil",
    ]) {
      expect(() =>
        buildDefaultOptions("demo-app", { tauriIdentifier: badId }),
      ).toThrow();
    }

    expect(
      buildDefaultOptions("demo-app", {
        tauriIdentifier: "com.example.my_app-1",
      }).tauriIdentifier,
    ).toBe("com.example.my_app-1");

    // 数字始まりプロジェクト名でも既定の tauriIdentifier が妥当な逆ドメイン形式となる
    expect(buildDefaultOptions("2d-map").tauriIdentifier).toBe(
      "city.machibayashi.app-2d-map",
    );
  });

  test("改行・制御文字・クォート・空白のみ・長さ超過の license を拒否する", () => {
    for (const badLicense of [
      "MIT\nEvil",
      "MIT\r\n",
      "MIT\0",
      'MIT"',
      "MIT'",
      "MIT`id`",
      "   ",
      "A".repeat(65),
      "MIT; rm -rf /",
    ]) {
      expect(() =>
        buildDefaultOptions("demo-app", { license: badLicense }),
      ).toThrow();
    }

    for (const okLicense of [
      "GPL-3.0-only",
      "MPL-2.0",
      "MIT",
      "Apache-2.0",
      "BSD-3-Clause",
      "ISC",
      "UNLICENSED",
    ]) {
      expect(
        buildDefaultOptions("demo-app", { license: okLicense }).license,
      ).toBe(okLicense);
    }
  });

  test("appTitle と description に制御文字または空白のみが含まれる場合は拒否する", () => {
    expect(() =>
      buildDefaultOptions("demo-app", { appTitle: "Demo\nApp" }),
    ).toThrow();
    expect(() =>
      buildDefaultOptions("demo-app", { appTitle: "Demo\rApp" }),
    ).toThrow();
    expect(() =>
      buildDefaultOptions("demo-app", { appTitle: "Demo\0App" }),
    ).toThrow();
    expect(() =>
      buildDefaultOptions("demo-app", { appTitle: "   " }),
    ).toThrow();

    expect(() =>
      buildDefaultOptions("demo-app", { description: "Line1\nLine2" }),
    ).toThrow();
    expect(() =>
      buildDefaultOptions("demo-app", { description: "Null\0Char" }),
    ).toThrow();
    expect(() =>
      buildDefaultOptions("demo-app", { description: "   " }),
    ).toThrow();
  });
});

import { describe, expect, test } from "bun:test";
import { buildDefaultOptions, parseCliArgs } from "../src/prompt.ts";
import {
  normalizeProjectName,
  toAppTitle,
  toRustCrateIdent,
} from "../src/types.ts";

describe("types helpers", () => {
  test("プロジェクト名をケバブケースへ正規化し Windows 予約デバイス名を拒否する", () => {
    expect(normalizeProjectName("My_Cool App")).toBe("my-cool-app");
    expect(normalizeProjectName("machirun-next")).toBe("machirun-next");
    expect(normalizeProjectName("console")).toBe("console");
    expect(normalizeProjectName("com10")).toBe("com10");
    expect(() => normalizeProjectName("   ")).toThrow();

    for (const reserved of [
      "con",
      "CON",
      "prn",
      "aux",
      "nul",
      "com1",
      "com9",
      "lpt1",
      "lpt9",
    ]) {
      expect(() => normalizeProjectName(reserved)).toThrow();
    }
  });

  test("表示名と Rust クレート識別子（2024 予約語含む）を正しく変換する", () => {
    expect(toAppTitle("machirun-next")).toBe("Machirun Next");
    expect(toRustCrateIdent("vr-overlay")).toBe("vr_overlay");
    expect(toRustCrateIdent("2d-map")).toBe("crate_2d_map");
    expect(toRustCrateIdent("gen")).toBe("crate_gen");
    expect(toRustCrateIdent("match")).toBe("crate_match");
    expect(toRustCrateIdent("type")).toBe("crate_type");
    expect(toRustCrateIdent("async")).toBe("crate_async");
    expect(toRustCrateIdent("try")).toBe("crate_try");
  });
});

describe("parseCliArgs & buildDefaultOptions", () => {
  test("主要オプションとフラグを正しくパースする", () => {
    const parsed = parseCliArgs([
      "my-desktop",
      "--type",
      "tauri",
      "--framework",
      "vanilla",
      "--ui",
      "none",
      "--no-updater",
      "--no-git",
      "--no-install",
      "--yes",
    ]);

    expect(parsed.targetDir).toBe("my-desktop");
    expect(parsed.yes).toBe(true);
    expect(parsed.overrides.projectType).toBe("tauri");
    expect(parsed.overrides.framework).toBe("vanilla");
    expect(parsed.overrides.ui).toBe("none");
    expect(parsed.overrides.tauriUpdater).toBe(false);
    expect(parsed.overrides.initGit).toBe(false);
    expect(parsed.overrides.installDeps).toBe(false);
  });

  test("不正な --type / --framework / --ui 値（廃止済み sveltekit / beercss 含む）はエラーを投げる", () => {
    expect(() => parseCliArgs(["app", "--type", "invalid"])).toThrow();
    expect(() => parseCliArgs(["app", "--framework", "sveltekit"])).toThrow();
    expect(() => parseCliArgs(["app", "--ui", "beercss"])).toThrow();
  });

  test("buildDefaultOptions は規約通りの既定値を適用する", () => {
    const opts = buildDefaultOptions("sample-app");
    expect(opts.name).toBe("sample-app");
    expect(opts.appTitle).toBe("Sample App");
    expect(opts.version).toBe("1.0.0-pre.1");
    expect(opts.license).toBe("GPL-3.0-only");
    expect(opts.ui).toBe("aquarim");
    expect(opts.tauriIdentifier).toBe("city.machibayashi.sample-app");
    expect(opts.useCommonDocs).toBe(true);
  });
});

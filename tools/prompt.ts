import path from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import {
  type FrontendFramework,
  normalizeProjectName,
  type ProjectType,
  type ScaffoldOptions,
  type ScriptLanguage,
  toAppTitle,
  type UiLibrary,
  type WebDeployTarget,
} from "./types.ts";

/** CLI 引数パース結果 */
export interface ParsedCliArgs {
  targetDir?: string;
  overrides: Partial<ScaffoldOptions>;
  force: boolean;
  yes: boolean;
  help: boolean;
}

const VALID_TYPES: readonly ProjectType[] = [
  "web",
  "tauri",
  "bun-lib",
  "rust-crate",
];
const VALID_LANGS: readonly ScriptLanguage[] = ["ts", "js"];
const VALID_FRAMEWORKS: readonly FrontendFramework[] = [
  "svelte-vite",
  "sveltekit",
  "vanilla",
];
const VALID_UIS: readonly UiLibrary[] = ["beercss", "none"];
const VALID_DEPLOYS: readonly WebDeployTarget[] = [
  "cloudflare-pages",
  "ci-only",
];

function assertChoice<T extends string>(
  value: string,
  valid: readonly T[],
  flag: string,
): T {
  if (!valid.includes(value as T)) {
    throw new Error(
      `${flag} には ${valid.join(" / ")} のいずれかを指定してください: "${value}"`,
    );
  }
  return value as T;
}

/**
 * CLI 引数をパースして対象ディレクトリとオプション上書き値を抽出する
 */
export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const overrides: Partial<ScaffoldOptions> = {};
  let targetDir: string | undefined;
  let force = false;
  let yes = false;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;

    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    if (arg === "--yes" || arg === "-y") {
      yes = true;
      continue;
    }
    if (arg === "--force") {
      force = true;
      continue;
    }
    if (arg === "--updater") {
      overrides.tauriUpdater = true;
      continue;
    }
    if (arg === "--no-updater") {
      overrides.tauriUpdater = false;
      continue;
    }
    if (arg === "--check-js") {
      overrides.jsCheckJs = true;
      continue;
    }
    if (arg === "--no-check-js") {
      overrides.jsCheckJs = false;
      continue;
    }
    if (arg === "--no-common-docs") {
      overrides.useCommonDocs = false;
      continue;
    }
    if (arg === "--no-git") {
      overrides.initGit = false;
      continue;
    }
    if (arg === "--no-install") {
      overrides.installDeps = false;
      continue;
    }

    if (arg.startsWith("--")) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        throw new Error(`オプション ${arg} の値が指定されていません`);
      }
      i++;
      switch (arg) {
        case "--type":
          overrides.projectType = assertChoice(next, VALID_TYPES, arg);
          break;
        case "--lang":
          overrides.language = assertChoice(next, VALID_LANGS, arg);
          break;
        case "--framework":
          overrides.framework = assertChoice(next, VALID_FRAMEWORKS, arg);
          break;
        case "--ui":
          overrides.ui = assertChoice(next, VALID_UIS, arg);
          break;
        case "--deploy":
          overrides.webDeploy = assertChoice(next, VALID_DEPLOYS, arg);
          break;
        case "--identifier":
          overrides.tauriIdentifier = next.trim();
          break;
        case "--title":
          overrides.appTitle = next.trim();
          break;
        case "--description":
          overrides.description = next.trim();
          break;
        case "--version":
          overrides.version = next.trim();
          break;
        case "--license":
          overrides.license = next.trim();
          break;
        case "--owner":
          overrides.githubOwner = next.trim();
          break;
        default:
          throw new Error(`未対応のオプションです: ${arg}`);
      }
      continue;
    }

    if (!targetDir) {
      targetDir = arg;
    } else {
      throw new Error(`余分な引数です: ${arg}`);
    }
  }

  return { targetDir, overrides, force, yes, help };
}

/**
 * プロジェクト名と任意の上書き値から既定の `ScaffoldOptions` を構築する
 */
export function buildDefaultOptions(
  rawName: string,
  overrides: Partial<ScaffoldOptions> = {},
): ScaffoldOptions {
  const name = normalizeProjectName(overrides.name ?? rawName);
  return {
    name,
    appTitle: overrides.appTitle?.trim() || toAppTitle(name),
    description:
      overrides.description?.trim() || `${toAppTitle(name)} プロジェクト`,
    version: overrides.version?.trim() || "1.0.0-pre.1",
    license: overrides.license?.trim() || "GPL-3.0-only",
    githubOwner: overrides.githubOwner?.trim() || "Ank-red",
    projectType: overrides.projectType ?? "web",
    language: overrides.language ?? "ts",
    framework: overrides.framework ?? "svelte-vite",
    ui: overrides.ui ?? "beercss",
    webDeploy: overrides.webDeploy ?? "cloudflare-pages",
    tauriIdentifier:
      overrides.tauriIdentifier?.trim() || `city.machibayashi.${name}`,
    tauriUpdater: overrides.tauriUpdater ?? true,
    jsCheckJs: overrides.jsCheckJs ?? true,
    useCommonDocs: overrides.useCommonDocs ?? true,
    initGit: overrides.initGit ?? true,
    installDeps: overrides.installDeps ?? true,
  };
}

/**
 * 日本語の対話型ウィザードを実行し、出力先ディレクトリと確定済み `ScaffoldOptions` を返す
 */
export async function runInteractiveWizard(
  initial: ParsedCliArgs,
): Promise<{ targetDir: string; options: ScaffoldOptions }> {
  const rl = createInterface({ input: stdin, output: stdout });

  const askText = async (
    label: string,
    defaultValue: string,
  ): Promise<string> => {
    const answer = (await rl.question(`${label} [${defaultValue}]: `)).trim();
    return answer || defaultValue;
  };

  const askBool = async (
    label: string,
    defaultValue: boolean,
  ): Promise<boolean> => {
    const hint = defaultValue ? "Y/n" : "y/N";
    const answer = (await rl.question(`${label} [${hint}]: `))
      .trim()
      .toLowerCase();
    if (!answer) return defaultValue;
    return answer === "y" || answer === "yes";
  };

  const askChoice = async <T extends string>(
    label: string,
    choices: readonly { value: T; desc: string }[],
    defaultValue: T,
  ): Promise<T> => {
    console.log(`\n${label}`);
    choices.forEach((c, idx) => {
      const mark = c.value === defaultValue ? " (既定)" : "";
      console.log(`  ${idx + 1}. ${c.value} — ${c.desc}${mark}`);
    });
    const defaultIdx = Math.max(
      1,
      choices.findIndex((c) => c.value === defaultValue) + 1,
    );
    while (true) {
      const raw = (await rl.question(`番号または名前を入力 [${defaultIdx}]: `))
        .trim()
        .toLowerCase();
      if (!raw) return defaultValue;
      const byNum = Number(raw);
      if (Number.isInteger(byNum) && byNum >= 1 && byNum <= choices.length) {
        const picked = choices[byNum - 1];
        if (picked) return picked.value;
      }
      const byVal = choices.find((c) => c.value === raw);
      if (byVal) return byVal.value;
      console.log("  ⚠️ 選択肢の番号または名前を入力してください。");
    }
  };

  try {
    console.log("\n=== ANKRED プロジェクト作成ウィザード ===\n");

    const targetDirInput =
      initial.targetDir ?? (await askText("出力先ディレクトリ名", "my-app"));
    const baseName = normalizeProjectName(
      path.basename(path.resolve(targetDirInput)),
    );
    const defaults = buildDefaultOptions(baseName, initial.overrides);

    const projectType =
      initial.overrides.projectType ??
      (await askChoice<ProjectType>(
        "1. プロジェクト種別を選択してください:",
        [
          { value: "web", desc: "Web アプリ (Vite + Svelte 5 / SvelteKit)" },
          { value: "tauri", desc: "Tauri v2 デスクトップアプリ (Rust + UI)" },
          { value: "bun-lib", desc: "Bun CLI / ライブラリ" },
          { value: "rust-crate", desc: "Pure Rust ライブラリクレート" },
        ],
        defaults.projectType,
      ));

    let language: ScriptLanguage = defaults.language;
    let jsCheckJs = defaults.jsCheckJs;
    if (projectType !== "rust-crate") {
      language =
        initial.overrides.language ??
        (await askChoice<ScriptLanguage>(
          "2. 言語を選択してください:",
          [
            { value: "ts", desc: "TypeScript（推奨）" },
            { value: "js", desc: "JavaScript" },
          ],
          defaults.language,
        ));

      if (language === "js" && initial.overrides.jsCheckJs === undefined) {
        jsCheckJs = await askBool(
          "JavaScript で JSDoc ベースの型チェック (checkJs) を有効にしますか？",
          defaults.jsCheckJs,
        );
      }
    }

    let framework: FrontendFramework = defaults.framework;
    let ui: UiLibrary = defaults.ui;
    let webDeploy: WebDeployTarget = defaults.webDeploy;
    let tauriIdentifier = defaults.tauriIdentifier;
    let tauriUpdater = defaults.tauriUpdater;

    if (projectType === "web" || projectType === "tauri") {
      framework =
        initial.overrides.framework ??
        (await askChoice<FrontendFramework>(
          "3. フロントエンド構成を選択してください:",
          [
            { value: "svelte-vite", desc: "Svelte 5 + Vite SPA" },
            { value: "sveltekit", desc: "SvelteKit (adapter-static SPA)" },
            { value: "vanilla", desc: "フレームワークなし (Vite のみ)" },
          ],
          defaults.framework,
        ));

      ui =
        initial.overrides.ui ??
        (await askChoice<UiLibrary>(
          "4. UI ライブラリを選択してください:",
          [
            { value: "beercss", desc: "BeerCSS + Material Dynamic Colors" },
            { value: "none", desc: "なし（独自 CSS のみ）" },
          ],
          defaults.ui,
        ));
    }

    if (projectType === "web") {
      webDeploy =
        initial.overrides.webDeploy ??
        (await askChoice<WebDeployTarget>(
          "5. デプロイ・CI 構成を選択してください:",
          [
            {
              value: "cloudflare-pages",
              desc: "Cloudflare Pages (wrangler.toml + deploy.yml)",
            },
            { value: "ci-only", desc: "GitHub Actions CI のみ (ci.yml)" },
          ],
          defaults.webDeploy,
        ));
    }

    if (projectType === "tauri") {
      if (!initial.overrides.tauriIdentifier) {
        tauriIdentifier = await askText(
          "\nTauri identifier",
          defaults.tauriIdentifier,
        );
      }
      if (initial.overrides.tauriUpdater === undefined) {
        tauriUpdater = await askBool(
          "Tauri Updater（署名付き自動更新）を有効にしますか？",
          defaults.tauriUpdater,
        );
      }
    }

    const appTitle =
      initial.overrides.appTitle ??
      (await askText("\nアプリ／プロジェクト表示名", defaults.appTitle));
    const description =
      initial.overrides.description ??
      (await askText("説明文", defaults.description));
    const version =
      initial.overrides.version ??
      (await askText("初期バージョン (SemVer)", defaults.version));
    const useCommonDocs =
      initial.overrides.useCommonDocs ??
      (await askBool(
        "../ankred-handler-one/ の共通規約参照を AGENTS.md に含めますか？",
        defaults.useCommonDocs,
      ));
    const initGit =
      initial.overrides.initGit ??
      (await askBool(
        "生成後に git init -b prime を実行しますか？",
        defaults.initGit,
      ));
    const installDeps =
      projectType === "rust-crate"
        ? false
        : (initial.overrides.installDeps ??
          (await askBool(
            "生成後に bun install を実行しますか？",
            defaults.installDeps,
          )));

    const options: ScaffoldOptions = {
      name: baseName,
      appTitle,
      description,
      version,
      license: defaults.license,
      githubOwner: defaults.githubOwner,
      projectType,
      language,
      framework,
      ui,
      webDeploy,
      tauriIdentifier,
      tauriUpdater,
      jsCheckJs,
      useCommonDocs,
      initGit,
      installDeps,
    };

    console.log("\n--- 生成内容の確認 ---");
    console.log(`  出力先      : ${path.resolve(targetDirInput)}`);
    console.log(`  プロジェクト: ${options.name} (${options.appTitle})`);
    console.log(`  種別        : ${options.projectType}`);
    if (options.projectType !== "rust-crate") {
      console.log(`  言語        : ${options.language}`);
    }
    if (options.projectType === "web" || options.projectType === "tauri") {
      console.log(`  フロント    : ${options.framework} / UI: ${options.ui}`);
    }
    if (options.projectType === "web") {
      console.log(`  デプロイ    : ${options.webDeploy}`);
    }
    if (options.projectType === "tauri") {
      console.log(
        `  Tauri       : ${options.tauriIdentifier} (Updater: ${options.tauriUpdater ? "ON" : "OFF"})`,
      );
    }
    console.log(`  バージョン  : v${options.version} (${options.license})`);
    console.log(
      `  初期処理    : git init=${options.initGit ? "ON" : "OFF"}, bun install=${options.installDeps ? "ON" : "OFF"}`,
    );

    const ok = await askBool("\nこの内容で生成しますか？", true);
    if (!ok) {
      throw new Error("ユーザーにより生成がキャンセルされました。");
    }

    return { targetDir: targetDirInput, options };
  } finally {
    rl.close();
  }
}

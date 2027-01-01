/** `ank-create` 対話プロンプト・CLI 引数パース・入力バリデーション */
import path from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { hasControlChars } from "./escape.ts";
import type {
  FrontendFramework,
  ProjectType,
  ScaffoldOptions,
  ScriptLanguage,
  UiLibrary,
  WebDeployTarget,
} from "./types.ts";
import {
  normalizeProjectName,
  RUST_RESERVED_KEYWORDS,
  toAppTitle,
  WINDOWS_RESERVED_NAMES,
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
  "vanilla",
];
const VALID_UIS: readonly UiLibrary[] = ["aquarim", "none"];
const VALID_DEPLOYS: readonly WebDeployTarget[] = [
  "cloudflare-pages",
  "ci-only",
];

const VALUE_OPTIONS = new Set([
  "--type",
  "--lang",
  "--framework",
  "--ui",
  "--deploy",
  "--identifier",
  "--updater-pubkey",
  "--title",
  "--description",
  "--version",
  "--license",
  "--owner",
]);

const KNOWN_LICENSES = new Set([
  "GPL-3.0-only",
  "MPL-2.0",
  "MIT",
  "Apache-2.0",
  "BSD-3-Clause",
  "ISC",
  "UNLICENSED",
]);

const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?$/;
const SAFE_SPDX_PATTERN = /^[A-Za-z0-9.+ -]+$/;
const MAX_LICENSE_LENGTH = 64;
const GITHUB_OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const TAURI_IDENTIFIER_PATTERN =
  /^[A-Za-z][A-Za-z0-9_-]*(?:\.[A-Za-z][A-Za-z0-9_-]*)+$/;
const UPDATER_PUBKEY_PATTERN = /^[A-Za-z0-9+/=_-]+$/;

function validateUpdaterPubkey(raw: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`tauriUpdaterPubkey に制御文字は使用できません: "${raw}"`);
  }
  const value = raw.trim();
  if (value.length === 0 || !UPDATER_PUBKEY_PATTERN.test(value)) {
    throw new Error(
      `有効な Base64 形式で tauriUpdaterPubkey を指定してください: "${raw}"`,
    );
  }
  return value;
}

function validateProjectName(raw: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`プロジェクト名に制御文字は使用できません: "${raw}"`);
  }
  const name = normalizeProjectName(raw);
  const snake = name.replace(/-/g, "_");
  if (WINDOWS_RESERVED_NAMES.has(name) || WINDOWS_RESERVED_NAMES.has(snake)) {
    throw new Error(
      `Windows デバイス予約名はプロジェクト名に使用できません: "${name}"`,
    );
  }
  if (RUST_RESERVED_KEYWORDS.has(name) || RUST_RESERVED_KEYWORDS.has(snake)) {
    throw new Error(
      `Rust 2024 予約キーワードはプロジェクト名に使用できません: "${name}"`,
    );
  }
  return name;
}

function validateSingleLineText(raw: string, fieldName: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`${fieldName} に制御文字は使用できません: "${raw}"`);
  }
  const value = raw.trim();
  if (value.length === 0) {
    throw new Error(`${fieldName} に空文字は指定できません`);
  }
  return value;
}

function validateVersion(raw: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`version に制御文字は使用できません: "${raw}"`);
  }
  const value = raw.trim();
  if (!SEMVER_PATTERN.test(value)) {
    throw new Error(
      `有効な SemVer 形式で version を指定してください（例: 1.0.0-pre.1）: "${raw}"`,
    );
  }
  return value;
}

function validateLicense(raw: string): string {
  if (hasControlChars(raw) || /['"`]/.test(raw)) {
    throw new Error(
      `license に制御文字・改行・クォートは使用できません: "${raw}"`,
    );
  }
  const value = raw.trim();
  if (
    value.length === 0 ||
    value.length > MAX_LICENSE_LENGTH ||
    (!KNOWN_LICENSES.has(value) && !SAFE_SPDX_PATTERN.test(value))
  ) {
    throw new Error(
      `有効な SPDX ライセンス表現を指定してください（空白のみ不可・64文字以内）: "${raw}"`,
    );
  }
  return value;
}

function validateGithubOwner(raw: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`githubOwner に制御文字は使用できません: "${raw}"`);
  }
  const value = raw.trim();
  if (!GITHUB_OWNER_PATTERN.test(value)) {
    throw new Error(
      `有効な GitHub オーナー名を指定してください（英数字とハイフン、先頭・末尾ハイフン不可、最大39文字）: "${raw}"`,
    );
  }
  return value;
}

function validateTauriIdentifier(raw: string): string {
  if (hasControlChars(raw)) {
    throw new Error(`tauriIdentifier に制御文字は使用できません: "${raw}"`);
  }
  const value = raw.trim();
  if (!TAURI_IDENTIFIER_PATTERN.test(value)) {
    throw new Error(
      `有効な逆ドメイン形式で tauriIdentifier を指定してください（例: city.machibayashi.sample-app）: "${raw}"`,
    );
  }
  for (const segment of value.split(".")) {
    if (WINDOWS_RESERVED_NAMES.has(segment.toLowerCase())) {
      throw new Error(
        `tauriIdentifier のセグメントに Windows デバイス予約名は使用できません: "${segment}"`,
      );
    }
  }
  return value;
}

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

interface CliParseState {
  overrides: Partial<ScaffoldOptions>;
  force: boolean;
  yes: boolean;
  help: boolean;
}

function applyBooleanCliFlag(arg: string, state: CliParseState): boolean {
  switch (arg) {
    case "--help":
    case "-h":
      state.help = true;
      return true;
    case "--yes":
    case "-y":
      state.yes = true;
      return true;
    case "--force":
      state.force = true;
      return true;
    case "--updater":
      state.overrides.tauriUpdater = true;
      return true;
    case "--no-updater":
      state.overrides.tauriUpdater = false;
      return true;
    case "--check-js":
      state.overrides.jsCheckJs = true;
      return true;
    case "--no-check-js":
      state.overrides.jsCheckJs = false;
      return true;
    case "--no-common-docs":
      state.overrides.useCommonDocs = false;
      return true;
    case "--no-git":
      state.overrides.initGit = false;
      return true;
    case "--no-install":
      state.overrides.installDeps = false;
      return true;
    default:
      return false;
  }
}

function applyValueCliOption(
  flag: string,
  value: string,
  overrides: Partial<ScaffoldOptions>,
): void {
  switch (flag) {
    case "--type":
      overrides.projectType = assertChoice(value, VALID_TYPES, flag);
      return;
    case "--lang":
      overrides.language = assertChoice(value, VALID_LANGS, flag);
      return;
    case "--framework":
      overrides.framework = assertChoice(value, VALID_FRAMEWORKS, flag);
      return;
    case "--ui":
      overrides.ui = assertChoice(value, VALID_UIS, flag);
      return;
    case "--deploy":
      overrides.webDeploy = assertChoice(value, VALID_DEPLOYS, flag);
      return;
    case "--identifier":
      overrides.tauriIdentifier = validateTauriIdentifier(value);
      return;
    case "--updater-pubkey":
      overrides.tauriUpdaterPubkey = validateUpdaterPubkey(value);
      if (overrides.tauriUpdater === undefined) {
        overrides.tauriUpdater = true;
      }
      return;
    case "--title":
      overrides.appTitle = validateSingleLineText(value, "appTitle");
      return;
    case "--description":
      overrides.description = validateSingleLineText(value, "description");
      return;
    case "--version":
      overrides.version = validateVersion(value);
      return;
    case "--license":
      overrides.license = validateLicense(value);
      return;
    case "--owner":
      overrides.githubOwner = validateGithubOwner(value);
      return;
    default:
      throw new Error(`未対応のオプションです: ${flag}`);
  }
}

/** CLI 引数をパースして対象ディレクトリとオプション上書き値を抽出する */
export function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  const state: CliParseState = {
    overrides: {},
    force: false,
    yes: false,
    help: false,
  };
  let targetDir: string | undefined;
  let endOfOptions = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;

    if (!endOfOptions) {
      if (arg === "--") {
        endOfOptions = true;
        continue;
      }
      if (applyBooleanCliFlag(arg, state)) {
        continue;
      }
      if (arg.startsWith("--")) {
        if (!VALUE_OPTIONS.has(arg)) {
          throw new Error(`未対応のオプションです: ${arg}`);
        }
        const next = argv[i + 1];
        if (next === undefined || next.startsWith("--")) {
          throw new Error(`オプション ${arg} の値が指定されていません`);
        }
        i++;
        applyValueCliOption(arg, next, state.overrides);
        continue;
      }
      if (arg.startsWith("-")) {
        throw new Error(`未対応のオプションです: ${arg}`);
      }
    }

    if (hasControlChars(arg)) {
      throw new Error(`出力先ディレクトリに制御文字は使用できません: "${arg}"`);
    }
    if (targetDir) {
      throw new Error(`余分な引数です: ${arg}`);
    }
    targetDir = arg;
  }

  return { targetDir, ...state };
}

function resolveDefaultMetadata(
  name: string,
  overrides: Partial<ScaffoldOptions>,
): {
  appTitle: string;
  description: string;
  version: string;
  license: string;
  githubOwner: string;
  tauriIdentifier: string;
  tauriUpdaterPubkey?: string;
} {
  const appTitle =
    overrides.appTitle !== undefined
      ? validateSingleLineText(overrides.appTitle, "appTitle")
      : toAppTitle(name);
  const description =
    overrides.description !== undefined
      ? validateSingleLineText(overrides.description, "description")
      : `${toAppTitle(name)} プロジェクト`;
  const version =
    overrides.version !== undefined
      ? validateVersion(overrides.version)
      : "1.0.0-pre.1";
  const license =
    overrides.license !== undefined
      ? validateLicense(overrides.license)
      : "GPL-3.0-only";
  const githubOwner =
    overrides.githubOwner !== undefined
      ? validateGithubOwner(overrides.githubOwner)
      : "Ank-red";
  const defaultTauriSegment = /^[0-9]/.test(name) ? `app-${name}` : name;
  const tauriIdentifier =
    overrides.tauriIdentifier !== undefined
      ? validateTauriIdentifier(overrides.tauriIdentifier)
      : validateTauriIdentifier(`city.machibayashi.${defaultTauriSegment}`);
  const tauriUpdaterPubkey =
    overrides.tauriUpdaterPubkey !== undefined
      ? validateUpdaterPubkey(overrides.tauriUpdaterPubkey)
      : undefined;

  return {
    appTitle,
    description,
    version,
    license,
    githubOwner,
    tauriIdentifier,
    ...(tauriUpdaterPubkey !== undefined ? { tauriUpdaterPubkey } : {}),
  };
}

/** プロジェクト名と任意の上書き値から既定の `ScaffoldOptions` を構築する */
export function buildDefaultOptions(
  rawName: string,
  overrides: Partial<ScaffoldOptions> = {},
): ScaffoldOptions {
  const name = validateProjectName(overrides.name ?? rawName);
  const meta = resolveDefaultMetadata(name, overrides);

  return {
    name,
    ...meta,
    projectType: overrides.projectType ?? "web",
    language: overrides.language ?? "ts",
    framework: overrides.framework ?? "svelte-vite",
    ui: overrides.ui ?? "aquarim",
    webDeploy: overrides.webDeploy ?? "cloudflare-pages",
    tauriUpdater: overrides.tauriUpdater ?? false,
    jsCheckJs: overrides.jsCheckJs ?? true,
    useCommonDocs: overrides.useCommonDocs ?? true,
    initGit: overrides.initGit ?? true,
    installDeps: overrides.installDeps ?? true,
  };
}

interface PromptHelpers {
  askValidatedText: (
    label: string,
    defaultValue: string,
    validate: (value: string) => string,
  ) => Promise<string>;
  askOptionalValidatedText: (
    label: string,
    validate: (value: string) => string,
  ) => Promise<string | undefined>;
  askBool: (label: string, defaultValue: boolean) => Promise<boolean>;
  askChoice: <T extends string>(
    label: string,
    choices: readonly { value: T; desc: string }[],
    defaultValue: T,
  ) => Promise<T>;
}

function createPromptHelpers(
  rl: ReturnType<typeof createInterface>,
): PromptHelpers {
  const askValidatedText: PromptHelpers["askValidatedText"] = async (
    label,
    defaultValue,
    validate,
  ) => {
    while (true) {
      const raw = await rl.question(`${label} [${defaultValue}]: `);
      const candidate =
        raw.trim() === "" && !hasControlChars(raw) ? defaultValue : raw;
      try {
        return validate(candidate);
      } catch (err) {
        console.log(`  ⚠️ ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  };

  const askOptionalValidatedText: PromptHelpers["askOptionalValidatedText"] =
    async (label, validate) => {
      while (true) {
        const raw = await rl.question(`${label}: `);
        if (raw.trim() === "" && !hasControlChars(raw)) {
          return undefined;
        }
        try {
          return validate(raw);
        } catch (err) {
          console.log(
            `  ⚠️ ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    };

  const askBool: PromptHelpers["askBool"] = async (label, defaultValue) => {
    const hint = defaultValue ? "Y/n" : "y/N";
    const answer = (await rl.question(`${label} [${hint}]: `))
      .trim()
      .toLowerCase();
    if (!answer) return defaultValue;
    return answer === "y" || answer === "yes";
  };

  const askChoice: PromptHelpers["askChoice"] = async <T extends string>(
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

  return {
    askValidatedText,
    askOptionalValidatedText,
    askBool,
    askChoice,
  };
}

function validateTargetDirInput(rawDir: string): string {
  if (hasControlChars(rawDir)) {
    throw new Error(
      `出力先ディレクトリ名に制御文字は使用できません: "${rawDir}"`,
    );
  }
  const trimmed = rawDir.trim();
  if (trimmed.length === 0) {
    throw new Error("出力先ディレクトリ名に空文字は指定できません");
  }
  validateProjectName(path.basename(path.resolve(trimmed)));
  return trimmed;
}

async function promptStackOptions(
  helpers: PromptHelpers,
  initial: ParsedCliArgs,
  defaults: ScaffoldOptions,
): Promise<{
  projectType: ProjectType;
  language: ScriptLanguage;
  jsCheckJs: boolean;
  framework: FrontendFramework;
  ui: UiLibrary;
  webDeploy: WebDeployTarget;
  tauriIdentifier: string;
  tauriUpdater: boolean;
  tauriUpdaterPubkey?: string;
}> {
  const projectType =
    initial.overrides.projectType ??
    (await helpers.askChoice<ProjectType>(
      "1. プロジェクト種別を選択してください:",
      [
        { value: "web", desc: "Web アプリ (Vite + Svelte 5)" },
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
      (await helpers.askChoice<ScriptLanguage>(
        "2. 言語を選択してください:",
        [
          { value: "ts", desc: "TypeScript（推奨）" },
          { value: "js", desc: "JavaScript" },
        ],
        defaults.language,
      ));
    if (language === "js" && initial.overrides.jsCheckJs === undefined) {
      jsCheckJs = await helpers.askBool(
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
  let tauriUpdaterPubkey = defaults.tauriUpdaterPubkey;

  if (projectType === "web" || projectType === "tauri") {
    framework =
      initial.overrides.framework ??
      (await helpers.askChoice<FrontendFramework>(
        "3. フロントエンド構成を選択してください:",
        [
          { value: "svelte-vite", desc: "Svelte 5 + Vite SPA" },
          { value: "vanilla", desc: "フレームワークなし (Vite のみ)" },
        ],
        defaults.framework,
      ));
    ui =
      initial.overrides.ui ??
      (await helpers.askChoice<UiLibrary>(
        "4. UI ライブラリを選択してください:",
        [
          {
            value: "aquarim",
            desc: "aquarim (Material 3 HCT + Tect 自律構造レイアウト)",
          },
          { value: "none", desc: "なし（独自 CSS のみ）" },
        ],
        defaults.ui,
      ));
  }
  if (projectType === "web") {
    webDeploy =
      initial.overrides.webDeploy ??
      (await helpers.askChoice<WebDeployTarget>(
        "5. デプロイ・CI 構成を選択してください:",
        [
          {
            value: "cloudflare-pages",
            desc: "Cloudflare Pages (wrangler.toml + 単一 ci.yml)",
          },
          { value: "ci-only", desc: "GitHub Actions CI のみ (ci.yml)" },
        ],
        defaults.webDeploy,
      ));
  }
  if (projectType === "tauri") {
    if (!initial.overrides.tauriIdentifier) {
      tauriIdentifier = await helpers.askValidatedText(
        "\nTauri identifier",
        defaults.tauriIdentifier,
        validateTauriIdentifier,
      );
    }
    if (initial.overrides.tauriUpdater === undefined) {
      tauriUpdater = await helpers.askBool(
        "Tauri Updater（署名付き自動更新）を有効にしますか？",
        defaults.tauriUpdater,
      );
    }
    if (tauriUpdater && initial.overrides.tauriUpdaterPubkey === undefined) {
      tauriUpdaterPubkey = await helpers.askOptionalValidatedText(
        "Tauri Updater 公開鍵 (minisign Base64、未設定時は空 Enter)",
        validateUpdaterPubkey,
      );
    }
  }
  return {
    projectType,
    language,
    jsCheckJs,
    framework,
    ui,
    webDeploy,
    tauriIdentifier,
    tauriUpdater,
    ...(tauriUpdaterPubkey !== undefined ? { tauriUpdaterPubkey } : {}),
  };
}

function formatUpdaterSummaryStatus(options: ScaffoldOptions): string {
  if (!options.tauriUpdater) return "OFF";
  if (options.tauriUpdaterPubkey) return "ON";
  return "OFF (公開鍵未指定)";
}

function printScaffoldSummary(
  targetDirInput: string,
  options: ScaffoldOptions,
): void {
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
      `  Tauri       : ${options.tauriIdentifier} (Updater: ${formatUpdaterSummaryStatus(options)})`,
    );
  }
  console.log(`  バージョン  : v${options.version} (${options.license})`);
  console.log(
    `  初期処理    : git init=${options.initGit ? "ON" : "OFF"}, bun install=${options.installDeps ? "ON" : "OFF"}`,
  );
}

/** 日本語の対話型ウィザードを実行し、出力先ディレクトリと確定済み `ScaffoldOptions` を返す */
export async function runInteractiveWizard(
  initial: ParsedCliArgs,
): Promise<{ targetDir: string; options: ScaffoldOptions }> {
  const rl = createInterface({ input: stdin, output: stdout });
  const helpers = createPromptHelpers(rl);

  try {
    console.log("\n=== ANKRED プロジェクト作成ウィザード ===\n");
    const targetDirInput =
      initial.targetDir !== undefined
        ? validateTargetDirInput(initial.targetDir)
        : await helpers.askValidatedText(
            "出力先ディレクトリ名",
            "my-app",
            validateTargetDirInput,
          );
    const baseName = validateProjectName(
      path.basename(path.resolve(targetDirInput)),
    );
    const defaults = buildDefaultOptions(baseName, initial.overrides);
    const stack = await promptStackOptions(helpers, initial, defaults);

    const appTitle =
      initial.overrides.appTitle ??
      (await helpers.askValidatedText(
        "\nアプリ／プロジェクト表示名",
        defaults.appTitle,
        (value) => validateSingleLineText(value, "appTitle"),
      ));
    const description =
      initial.overrides.description ??
      (await helpers.askValidatedText("説明文", defaults.description, (value) =>
        validateSingleLineText(value, "description"),
      ));
    const version =
      initial.overrides.version ??
      (await helpers.askValidatedText(
        "初期バージョン (SemVer)",
        defaults.version,
        validateVersion,
      ));
    const useCommonDocs =
      initial.overrides.useCommonDocs ??
      (await helpers.askBool(
        "../ankred-handler-one/ の共通規約参照を AGENTS.md に含めますか？",
        defaults.useCommonDocs,
      ));
    const initGit =
      initial.overrides.initGit ??
      (await helpers.askBool(
        "生成後に git init -b prime を実行しますか？",
        defaults.initGit,
      ));
    const installDeps =
      stack.projectType === "rust-crate"
        ? false
        : (initial.overrides.installDeps ??
          (await helpers.askBool(
            "生成後に bun install を実行しますか？",
            defaults.installDeps,
          )));

    const options = buildDefaultOptions(baseName, {
      appTitle,
      description,
      version,
      license: defaults.license,
      githubOwner: defaults.githubOwner,
      ...stack,
      useCommonDocs,
      initGit,
      installDeps,
    });

    printScaffoldSummary(targetDirInput, options);
    const ok = await helpers.askBool("\nこの内容で生成しますか？", true);
    if (!ok) {
      throw new Error("ユーザーにより生成がキャンセルされました。");
    }

    return { targetDir: targetDirInput, options };
  } finally {
    rl.close();
  }
}

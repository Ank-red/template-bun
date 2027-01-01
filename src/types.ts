/** プロジェクト種別 */
export type ProjectType = "web" | "tauri" | "bun-lib" | "rust-crate";

/** スクリプト言語（Rust 単体以外） */
export type ScriptLanguage = "ts" | "js";

/** フロントエンドフレームワーク（Web / Tauri 時） */
export type FrontendFramework = "svelte-vite" | "vanilla";

/** UI フレームワーク（Web / Tauri 時） */
export type UiLibrary = "aquarim" | "none";

/** Web アプリのデプロイ・CI 構成 */
export type WebDeployTarget = "cloudflare-pages" | "ci-only";

/** スキャフォールド生成オプション */
export interface ScaffoldOptions {
  /** ケバブケースのプロジェクト名（リポジトリ名・パッケージ名） */
  name: string;
  /** 人間向けの表示アプリ名 */
  appTitle: string;
  /** プロジェクトの簡潔な説明 */
  description: string;
  /** 初期 SemVer バージョン（既定: 1.0.0-pre.1） */
  version: string;
  /** SPDX ライセンス識別子（既定: GPL-3.0-only） */
  license: string;
  /** GitHub オーナー名（既定: Ank-red） */
  githubOwner: string;
  /** プロジェクト種別 */
  projectType: ProjectType;
  /** スクリプト言語（rust-crate では未使用） */
  language: ScriptLanguage;
  /** フロントエンドフレームワーク（web / tauri のみ） */
  framework: FrontendFramework;
  /** UI ライブラリ（web / tauri のみ） */
  ui: UiLibrary;
  /** Web デプロイ構成（web のみ） */
  webDeploy: WebDeployTarget;
  /** Tauri アプリケーション識別子（tauri のみ） */
  tauriIdentifier: string;
  /** Tauri Updater 署名を有効化するか（tauri のみ） */
  tauriUpdater: boolean;
  /** Tauri Updater 公開鍵（未設定時はローカルビルド保護のため Updater を無効出力） */
  tauriUpdaterPubkey?: string;
  /** JavaScript 選択時に JSDoc ベースの checkJs を有効化するか */
  jsCheckJs: boolean;
  /** `../ankred-handler-one/` 共通規約への参照を含めるか */
  useCommonDocs: boolean;
  /** 生成後に `git init -b prime` を実行するか */
  initGit: boolean;
  /** 生成後に `bun install` を実行するか（Bun 系のみ） */
  installDeps: boolean;
}

/** 生成される 1 ファイルの定義（副作用のない純粋データ） */
export interface GeneratedFile {
  /** プロジェクトルートからの相対パス（`/` 区切り） */
  path: string;
  /** ファイル本文（テキストは LF 改行・末尾改行あり、バイナリは `base64:<payload>` 形式） */
  content: string;
}

/** テンプレートが参照する主要パッケージ・ツールチェーンの既定バージョン定数 */
export const DEFAULT_VERSIONS = {
  rustVersion: "1.90",
  toolkitDev: "^1.6.1",
  aquarim: "^1.0.1",
  toolkitVr: "2.2.1",
  fontsourceNotoSansJp: "^6.0.2",
  fontsourceMonaspaceNeon: "^6.0.2",
  bunTypes: "^1.5.0",
  nodeTypes: "^26.6.12",
  knip: "^6.59.0",
  svelte: "^5.64.0",
  vitePluginSvelte: "^7.4.0",
  tsconfigSvelte: "^5.0.9",
  svelteCheck: "^4.8.2",
  vite: "^8.4.6",
  typescript: "^6.0.3",
  wrangler: "^4.177.0",
  tauriApi: "^2.13.0",
  tauriCli: "^2.13.1",
  tauriPluginOpener: "^2.7.3",
  tauriPluginProcess: "^2.4.0",
  tauriPluginUpdater: "^2.14.1",
} as const;

/** Windows デバイス予約名（プロジェクト名・Tauri identifier セグメントで使用不可） */
export const WINDOWS_RESERVED_NAMES: ReadonlySet<string> = new Set([
  "con",
  "prn",
  "aux",
  "nul",
  "com1",
  "com2",
  "com3",
  "com4",
  "com5",
  "com6",
  "com7",
  "com8",
  "com9",
  "lpt1",
  "lpt2",
  "lpt3",
  "lpt4",
  "lpt5",
  "lpt6",
  "lpt7",
  "lpt8",
  "lpt9",
]);

/** Rust 2024 厳格キーワードおよび予約語（クレート識別子としてそのまま使用不可） */
export const RUST_RESERVED_KEYWORDS: ReadonlySet<string> = new Set([
  "as",
  "async",
  "await",
  "break",
  "const",
  "continue",
  "crate",
  "dyn",
  "else",
  "enum",
  "extern",
  "false",
  "fn",
  "for",
  "gen",
  "if",
  "impl",
  "in",
  "let",
  "loop",
  "match",
  "mod",
  "move",
  "mut",
  "pub",
  "ref",
  "return",
  "self",
  "Self",
  "static",
  "struct",
  "super",
  "trait",
  "true",
  "type",
  "unsafe",
  "use",
  "where",
  "while",
  "abstract",
  "become",
  "box",
  "do",
  "final",
  "macro",
  "override",
  "priv",
  "try",
  "typeof",
  "unsized",
  "virtual",
  "yield",
]);

/** 入力文字列をケバブケースの安全なプロジェクト名へ正規化し検証する */
export function normalizeProjectName(raw: string): string {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!normalized || !/^[a-z0-9][a-z0-9-]*$/.test(normalized)) {
    throw new Error(
      `有効なプロジェクト名を指定してください（英小文字・数字・ハイフン）: "${raw}"`,
    );
  }
  if (WINDOWS_RESERVED_NAMES.has(normalized)) {
    throw new Error(
      `Windows 予約デバイス名はプロジェクト名に使用できません: "${normalized}"`,
    );
  }
  return normalized;
}

/** ケバブケースのプロジェクト名から人間向けのタイトル文字列を生成する */
export function toAppTitle(name: string): string {
  return name
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** ケバブケースのプロジェクト名から Rust クレート識別子（スネークケース）を生成する */
export function toRustCrateIdent(name: string): string {
  const ident = name.replace(/-/g, "_");
  if (/^[0-9]/.test(ident) || RUST_RESERVED_KEYWORDS.has(ident)) {
    return `crate_${ident}`;
  }
  return ident;
}

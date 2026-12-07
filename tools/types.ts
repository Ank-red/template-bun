/** プロジェクト種別 */
export type ProjectType = "web" | "tauri" | "bun-lib" | "rust-crate";

/** スクリプト言語（Rust 単体以外） */
export type ScriptLanguage = "ts" | "js";

/** フロントエンドフレームワーク（Web / Tauri 時） */
export type FrontendFramework = "svelte-vite" | "sveltekit" | "vanilla";

/** UI フレームワーク（Web / Tauri 時） */
export type UiLibrary = "beercss" | "none";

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
  /** ファイル本文（LF 改行・末尾改行あり） */
  content: string;
}

/** テンプレートが参照する主要パッケージ・ツールチェーンの既定バージョン定数 */
export const DEFAULT_VERSIONS = {
  rustVersion: "1.90",
  toolkitDev: "github:Ank-red/toolkit-dev#v1.0.0-pre.5",
  bunTypes: "^1.4.5",
  nodeTypes: "^26.6.11",
  svelte: "^5.60.2",
  vitePluginSvelte: "^7.3.3",
  svelteKit: "^2.70.4",
  adapterStatic: "^3.0.11",
  tsconfigSvelte: "^5.0.9",
  svelteCheck: "^4.7.9",
  vite: "^8.4.1",
  typescript: "^6.0.3",
  typescriptNative: "npm:typescript@~7.0.2",
  beercss: "^5.0.3",
  materialDynamicColors: "^1.2.0",
  wrangler: "^4.171.0",
  tauriApi: "^2.13.0",
  tauriCli: "^2.13.0",
  tauriPluginOpener: "^2.7.3",
  tauriPluginProcess: "^2.4.0",
  tauriPluginUpdater: "^2.14.1",
} as const;

/**
 * 入力文字列をケバブケースの安全なプロジェクト名へ正規化し検証する
 */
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
  return normalized;
}

/**
 * ケバブケースのプロジェクト名から人間向けのタイトル文字列を生成する
 */
export function toAppTitle(name: string): string {
  return name
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * ケバブケースのプロジェクト名から Rust クレート識別子（スネークケース）を生成する
 */
export function toRustCrateIdent(name: string): string {
  const ident = name.replace(/-/g, "_");
  return /^[0-9]/.test(ident) ? `crate_${ident}` : ident;
}

/** パストラバーサル防止・既存上書き保護付きの安全なファイル書き出しユーティリティ */
import { lstatSync, readdirSync, realpathSync } from "node:fs";
import type { Stats } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { hasControlChars } from "./escape.ts";
import type { GeneratedFile } from "./types.ts";

const BASE64_PREFIX = "base64:";

/** スキャフォールド書き出しオプション */
export interface WriteScaffoldOptions {
  /** 既存ファイルがあるディレクトリへの上書きを許可するか */
  force?: boolean;
  /** 書き出し後に `git init -b prime` を実行するか */
  initGit?: boolean;
  /** 書き出し後に `bun install` を実行するか */
  installDeps?: boolean;
  /** Bun プロジェクト（`package.json` あり）か */
  isBunProject?: boolean;
  /**
   * 書き出し後に `bun fmt` で整形するか
   *
   * 生成直後のプロジェクトが `bun fmt` 済みの整形状態で出力されるよう、CLI では常に有効にする。
   */
  formatFiles?: boolean;
}

/** スキャフォールド書き出し結果 */
export interface WriteScaffoldResult {
  targetDir: string;
  writtenCount: number;
}

function tryLstat(targetPath: string): Stats | null {
  try {
    return lstatSync(targetPath);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

function isWithinDirectory(
  baseDir: string,
  candidatePath: string,
  allowSame: boolean,
): boolean {
  const rel = path.relative(baseDir, candidatePath);
  if (rel === "") {
    return allowSame;
  }
  if (
    rel === ".." ||
    rel.startsWith(`..${path.sep}`) ||
    rel.startsWith("../") ||
    path.isAbsolute(rel)
  ) {
    return false;
  }
  return true;
}

function resolveSafeFilePath(
  absTarget: string,
  rawFilePath: string,
): { absFile: string; relSegments: string[] } {
  if (!rawFilePath || rawFilePath.trim().length === 0) {
    throw new Error("出力ファイルパスが空です");
  }
  if (hasControlChars(rawFilePath)) {
    throw new Error(
      `出力ファイルパスに制御文字は使用できません: "${rawFilePath}"`,
    );
  }
  if (
    rawFilePath.startsWith("/") ||
    rawFilePath.startsWith("\\") ||
    /^[A-Za-z]:/.test(rawFilePath) ||
    path.posix.isAbsolute(rawFilePath) ||
    path.win32.isAbsolute(rawFilePath)
  ) {
    throw new Error(
      `出力ファイルパスに絶対パスは使用できません: "${rawFilePath}"`,
    );
  }

  const normalizedRel = rawFilePath.replace(/\\/g, "/");
  if (normalizedRel.endsWith("/")) {
    throw new Error(
      `出力ファイルパスがディレクトリ表記になっています: "${rawFilePath}"`,
    );
  }

  const segments = normalizedRel.split("/");
  if (segments.some((seg) => seg === "" || seg === "..")) {
    throw new Error(
      `出力ファイルパスに不正なセグメントが含まれています: "${rawFilePath}"`,
    );
  }

  const absFile = path.resolve(absTarget, normalizedRel);
  if (!isWithinDirectory(absTarget, absFile, false)) {
    throw new Error(
      `出力ファイルパスが出力先ディレクトリ外を参照しています: "${rawFilePath}"`,
    );
  }

  const relFromTarget = path.relative(absTarget, absFile);
  const relSegments = relFromTarget.split(path.sep).filter(Boolean);
  if (relSegments.length === 0) {
    throw new Error(
      `出力ファイルパスが出力先ディレクトリ自体を指しています: "${rawFilePath}"`,
    );
  }

  return { absFile, relSegments };
}

function assertDirectoryPathSafe(
  absTarget: string,
  realTarget: string,
  relDirSegments: readonly string[],
  rawFilePath: string,
): void {
  let current = absTarget;
  for (const segment of relDirSegments) {
    current = path.join(current, segment);
    const stat = tryLstat(current);
    if (stat === null) {
      break;
    }
    if (stat.isSymbolicLink()) {
      throw new Error(
        `シンボリックリンク経由の書き込みは許可されていません: ${current}`,
      );
    }
    if (!stat.isDirectory()) {
      throw new Error(`親パスがディレクトリではありません: ${current}`);
    }
    const realCurrent = realpathSync(current);
    if (!isWithinDirectory(realTarget, realCurrent, true)) {
      throw new Error(
        `親ディレクトリが出力先ディレクトリ外へ逸脱しています: "${rawFilePath}"`,
      );
    }
  }
}

function runSubprocess(cmd: string[], cwd: string): void {
  const proc = Bun.spawnSync(cmd, {
    cwd,
    stdout: "inherit",
    stderr: "inherit",
  });
  if (proc.exitCode !== 0) {
    throw new Error(`コマンド実行に失敗しました: ${cmd.join(" ")}`);
  }
}

async function writeSingleScaffoldFile(context: {
  absTarget: string;
  realTarget: string;
  file: GeneratedFile;
  absFile: string;
  relSegments: string[];
}): Promise<void> {
  const { absTarget, realTarget, file, absFile, relSegments } = context;
  assertDirectoryPathSafe(
    absTarget,
    realTarget,
    relSegments.slice(0, -1),
    file.path,
  );

  const existingFileStat = tryLstat(absFile);
  if (existingFileStat !== null) {
    if (existingFileStat.isSymbolicLink()) {
      throw new Error(
        `シンボリックリンクへの上書きは許可されていません: ${absFile}`,
      );
    }
    if (existingFileStat.isDirectory()) {
      throw new Error(
        `出力先ファイルパスが既存ディレクトリと競合しています: ${absFile}`,
      );
    }
  }

  const parentDir = path.dirname(absFile);
  const preParentStat = tryLstat(parentDir);
  if (preParentStat !== null) {
    if (preParentStat.isSymbolicLink()) {
      throw new Error(
        `シンボリックリンク経由の書き込みは許可されていません: ${parentDir}`,
      );
    }
    if (!preParentStat.isDirectory()) {
      throw new Error(`親パスがディレクトリではありません: ${parentDir}`);
    }
    const preRealParent = realpathSync(parentDir);
    if (!isWithinDirectory(realTarget, preRealParent, true)) {
      throw new Error(
        `親ディレクトリが出力先ディレクトリ外へ逸脱しています: "${file.path}"`,
      );
    }
  }

  await mkdir(parentDir, { recursive: true });

  const postParentStat = tryLstat(parentDir);
  if (
    postParentStat === null ||
    postParentStat.isSymbolicLink() ||
    !postParentStat.isDirectory()
  ) {
    throw new Error(`出力先親ディレクトリの検証に失敗しました: ${parentDir}`);
  }
  const postRealParent = realpathSync(parentDir);
  if (!isWithinDirectory(realTarget, postRealParent, true)) {
    throw new Error(
      `親ディレクトリが出力先ディレクトリ外へ逸脱しています: "${file.path}"`,
    );
  }

  const postFileStat = tryLstat(absFile);
  if (postFileStat !== null) {
    if (postFileStat.isSymbolicLink()) {
      throw new Error(
        `シンボリックリンクへの上書きは許可されていません: ${absFile}`,
      );
    }
    if (postFileStat.isDirectory()) {
      throw new Error(
        `出力先ファイルパスが既存ディレクトリと競合しています: ${absFile}`,
      );
    }
  }

  if (file.content.startsWith(BASE64_PREFIX)) {
    const bytes = Uint8Array.from(
      Buffer.from(file.content.slice(BASE64_PREFIX.length).trim(), "base64"),
    );
    await Bun.write(absFile, bytes);
  } else {
    await Bun.write(absFile, file.content);
  }
}

function runPostWriteSetup(
  realTarget: string,
  options: WriteScaffoldOptions,
): void {
  const willRunFullFmt = Boolean(
    options.installDeps && options.isBunProject && options.formatFiles,
  );
  if (options.formatFiles && !willRunFullFmt) {
    console.log(
      "[template-bun] bun fmt --no-script で生成ファイルを整形しています...",
    );
    runSubprocess(["bun", "fmt", "--no-script"], realTarget);
  }

  if (options.initGit) {
    console.log("[template-bun] git init -b prime を実行しています...");
    runSubprocess(["git", "init", "-b", "prime"], realTarget);
  }

  if (options.installDeps && options.isBunProject) {
    console.log("[template-bun] bun install を実行しています...");
    runSubprocess(["bun", "install"], realTarget);
    if (options.formatFiles) {
      console.log(
        "[template-bun] bun run fmt でコード整形と ARCHITECTURE.md 生成を実行しています...",
      );
      runSubprocess(["bun", "run", "fmt"], realTarget);
    }
  }
}

/** 生成済みファイル配列を出力先ディレクトリへ書き出し、必要な初期セットアップを実行する */
export async function writeScaffold(
  targetDir: string,
  files: readonly GeneratedFile[],
  options: WriteScaffoldOptions = {},
): Promise<WriteScaffoldResult> {
  if (!targetDir || targetDir.trim().length === 0) {
    throw new Error("出力先ディレクトリが指定されていません");
  }
  if (hasControlChars(targetDir)) {
    throw new Error(
      `出力先ディレクトリに制御文字は使用できません: "${targetDir}"`,
    );
  }

  const absTarget = path.resolve(targetDir);
  const targetStat = tryLstat(absTarget);

  if (targetStat !== null) {
    if (targetStat.isSymbolicLink()) {
      throw new Error(
        `シンボリックリンクの出力先ディレクトリは許可されていません: ${absTarget}`,
      );
    }
    if (!targetStat.isDirectory()) {
      throw new Error(`出力先パスがディレクトリではありません: ${absTarget}`);
    }
    const entries = readdirSync(absTarget);
    if (entries.length > 0 && !options.force) {
      throw new Error(
        `出力先ディレクトリが空ではありません: ${absTarget}（上書きする場合は --force を指定してください）`,
      );
    }
  }

  // 全ファイルパスの構文・境界を先行検証し、不正入力による部分書き出しを防ぐ
  const resolvedFiles = files.map((file) => ({
    file,
    ...resolveSafeFilePath(absTarget, file.path),
  }));

  if (targetStat === null) {
    await mkdir(absTarget, { recursive: true });
    const createdStat = tryLstat(absTarget);
    if (
      createdStat === null ||
      createdStat.isSymbolicLink() ||
      !createdStat.isDirectory()
    ) {
      throw new Error(
        `出力先ディレクトリの作成検証に失敗しました: ${absTarget}`,
      );
    }
  }

  const realTarget = realpathSync(absTarget);

  for (const { file, absFile, relSegments } of resolvedFiles) {
    await writeSingleScaffoldFile({
      absTarget,
      realTarget,
      file,
      absFile,
      relSegments,
    });
  }

  runPostWriteSetup(realTarget, options);

  return {
    targetDir: absTarget,
    writtenCount: files.length,
  };
}

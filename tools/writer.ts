import { existsSync, readdirSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { GeneratedFile } from "./types.ts";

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
}

/** スキャフォールド書き出し結果 */
export interface WriteScaffoldResult {
  targetDir: string;
  writtenCount: number;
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

/**
 * 生成済みファイル配列を出力先ディレクトリへ書き出し、必要な初期セットアップを実行する
 */
export async function writeScaffold(
  targetDir: string,
  files: readonly GeneratedFile[],
  options: WriteScaffoldOptions = {},
): Promise<WriteScaffoldResult> {
  const absTarget = path.resolve(targetDir);

  if (existsSync(absTarget)) {
    const entries = readdirSync(absTarget);
    if (entries.length > 0 && !options.force) {
      throw new Error(
        `出力先ディレクトリが空ではありません: ${absTarget}（上書きする場合は --force を指定してください）`,
      );
    }
  } else {
    await mkdir(absTarget, { recursive: true });
  }

  for (const file of files) {
    const absFile = path.resolve(absTarget, file.path);
    await mkdir(path.dirname(absFile), { recursive: true });
    await Bun.write(absFile, file.content);
  }

  if (options.initGit) {
    console.log("[template-bun] git init -b prime を実行しています...");
    runSubprocess(["git", "init", "-b", "prime"], absTarget);
  }

  if (options.installDeps && options.isBunProject) {
    console.log("[template-bun] bun install を実行しています...");
    runSubprocess(["bun", "install"], absTarget);
  }

  return {
    targetDir: absTarget,
    writtenCount: files.length,
  };
}

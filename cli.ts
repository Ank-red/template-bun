#!/usr/bin/env bun
/** ANKRED 対話型プロジェクトスキャフォールド CLI (`ank-create` / `create-ankred`) */

import path from "node:path";
import { generateScaffoldFiles } from "./src/generator.ts";
import {
  buildDefaultOptions,
  parseCliArgs,
  runInteractiveWizard,
} from "./src/prompt.ts";
import { normalizeProjectName } from "./src/types.ts";
import { writeScaffold } from "./src/writer.ts";

function printHelp(): void {
  console.log(
    [
      "ANKRED Template Bun (`@ankred/template-bun`)",
      "",
      "使い方:",
      "  bunx github:Ank-red/template-bun [出力先ディレクトリ] [オプション]",
      "  bun run create -- [出力先ディレクトリ] [オプション]",
      "",
      "主なオプション:",
      "  --type <web|tauri|bun-lib|rust-crate>     プロジェクト種別",
      "  --lang <ts|js>                            言語（rust-crate 以外）",
      "  --framework <svelte-vite|vanilla>         フロントエンド構成",
      "  --ui <aquarim|none>                       UI ライブラリ",
      "  --deploy <cloudflare-pages|ci-only>       Web デプロイ構成",
      "  --identifier <ID>                         Tauri identifier",
      "  --updater / --no-updater                  Tauri Updater の有効/無効",
      "  --updater-pubkey <PUBKEY>                 Tauri Updater 署名検証用公開鍵",
      "  --check-js / --no-check-js                JS 選択時の checkJs 有効/無効",
      "  --title <TITLE>                           アプリ表示名",
      "  --description <DESC>                      プロジェクト説明",
      "  --version <SEMVER>                        初期バージョン（既定: 1.0.0-pre.1）",
      "  --license <SPDX>                          ライセンス（既定: GPL-3.0-only）",
      "  --owner <GITHUB_OWNER>                    GitHub オーナー（既定: Ank-red）",
      "  --no-common-docs                          ../ankred-handler-one/ 共通規約参照を含めない",
      "  --no-git                                  git init をスキップ",
      "  --no-install                              bun install をスキップ",
      "  --force                                   空でないディレクトリへの上書きを許可",
      "  -y, --yes                                 対話ウィザードを省略し既定値＋指定フラグで即生成",
      "  -h, --help                                このヘルプを表示",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  const parsed = parseCliArgs(Bun.argv.slice(2));
  if (parsed.help) {
    printHelp();
    return;
  }

  const { targetDir, options } = parsed.yes
    ? (() => {
        const dir = parsed.targetDir ?? "my-app";
        const name = normalizeProjectName(path.basename(path.resolve(dir)));
        return {
          targetDir: dir,
          options: buildDefaultOptions(name, parsed.overrides),
        };
      })()
    : await runInteractiveWizard(parsed);

  const files = generateScaffoldFiles(options);
  const result = await writeScaffold(targetDir, files, {
    force: parsed.force,
    initGit: options.initGit,
    installDeps: options.installDeps,
    isBunProject: options.projectType !== "rust-crate",
    formatFiles: true,
  });

  console.log("");
  console.log(
    `✅ ${result.writtenCount} 個のファイルを生成しました: ${result.targetDir}`,
  );
  console.log("\n次のステップ:");
  console.log(`  cd ${targetDir}`);
  if (options.projectType === "rust-crate") {
    console.log("  cargo test");
  } else {
    if (!options.installDeps) {
      console.log("  bun install");
      console.log("  bun run fmt");
    }
    if (options.projectType === "tauri") {
      console.log("  bun tauri dev");
    } else if (options.projectType === "web") {
      console.log("  bun run dev");
    } else {
      console.log("  bun test");
    }
    console.log("  bun run check");
  }
}

try {
  await main();
} catch (err) {
  console.error(
    `[template-bun][エラー] ${err instanceof Error ? err.message : String(err)}`,
  );
  process.exit(1);
}

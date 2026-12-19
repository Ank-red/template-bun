/**
 * 選択されたプロジェクト種別に応じて生成ファイル一式を統合するジェネレータ
 */
import { generateBunLibFiles } from "./templates/bunLib.ts";
import { generateDocFiles } from "./templates/docs.ts";
import { generateFrontendFiles } from "./templates/frontend.ts";
import { generateRustCrateFiles } from "./templates/rustCrate.ts";
import { generateTauriFiles } from "./templates/tauri.ts";
import type { GeneratedFile, ScaffoldOptions } from "./types.ts";

/**
 * `ScaffoldOptions` に応じて生成対象ファイル一覧を副作用なしで組み立てる
 */
export function generateScaffoldFiles(
  options: ScaffoldOptions,
): GeneratedFile[] {
  const rawFiles: GeneratedFile[] = [...generateDocFiles(options)];

  switch (options.projectType) {
    case "web":
      rawFiles.push(...generateFrontendFiles(options));
      break;
    case "tauri":
      rawFiles.push(...generateFrontendFiles(options));
      rawFiles.push(...generateTauriFiles(options));
      break;
    case "bun-lib":
      rawFiles.push(...generateBunLibFiles(options));
      break;
    case "rust-crate":
      rawFiles.push(...generateRustCrateFiles(options));
      break;
  }

  const seen = new Set<string>();
  const normalized: GeneratedFile[] = [];

  for (const file of rawFiles) {
    const cleanPath = file.path.replace(/\\/g, "/").replace(/^\/+/, "");
    if (seen.has(cleanPath)) {
      throw new Error(`テンプレート出力パスが重複しています: ${cleanPath}`);
    }
    seen.add(cleanPath);

    if (file.content.startsWith("base64:")) {
      normalized.push({
        path: cleanPath,
        content: file.content,
      });
      continue;
    }

    const lfContent = file.content.replace(/\r\n/g, "\n");
    normalized.push({
      path: cleanPath,
      content: lfContent.endsWith("\n") ? lfContent : `${lfContent}\n`,
    });
  }

  return normalized.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * `@ankred/template-bun` スキャフォールド生成エンジンの公開エントリポイント
 */
export {
  escapeHtml,
  escapeHtmlAttr,
  escapeJsString,
  escapeRustString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "./src/escape.ts";
export { generateScaffoldFiles } from "./src/generator.ts";
export {
  buildDefaultOptions,
  parseCliArgs,
  runInteractiveWizard,
  type ParsedCliArgs,
} from "./src/prompt.ts";
export {
  encodeIcnsFromPng128,
  encodeIcoFromPng,
  encodeRgbaPng,
  generateDefaultTauriIcons,
} from "./src/tauriIcons.ts";
export {
  DEFAULT_VERSIONS,
  normalizeProjectName,
  toAppTitle,
  toRustCrateIdent,
  type FrontendFramework,
  type GeneratedFile,
  type ProjectType,
  type ScaffoldOptions,
  type ScriptLanguage,
  type UiLibrary,
  type WebDeployTarget,
} from "./src/types.ts";
export {
  writeScaffold,
  type WriteScaffoldOptions,
  type WriteScaffoldResult,
} from "./src/writer.ts";

export {
  escapeHtml,
  escapeHtmlAttr,
  escapeJsString,
  escapeRustString,
  escapeTomlString,
  escapeYamlDoubleQuoted,
  sanitizeSingleLine,
} from "./tools/escape.ts";
export { generateScaffoldFiles } from "./tools/generator.ts";
export {
  buildDefaultOptions,
  parseCliArgs,
  runInteractiveWizard,
  type ParsedCliArgs,
} from "./tools/prompt.ts";
export {
  encodeIcnsFromPng128,
  encodeIcoFromPng,
  encodeRgbaPng,
  generateDefaultTauriIcons,
} from "./tools/tauriIcons.ts";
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
} from "./tools/types.ts";
export {
  writeScaffold,
  type WriteScaffoldOptions,
  type WriteScaffoldResult,
} from "./tools/writer.ts";

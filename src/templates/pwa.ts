/** PWA マニフェスト・Service Worker・アイコン生成テンプレート */
import { escapeHtml, sanitizeSingleLine } from "../escape.ts";
import { generateDefaultPwaImages, PWA_IMAGE_SIZES } from "../tauriIcons.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";

/** PWA の背景色・テーマ色（既定アイコンの地色） */
const PWA_THEME_COLOR = "#111318";

/** Web / PWA 標準 4 点セットの対象（Web アプリのみ）かを判定する */
export function isPwaProject(options: ScaffoldOptions): boolean {
  return options.projectType === "web";
}

/** 静的ファイルの配置先ディレクトリ（常に `public/`） */
export function staticDir(_options?: ScaffoldOptions): string {
  return "public";
}

/**
 * Web App Manifest（`display_override`・`description`・wide / narrow
 * スクリーンショット付き）を生成する
 */
function buildWebManifest(options: ScaffoldOptions): string {
  const title = sanitizeSingleLine(options.appTitle);
  const { wide, narrow, icon192, icon512 } = PWA_IMAGE_SIZES;
  const manifest = {
    name: title,
    short_name: title,
    description: sanitizeSingleLine(options.description),
    lang: "ja",
    start_url: "./",
    scope: "./",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    background_color: PWA_THEME_COLOR,
    theme_color: PWA_THEME_COLOR,
    icons: [
      {
        src: "pwa/icon-192.png",
        sizes: `${icon192}x${icon192}`,
        type: "image/png",
      },
      {
        src: "pwa/icon-512.png",
        sizes: `${icon512}x${icon512}`,
        type: "image/png",
      },
    ],
    screenshots: [
      {
        src: "pwa/screenshot-wide.png",
        sizes: `${wide.width}x${wide.height}`,
        type: "image/png",
        form_factor: "wide",
        label: `${title}（PC 表示）`,
      },
      {
        src: "pwa/screenshot-narrow.png",
        sizes: `${narrow.width}x${narrow.height}`,
        type: "image/png",
        form_factor: "narrow",
        label: `${title}（モバイル表示）`,
      },
    ],
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/**
 * PWA 用の `<head>` 要素（`viewport-fit=cover`・manifest・テーマ色・説明）を生成する
 *
 * @param indent 各行の先頭に付けるインデント
 */
export function buildPwaHeadTags(
  options: ScaffoldOptions,
  indent: string,
): string {
  const desc = escapeHtml(sanitizeSingleLine(options.description));
  return [
    `<meta name="description" content="${desc}" />`,
    `<meta name="theme-color" content="${PWA_THEME_COLOR}" />`,
    `<link rel="manifest" href="./manifest.webmanifest" />`,
    `<link rel="apple-touch-icon" href="./pwa/icon-192.png" />`,
  ]
    .map((line) => `${indent}${line}`)
    .join("\n");
}

/** PWA 時の viewport（セーフエリアまで描画領域を広げる） */
export const PWA_VIEWPORT =
  "width=device-width, initial-scale=1, viewport-fit=cover";

/**
 * セーフエリア・タイトルバー領域・View Transitions の共通スタイル
 *
 * `TectShell`（`.aq-tect-shell`）利用時はシェル側が WCO・セーフエリアを管理するため `body` パディングを適用しない。
 */
const PWA_CSS = `/* Web / PWA 標準: セーフエリア・ウィンドウ コントロール オーバーレイ・View Transitions */
:root {
  --app-inset-top: max(
    env(safe-area-inset-top, 0px),
    env(titlebar-area-height, 0px)
  );
  --app-inset-right: env(safe-area-inset-right, 0px);
  --app-inset-bottom: env(safe-area-inset-bottom, 0px);
  --app-inset-left: env(safe-area-inset-left, 0px);
}

body:not(:has(> .aq-tect-shell)) {
  padding: calc(var(--app-gutter, 0px) + var(--app-inset-top))
    calc(var(--app-gutter, 0px) + var(--app-inset-right))
    calc(var(--app-gutter, 0px) + var(--app-inset-bottom))
    calc(var(--app-gutter, 0px) + var(--app-inset-left));
}

:focus-visible {
  outline: 2px solid var(--primary, currentColor);
  outline-offset: 2px;
}

@view-transition {
  navigation: auto;
}

@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }
}
`;

/** View Transitions の安全な呼び出しヘルパー（非対応環境・動きを減らす設定では即時反映） */
function buildViewTransitionHelper(isTs: boolean): string {
  if (isTs) {
    return `/**
 * 画面の更新を View Transitions 付きで実行する
 *
 * 非対応ブラウザや「視差効果を減らす」設定の環境では、アニメーションなしで即時に更新する。
 */
export function runViewTransition(update: () => void | Promise<void>): void {
  const reduceMotion =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (
    reduceMotion ||
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function"
  ) {
    void update();
    return;
  }
  document.startViewTransition(update);
}
`;
  }
  return `/**
 * 画面の更新を View Transitions 付きで実行する
 *
 * 非対応ブラウザや「視差効果を減らす」設定の環境では、アニメーションなしで即時に更新する。
 * @param {() => void | Promise<void>} update
 * @returns {void}
 */
export function runViewTransition(update) {
  const reduceMotion =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (
    reduceMotion ||
    typeof document === "undefined" ||
    typeof document.startViewTransition !== "function"
  ) {
    void update();
    return;
  }
  document.startViewTransition(update);
}
`;
}

/** Cloudflare Pages 向けの既定セキュリティヘッダー */
const CLOUDFLARE_HEADERS = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`;

/** Web / PWA 標準 4 点セットの静的ファイル群（manifest・画像・共通 CSS・View Transitions ヘルパー）を生成する */
export function generatePwaFiles(options: ScaffoldOptions): GeneratedFile[] {
  if (!isPwaProject(options)) return [];
  const dir = staticDir(options);
  const ext = options.language;
  const files: GeneratedFile[] = [
    { path: `${dir}/manifest.webmanifest`, content: buildWebManifest(options) },
    ...generateDefaultPwaImages(`${dir}/pwa`),
    { path: "src/pwa.css", content: PWA_CSS },
    {
      path: `src/core/viewTransition.${ext}`,
      content: buildViewTransitionHelper(ext === "ts"),
    },
  ];
  if (options.webDeploy === "cloudflare-pages") {
    files.push({ path: `${dir}/_headers`, content: CLOUDFLARE_HEADERS });
  }
  return files;
}

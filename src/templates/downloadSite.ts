import { escapeHtml, escapeHtmlAttr, sanitizeSingleLine } from "../escape.ts";
import type { GeneratedFile, ScaffoldOptions } from "../types.ts";

/** 公式ダウンロードサイトを配置する ANKRED のドメイン */
export const DOWNLOAD_SITE_DOMAIN = "ank.red";

/**
 * 公式ダウンロードサイト（GitHub Pages）を生成する対象（Public な Tauri アプリ）かを判定する
 *
 * Private（`UNLICENSED`）アプリは公開ダウンロードページを作成しない。
 */
export function hasDownloadSite(options: ScaffoldOptions): boolean {
  return options.projectType === "tauri" && options.license !== "UNLICENSED";
}

/**
 * ダウンロードサイトの公開ホスト名（`<repo>.ank.red`）
 */
export function downloadSiteHost(options: ScaffoldOptions): string {
  return `${options.name}.${DOWNLOAD_SITE_DOMAIN}`;
}

/**
 * リリースワークフローの表示名（`workflow_run` の監視対象と一致させる）
 */
export function releaseWorkflowName(options: ScaffoldOptions): string {
  return `Release ${options.appTitle}`;
}

function buildSiteHtml(options: ScaffoldOptions): string {
  const title = escapeHtml(sanitizeSingleLine(options.appTitle));
  const desc = escapeHtml(sanitizeSingleLine(options.description));
  const descAttr = escapeHtmlAttr(sanitizeSingleLine(options.description));
  const repoUrl = escapeHtmlAttr(
    `https://github.com/${options.githubOwner}/${options.name}`,
  );
  return `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1, viewport-fit=cover"
    />
    <meta name="description" content="${descAttr}" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <link rel="stylesheet" href="./style.css" />
    <title>${title} — ダウンロード</title>
  </head>
  <body>
    <main>
      <header>
        <img src="./favicon.svg" alt="" width="72" height="72" />
        <h1>${title}</h1>
        <p>${desc}</p>
      </header>

      <section aria-labelledby="download-heading">
        <h2 id="download-heading">ダウンロード</h2>
        <p>
          <a class="button" href="${repoUrl}/releases/latest">最新版をダウンロード</a>
        </p>
        <ul>
          <li>Windows: インストーラー（<code>.exe</code>）</li>
          <li>Linux: <code>.deb</code> / <code>.rpm</code> / <code>.AppImage</code></li>
        </ul>
        <p>
          過去のバージョンや更新内容は
          <a href="${repoUrl}/releases">リリース一覧</a> をご覧ください。
        </p>
      </section>

      <section aria-labelledby="usage-heading">
        <h2 id="usage-heading">使い方</h2>
        <p>
          使い方はアプリ内の「使い方ガイド」と
          <a href="${repoUrl}#readme">README</a> にまとめています。
        </p>
      </section>
    </main>

    <footer>
      <p>ANKRED — "Creative be FREE"</p>
    </footer>
  </body>
</html>
`;
}

const SITE_CSS = `:root {
  color-scheme: dark;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  line-height: 1.7;
  background: #111318;
  color: #e5e7eb;
}

body {
  margin: 0;
  padding: calc(1.5rem + env(safe-area-inset-top, 0px))
    calc(1.5rem + env(safe-area-inset-right, 0px))
    calc(1.5rem + env(safe-area-inset-bottom, 0px))
    calc(1.5rem + env(safe-area-inset-left, 0px));
}

main {
  max-width: 44rem;
  margin: 0 auto;
  display: grid;
  gap: 2rem;
}

header {
  text-align: center;
}

h1 {
  color: #f87171;
  margin: 0.5rem 0;
}

a {
  color: #fca5a5;
}

.button {
  display: inline-block;
  padding: 0.75rem 1.5rem;
  border-radius: 0.75rem;
  background: #991b1b;
  color: #fff;
  font-weight: 700;
  text-decoration: none;
}

.button:focus-visible,
a:focus-visible {
  outline: 3px solid #f87171;
  outline-offset: 3px;
}

footer {
  margin-top: 3rem;
  text-align: center;
  color: #9ca3af;
}
`;

/**
 * Public な Tauri アプリ向けの公式ダウンロードサイト（`site/`）を生成する
 *
 * 配備は単一の `.github/workflows/ci.yml` 内 `deploy-site` ジョブが担当する。
 *
 * @param faviconSvg サイトで使用するアイコン（アプリのファビコンと共通）
 */
export function generateDownloadSiteFiles(
  options: ScaffoldOptions,
  faviconSvg: string,
): GeneratedFile[] {
  if (!hasDownloadSite(options)) return [];
  return [
    { path: "site/index.html", content: buildSiteHtml(options) },
    { path: "site/style.css", content: SITE_CSS },
    { path: "site/favicon.svg", content: faviconSvg },
    { path: "site/CNAME", content: `${downloadSiteHost(options)}\n` },
  ];
}

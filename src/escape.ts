/**
 * テンプレート生成向けのフォーマット別文字列エスケープユーティリティ（外部依存ゼロ）
 *
 * ユーザー入力（アプリ名・説明文・バージョン・ライセンス・GitHub オーナー・Tauri ID 等）を
 * TOML / YAML / HTML / JS・TS / Rust テンプレートへ安全に展開し、構文破壊やインジェクションを防ぐ。
 */

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/g;

/**
 * 文字列に ASCII 制御文字（U+0000–U+001F / U+007F）が含まれているかを判定する
 */
export function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * TOML 基本文字列 (`"..."`) 内部向けにエスケープする（外側の引用符は含まない）
 */
export function escapeTomlString(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i] ?? "";
    const code = value.charCodeAt(i);
    switch (ch) {
      case "\\":
        out += "\\\\";
        break;
      case '"':
        out += '\\"';
        break;
      case "\b":
        out += "\\b";
        break;
      case "\t":
        out += "\\t";
        break;
      case "\n":
        out += "\\n";
        break;
      case "\f":
        out += "\\f";
        break;
      case "\r":
        out += "\\r";
        break;
      default:
        if (code < 0x20 || code === 0x7f) {
          out += `\\u${code.toString(16).padStart(4, "0")}`;
        } else {
          out += ch;
        }
        break;
    }
  }
  return out;
}

/**
 * JSON.stringify 準拠の安全な二重引用符 YAML スカラー文字列を返す（外側の `"` を含む）
 */
export function escapeYamlDoubleQuoted(value: string): string {
  return JSON.stringify(value)
    .replace(/\u007f/g, "\\u007f")
    .replace(/\u0085/g, "\\u0085")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * HTML テキスト本文向けに `& < > " '` をエンティティ化する
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * HTML 属性値向けに `& < > " '` および改行・制御文字を安全にエンティティ化する
 */
export function escapeHtmlAttr(value: string): string {
  return escapeHtml(value)
    .replace(/\r/g, "&#13;")
    .replace(/\n/g, "&#10;")
    .replace(/\t/g, "&#9;")
    .replace(CONTROL_CHARS_RE, "");
}

/**
 * JavaScript / TypeScript の文字列リテラルへ安全化する（外側の `"` を含む）
 *
 * `</script>` 脱出を防ぐため `<`, `>`, `&` および JS 行終端文字（U+2028 / U+2029）もエスケープする。
 */
export function escapeJsString(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Rust 通常文字列リテラル (`"..."`) 内部向けにエスケープする（外側の引用符は含まない）
 */
export function escapeRustString(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const ch = value[i] ?? "";
    const code = value.charCodeAt(i);
    switch (ch) {
      case "\\":
        out += "\\\\";
        break;
      case '"':
        out += '\\"';
        break;
      case "\n":
        out += "\\n";
        break;
      case "\r":
        out += "\\r";
        break;
      case "\t":
        out += "\\t";
        break;
      case "\0":
        out += "\\0";
        break;
      default:
        if (code < 0x20 || code === 0x7f) {
          out += `\\u{${code.toString(16)}}`;
        } else {
          out += ch;
        }
        break;
    }
  }
  return out;
}

/**
 * Markdown 見出しや Rust ドキュメントコメント（`//!`）向けに改行・制御文字を単一行へ正規化する
 */
export function sanitizeSingleLine(value: string): string {
  return value
    .replace(/[\r\n]+/g, " ")
    .replace(CONTROL_CHARS_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

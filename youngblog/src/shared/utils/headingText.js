/**
 * 标题文本规范化（纯函数）
 *
 * 运行时目录（tocModel）与构建期索引（contentIndex）共用同一套星标与空白规则，
 * 避免 `blogs.json.headings` 与页面生成的目录出现差异。
 */

/** 标题末尾的「星标」标记：`【!】`、`[!]`、`［!］`（全角/半角感叹号均可） */
export const STAR_MARKER_RE = /(?:【\s*[!！]\s*】|\[\s*[!！]\s*\]|［\s*[!！]\s*］)\s*$/u

/** 只有标记、没有文字的标题仍然保留一个兜底文本 */
const FALLBACK_TEXT = '未命名标题' // i18n-ignore: 纯函数模型兜底文本

export function collapseHeadingWhitespace(value) {
  return String(value ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t\r\n]+/g, ' ')
    .trim()
}

/**
 * 解析标题文字：去掉末尾星标，并标记是否带星。
 * @param {string} raw 原始标题文字
 * @param {boolean} explicitStar 渲染阶段已确认的星标（`data-star-marked`）
 * @returns {{ text: string, star: boolean }}
 */
export function normalizeHeadingLabel(raw, explicitStar = false) {
  const clean = collapseHeadingWhitespace(raw)
  const marked = STAR_MARKER_RE.test(clean)
  const text = marked ? collapseHeadingWhitespace(clean.replace(STAR_MARKER_RE, '')) : clean
  return {
    text: text || clean || FALLBACK_TEXT,
    star: Boolean(explicitStar) || marked,
  }
}
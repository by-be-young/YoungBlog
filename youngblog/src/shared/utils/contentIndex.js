import { marked } from 'marked'
import { stripFrontMatter } from './textStats.js'
import { normalizeHeadingLabel } from './headingText.js'

/** 中文阅读速度约 400 字/分钟，用于构建期 readingTime 估算 */
export const READING_CHARS_PER_MINUTE = 400

/**
 * 估算阅读时长（分钟，至少 1 分钟）。
 * @param {number} wordCount
 * @param {number} [charsPerMinute]
 * @returns {number}
 */
export function estimateReadingTime(wordCount, charsPerMinute = READING_CHARS_PER_MINUTE) {
  const count = Number(wordCount) || 0
  const speed = Number(charsPerMinute) > 0 ? Number(charsPerMinute) : READING_CHARS_PER_MINUTE
  if (count <= 0) return 1
  return Math.max(1, Math.ceil(count / speed))
}

/**
 * 从 Markdown 正文提取纯文本摘要（用于索引与分享描述）。
 * @param {string} markdown
 * @param {number} [maxLen]
 * @returns {string}
 */
export function extractSummary(markdown, maxLen = 140) {
  const body = stripFrontMatter(markdown)
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[#([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*#{1,6}\s+.*$/gm, ' ')
    .replace(/^\s*\|.*\|\s*$/gm, ' ')
    .replace(/^\s*[=-]{3,}\s*$/gm, ' ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

  const limit = Math.max(1, Number(maxLen) || 140)
  if (plain.length <= limit) return plain
  return `${plain.slice(0, limit).trimEnd()}...`
}

function inlinePlainText(tokens) {
  if (!Array.isArray(tokens)) return ''
  return tokens
    .map((token) => {
      if (!token) return ''
      if (token.type === 'br') return ' '
      if (token.type === 'image') return token.text || inlinePlainText(token.tokens)
      if (Array.isArray(token.tokens) && token.tokens.length) {
        return inlinePlainText(token.tokens)
      }
      return token.text || ''
    })
    .join('')
}

function collectHeadingTokens(tokens, result, maxLevel) {
  if (!Array.isArray(tokens)) return
  for (const token of tokens) {
    if (!token) continue
    if (token.type === 'heading') {
      const level = Number(token.depth)
      if (!Number.isInteger(level) || level < 1 || level > maxLevel) continue
      const rawText = inlinePlainText(token.tokens) || token.text || ''
      if (!String(rawText).trim()) continue
      const { text } = normalizeHeadingLabel(rawText)
      if (text) result.push({ level, text })
      continue
    }
    if (token.type === 'blockquote' && token.tokens) {
      collectHeadingTokens(token.tokens, result, maxLevel)
      continue
    }
    if (token.type === 'list' && Array.isArray(token.items)) {
      for (const item of token.items) {
        collectHeadingTokens(item?.tokens, result, maxLevel)
      }
    }
  }
}

/**
 * 按 TOC 规则提取标题（去星标、折叠空白、跳过空标题与代码块）。
 * @param {string} markdown
 * @param {{ maxLevel?: number }} [options]
 * @returns {Array<{ level: number, text: string }>}
 */
export function extractHeadings(markdown, options = {}) {
  const maxLevel = Math.min(3, Math.max(1, Number(options.maxLevel) || 3))
  const body = stripFrontMatter(markdown)
  if (!body.trim()) return []
  const tokens = marked.lexer(body)
  const result = []
  collectHeadingTokens(tokens, result, maxLevel)
  return result
}

/**
 * 根据正文的主要文字体系判断文章语言。
 * @param {string} markdown
 * @param {string} [fallback]
 * @returns {'zh-CN' | 'ja' | 'en' | string}
 */
export function detectContentLanguage(markdown, fallback = 'zh-CN') {
  const body = stripFrontMatter(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`\n]*`/g, ' ')
  const kana = (body.match(/[\u3040-\u30ff]/g) || []).length
  const han = (body.match(/[\u4e00-\u9fff]/g) || []).length
  const latinWords = (body.match(/[A-Za-z]{2,}/g) || []).length

  if (kana >= 20 && kana * 5 >= han) return 'ja'
  if (latinWords >= 30 && han < latinWords * 2) return 'en'
  if (han > 0) return 'zh-CN'
  if (latinWords > 0) return 'en'
  return fallback
}
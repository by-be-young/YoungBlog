/**
 * 三语硬编码检查脚本（U-03）
 * ------------------------------------------------------------------
 * 扫描 `src/**\/*.vue` 与 `src/**\/*.js`，找出绕过 `useI18nStore`
 * 直接写在模板或脚本里的中文用户可见文案。
 *
 * 规则：
 *   I01 模板文本节点：`<template>` 中出现硬编码中文文本
 *   I02 模板属性：`aria-label` / `aria-description` / `title` / `placeholder` / `alt`
 *       的静态值或绑定表达式中出现硬编码中文
 *   I03 脚本文本：`.js` 与 `.vue` 的 `<script>` 中出现硬编码中文
 *       （注释已剥离；带 `data-i18n` 的 HTML 模板占位与 `i18n-ignore` 标记行豁免）
 *   I04 三语词典：`i18nStore.js` 的 zh / en / ja 键集合与 `{param}` 占位符一致
 *
 * 豁免方式：
 *   - 行级：在所在行或上一行写 `i18n-ignore`（如 `<!-- i18n-ignore: 品牌水印 -->`）
 *   - 文件级：仅限词典、三语内联字典与数据键映射（见 FILE_IGNORE）
 *
 * 用法：
 *   node scripts/check-i18n.mjs            # 有 error 时退出码 1
 *   node scripts/check-i18n.mjs --strict   # warning 也会导致退出码 1
 *   node scripts/check-i18n.mjs --json     # 输出 JSON
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SRC_DIR = join(ROOT, 'src')

const args = new Set(process.argv.slice(2))
const STRICT = args.has('--strict')
const JSON_OUT = args.has('--json')

/** 汉字（含扩展 A 区） */
const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff]/
const IGNORE_MARK = 'i18n-ignore'

/** 文件级豁免：词典本身、三语内联字典、数据键映射 */
const FILE_IGNORE = new Set([
  'src/shared/stores/i18nStore.js',
  'src/shared/composables/useEntryLoader.js',
  'src/shared/utils/blogTypeTone.js',
])

/** 需要检查的属性 */
const CHECKED_ATTRS = ['aria-label', 'aria-description', 'title', 'placeholder', 'alt']

function collectFiles(dir, files = []) {
  if (!existsSync(dir)) return files
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      collectFiles(full, files)
    } else if (entry.isFile() && /\.(vue|js)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

function createReporter() {
  const items = []
  const add = (level, rule, file, line, message) => {
    items.push({ level, rule, file: relative(ROOT, file), line, message })
  }
  return {
    items,
    error: (rule, file, line, message) => add('error', rule, file, line, message),
    warn: (rule, file, line, message) => add('warning', rule, file, line, message),
  }
}

/** 行号（1 起始） */
function lineOf(source, index) {
  return source.slice(0, index).split('\n').length
}

/** 该行或上一行带 i18n-ignore 标记 */
function isLineIgnored(lines, lineNumber) {
  const current = lines[lineNumber - 1] || ''
  const prev = lines[lineNumber - 2] || ''
  return current.includes(IGNORE_MARK) || prev.includes(IGNORE_MARK)
}

/** 把 HTML 注释替换为空格，保留换行 */
function maskHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
}

/** 把 JS 注释替换为空格，保留换行、字符串与正则字面量 */
function maskJsComments(source) {
  const out = []
  let i = 0
  const len = source.length

  const isRegexStart = (prevWord, prevChar) => {
    if (prevWord) {
      return /^(?:return|typeof|instanceof|case|in|of|new|delete|void|throw|yield|await|else|do)$/.test(prevWord)
    }
    if (!prevChar) return true
    return '(,=:[!&|?{};+-*%^~<>'.includes(prevChar)
  }

  function scanCode(stopAtBrace) {
    let depth = 0
    let prevWord = ''
    let prevChar = ''
    let word = ''
    while (i < len) {
      const ch = source[i]
      const next = source[i + 1]
      if (stopAtBrace && ch === '}' && depth === 0) return
      if (ch === "'" || ch === '"') {
        const quote = ch
        out.push(ch)
        i += 1
        while (i < len) {
          const c = source[i]
          out.push(c)
          if (c === '\\') {
            if (i + 1 < len) out.push(source[i + 1])
            i += 2
            continue
          }
          i += 1
          if (c === quote) break
        }
        prevWord = ''
        prevChar = quote
        continue
      }
      if (ch === '`') {
        out.push(ch)
        i += 1
        scanTemplate()
        prevWord = ''
        prevChar = '`'
        continue
      }
      if (ch === '/' && next === '/') {
        while (i < len && source[i] !== '\n') {
          out.push(' ')
          i += 1
        }
        continue
      }
      if (ch === '/' && next === '*') {
        out.push('  ')
        i += 2
        while (i < len && !(source[i] === '*' && source[i + 1] === '/')) {
          out.push(source[i] === '\n' ? '\n' : ' ')
          i += 1
        }
        if (i < len) {
          out.push('  ')
          i += 2
        }
        continue
      }
      if (ch === '/' && isRegexStart(prevWord, prevChar)) {
        out.push(ch)
        i += 1
        let inClass = false
        while (i < len) {
          const c = source[i]
          out.push(c)
          if (c === '\\') {
            if (i + 1 < len) out.push(source[i + 1])
            i += 2
            continue
          }
          if (c === '[') inClass = true
          else if (c === ']') inClass = false
          else if (c === '/' && !inClass) {
            i += 1
            while (i < len && /[a-z]/i.test(source[i])) {
              out.push(source[i])
              i += 1
            }
            break
          }
          i += 1
        }
        prevWord = ''
        prevChar = '/'
        continue
      }
      out.push(ch)
      if (/[A-Za-z_$]/.test(ch)) {
        word += ch
        prevWord = word
        prevChar = ch
      } else if (!/\s/.test(ch)) {
        word = ''
        prevWord = ''
        prevChar = ch
      }
      if (ch === '{') depth += 1
      else if (ch === '}') depth -= 1
      i += 1
    }
  }

  function scanTemplate() {
    while (i < len) {
      const ch = source[i]
      if (ch === '\\') {
        out.push(ch)
        if (i + 1 < len) out.push(source[i + 1])
        i += 2
        continue
      }
      if (ch === '`') {
        out.push(ch)
        i += 1
        return
      }
      if (ch === '$' && source[i + 1] === '{') {
        out.push('${')
        i += 2
        scanCode(true)
        if (i < len && source[i] === '}') {
          out.push('}')
          i += 1
        }
        continue
      }
      out.push(ch)
      i += 1
    }
  }

  scanCode(false)
  return out.join('')
}

/** 找到开始标签的结束 `>`（跳过引号内内容） */
function findTagEnd(text, start) {
  let i = start + 1
  let quote = ''
  while (i < text.length) {
    const ch = text[i]
    if (quote) {
      if (ch === quote) quote = ''
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === '>') {
      return i
    }
    i += 1
  }
  return text.length - 1
}

/** 检查单个标签上的用户可见属性 */
function checkTagAttrs(tag, addIssue) {
  // 静态属性：aria-label="中文" / title='中文' ...
  const staticRe = new RegExp(
    `(?:^|\\s)(${CHECKED_ATTRS.join('|')})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'g',
  )
  let m
  while ((m = staticRe.exec(tag)) !== null) {
    const value = m[2] ?? m[3] ?? ''
    if (HAN_RE.test(value)) {
      addIssue(m[1], `静态属性 ${m[1]} 硬编码中文：「${value.trim()}」`)
    }
  }
  // 绑定属性：:aria-label="expr"
  const boundRe = new RegExp(
    `(?:^|\\s)(?::|v-bind:)(${CHECKED_ATTRS.join('|')})\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
    'g',
  )
  while ((m = boundRe.exec(tag)) !== null) {
    const expr = m[2] ?? m[3] ?? ''
    if (HAN_RE.test(expr)) {
      addIssue(m[1], `绑定属性 ${m[1]} 中出现硬编码中文：「${expr.trim()}」`)
    }
  }
}

/** 扫描 `<template>` 区块 */
function checkTemplate(template, lineOffset, sourceLines, file, reporter) {
  const masked = maskHtmlComments(template)
  let i = 0
  while (i < masked.length) {
    if (masked[i] === '<') {
      const tagEnd = findTagEnd(masked, i)
      const tag = masked.slice(i, tagEnd + 1)
      const tagStartLine = lineOffset + lineOf(masked, i) - 1
      if (!isLineIgnored(sourceLines, tagStartLine)) {
        checkTagAttrs(tag, (attr, msg) => reporter.error('I02', file, tagStartLine, msg))
      }
      i = tagEnd + 1
      continue
    }
    const next = masked.indexOf('<', i)
    const text = masked.slice(i, next === -1 ? masked.length : next)
    if (HAN_RE.test(text)) {
      const lines = text.split('\n')
      let cursor = i
      for (const textLine of lines) {
        if (HAN_RE.test(textLine)) {
          const lineNumber = lineOffset + lineOf(masked, cursor) - 1
          if (!isLineIgnored(sourceLines, lineNumber)) {
            const snippet = textLine.trim().slice(0, 60)
            reporter.error('I01', file, lineNumber, `模板文本节点硬编码中文：「${snippet}」`)
          }
        }
        cursor += textLine.length + 1
      }
    }
    i = next === -1 ? masked.length : next
  }
}

/** 提取 SFC 的 template 与 script 区块（支持嵌套 `<template>`） */
function splitSfc(source) {
  const result = { template: '', templateLine: 1, script: '', scriptLine: 1 }

  const tplStartMatch = /<template(?:\s[^>]*)?>/.exec(source)
  if (tplStartMatch) {
    const start = tplStartMatch.index + tplStartMatch[0].length
    const re = /<template(?:\s[^>]*)?>|<\/template>/g
    re.lastIndex = start
    let depth = 1
    let end = source.length
    let m
    while ((m = re.exec(source)) !== null) {
      if (m[0].startsWith('</template')) {
        depth -= 1
        if (depth === 0) {
          end = m.index
          break
        }
      } else {
        depth += 1
      }
    }
    result.template = source.slice(start, end)
    result.templateLine = lineOf(source, start)
  }

  const scriptMatch = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/.exec(source)
  if (scriptMatch) {
    result.script = scriptMatch[1]
    result.scriptLine = lineOf(source, scriptMatch.index + scriptMatch[0].indexOf('>') + 1)
  }
  return result
}

/** 扫描脚本区块：去掉注释后检查残留中文 */
function checkScript(script, lineOffset, sourceLines, file, reporter) {
  const masked = maskJsComments(script)
  const lines = masked.split('\n')
  lines.forEach((lineText, idx) => {
    if (!HAN_RE.test(lineText)) return
    const lineNumber = lineOffset + idx
    if (isLineIgnored(sourceLines, lineNumber)) return
    if (lineText.includes('data-i18n')) return
    if (/console\.(?:log|warn|error|info|debug)\s*\(/.test(lineText)) return
    const snippet = lineText.trim().slice(0, 80)
    reporter.error('I03', file, lineNumber, `脚本硬编码中文：「${snippet}」`)
  })
}

/** 从 i18nStore.js 提取 translations 词典对象并做三语一致性检查 */
function checkTranslationsDict(reporter) {
  const file = join(SRC_DIR, 'shared/stores/i18nStore.js')
  if (!existsSync(file)) return
  const source = readFileSync(file, 'utf8')
  const marker = 'const translations ='
  const start = source.indexOf(marker)
  if (start === -1) return
  let i = source.indexOf('{', start)
  const objStart = i
  let depth = 0
  let quote = ''
  for (; i < source.length; i += 1) {
    const ch = source[i]
    if (quote) {
      if (ch === '\\') i += 1
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch
    } else if (ch === '{') {
      depth += 1
    } else if (ch === '}') {
      depth -= 1
      if (depth === 0) break
    }
  }
  const objText = source.slice(objStart, i + 1)
  let dict
  try {
    dict = new Function(`return (${objText})`)()
  } catch (e) {
    reporter.error('I04', file, 1, `无法解析 translations 词典：${e.message}`)
    return
  }
  const langs = ['zh', 'en', 'ja']
  const keySets = Object.fromEntries(
    langs.map((lang) => [lang, new Set(Object.keys(dict[lang] || {}))]),
  )
  const allKeys = new Set(langs.flatMap((lang) => [...keySets[lang]]))
  const anchorLine = lineOf(source, start)
  for (const key of allKeys) {
    for (const lang of langs) {
      if (!keySets[lang].has(key)) {
        reporter.error('I04', file, anchorLine, `词典 ${lang} 缺少键 ${key}`)
        continue
      }
      const placeholders = (value) =>
        [...String(value).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',')
      const expected = placeholders(dict.zh[key])
      if (placeholders(dict[lang][key]) !== expected) {
        reporter.error('I04', file, anchorLine, `词典 ${lang}.${key} 占位符与 zh 不一致（期望 {${expected}}）`)
      }
    }
  }
}

const files = collectFiles(SRC_DIR)
const reporter = createReporter()
let scanned = 0

checkTranslationsDict(reporter)

for (const file of files) {
  const rel = relative(ROOT, file).replace(/\\/g, '/')
  if (FILE_IGNORE.has(rel)) continue
  scanned += 1
  const source = readFileSync(file, 'utf8')
  const sourceLines = source.split('\n')
  if (file.endsWith('.vue')) {
    const sfc = splitSfc(source)
    if (sfc.template) checkTemplate(sfc.template, sfc.templateLine, sourceLines, file, reporter)
    if (sfc.script) checkScript(sfc.script, sfc.scriptLine, sourceLines, file, reporter)
  } else {
    checkScript(source, 1, sourceLines, file, reporter)
  }
}

const errors = reporter.items.filter((i) => i.level === 'error')
const warnings = reporter.items.filter((i) => i.level === 'warning')

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned, errors, warnings }, null, 2))
} else {
  console.log(`[check-i18n] 扫描文件：${scanned}，error：${errors.length}，warning：${warnings.length}`)
  const sorted = [...reporter.items].sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
  )
  for (const item of sorted) {
    console.log(`  ${item.level === 'error' ? 'ERROR' : 'WARN '} ${item.rule} ${item.file}:${item.line}  ${item.message}`)
  }
  if (!errors.length && !warnings.length) {
    console.log('[check-i18n] 未发现硬编码中文文案')
  }
}

if (errors.length || (STRICT && warnings.length)) {
  process.exitCode = 1
}
/**
 * 内容规则检查脚本
 * ------------------------------------------------------------------
 * 校验 `blogs/**\/*.md` 是否遵守站点内容约定，把 AI 写作与人工写作里
 * 最常见、且可以被机器判定的错误提前暴露在构建之前。
 *
 * 规则（规则号见每条输出）：
 *   C01 frontmatter：未闭合 / 缺失、日期格式非法、出现无效的 tags 字段
 *   C02 标题层级：出现五级及更深标题（目录只识别到 ###）
 *   C03 手写锚点：`[文字](#锚点)`（Hash 路由会跳回首页）
 *   C04 习题块：`[/task]` 式错误闭合、各标签数量不平衡、选项与答案字母不匹配
 *   C05 文内引用：`[[#标题]]` 找不到对应标题（渲染时按原文显示）
 *   C06 原始标签：正文出现 `<script` / `<style`
 *   C07 本地绝对路径：正文出现 `C:\` / `D:\` 形式的路径
 *   C08 图片资源：`![[图片]]` 与 `![](路径)` 指向的文件不存在
 *   C09 来源与核验元数据：`ai_assisted` 取值非法或 `verified` 日期格式非法
 *
 * 不检查（交给渲染或人工）：
 *   - 文风、术语、原题是否被改写
 *   - 例题编号、例题升级分割线的归属
 *
 * 用法：
 *   node scripts/check-content.mjs            # 打印 error 与 warning；有 error 时退出码 1
 *   node scripts/check-content.mjs --strict   # warning 也会导致退出码 1
 *   node scripts/check-content.mjs --json     # 输出 JSON
 *
 * 退出码：0 = 通过；1 = 存在 error（--strict 时含 warning）。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const BLOGS_DIR = join(ROOT, 'blogs')

const args = new Set(process.argv.slice(2))
const STRICT = args.has('--strict')
const JSON_OUT = args.has('--json')

const SKIP_DIRS = new Set(['模板', '.obsidian', '.git', 'node_modules'])

/** 递归收集文章 Markdown（跳过模板与隐藏目录） */
function collectArticles(dir, files = []) {
  if (!existsSync(dir)) return files
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
      collectArticles(full, files)
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      files.push(full)
    }
  }
  return files
}

/** 记录问题 */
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

/** 把 [start, end) 区间替换成空格，保留换行以维持行号 */
function maskRange(text, start, end) {
  const slice = text.slice(start, end).replace(/[^\n]/g, ' ')
  return text.slice(0, start) + slice + text.slice(end)
}

/** 把围栏代码块（``` / ~~~）内部替换为空格，保留换行 */
function maskCodeFences(text) {
  const lines = text.split('\n')
  let inFence = false
  let fenceChar = ''
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^ {0,3}(`{3,}|~{3,})/)
    if (match) {
      if (!inFence) {
        inFence = true
        fenceChar = match[1][0]
      } else if (match[1][0] === fenceChar) {
        inFence = false
      }
      lines[i] = ' '.repeat(lines[i].length)
      continue
    }
    if (inFence) lines[i] = ' '.repeat(lines[i].length)
  }
  return lines.join('\n')
}

/** 行内代码区间（同一行内 `...`） */
function inlineCodeRanges(line) {
  const ranges = []
  const re = /`+[^`]*`+/g
  let m
  while ((m = re.exec(line)) !== null) {
    ranges.push([m.index, m.index + m[0].length])
  }
  return ranges
}

function inRanges(ranges, index) {
  return ranges.some(([start, end]) => index >= start && index < end)
}

/** 行号：从 0 开始的索引换算为 1 起始行号 */
function lineAt(text, index) {
  return text.slice(0, index).split('\n').length
}

/** 去掉标题行内联 Markdown，得到近似运行时 textContent 的纯文本 */
function headingPlainText(raw) {
  return String(raw)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 与 useMarkdown.js 的 normalizeReferenceLabel 保持一致 */
function normalizeReferenceLabel(value) {
  return String(value ?? '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 与 useMarkdown.js 的 STAR_SUFFIX_RE 保持一致 */
const STAR_SUFFIX_RE = /(?:【\s*[!！]\s*】|\[\s*[!！]\s*\]|［\s*[!！]\s*］)\s*$/

/** 选项字母：复刻 useMarkdown.js 的 buildOptionsHtml */
function parseOptionKeys(inner) {
  const lines = String(inner || '').split(/\r?\n/)
  const explicitPattern = /^\s*([A-Ga-g])\s*[)）.：:-]?\s*(.*)$/
  const hasExplicitKeys = lines.some((line) => explicitPattern.test(line))
  const keys = []
  if (hasExplicitKeys) {
    for (const line of lines) {
      const matched = line.match(explicitPattern)
      if (matched) keys.push(matched[1].toUpperCase())
    }
  } else {
    for (const line of lines) {
      if (!line.trim()) continue
      keys.push(String.fromCharCode('A'.charCodeAt(0) + keys.length))
    }
  }
  return [...new Set(keys)]
}

/** 答案字母：复刻 useMarkdown.js 的 extractAnswerKeys + resolveAnswerMeta */
function resolveAnswerKeys(rawText) {
  const raw = String(rawText || '').trim()
  if (!raw) return []
  const compact = raw.replace(/[\s,，;；、/|·\-.)）:]*/g, '')
  if (compact && /^[A-G]+$/i.test(compact)) {
    return compact
      .toUpperCase()
      .split('')
      .filter((k, i, arr) => arr.indexOf(k) === i)
  }
  const singleLetter = raw.match(/^([A-Ga-g])\s*[).]?\s*$/)
  if (singleLetter) return [singleLetter[1].toUpperCase()]
  const kw = raw.match(/(?:答案|结论|Answer)[:：\s]*([A-Ga-g])/i)
  if (kw) return [kw[1].toUpperCase()]
  const firstLine = raw.split(/\r?\n/)[0] || ''
  const m2 = firstLine.match(/^\s*([A-Ga-g])[)）.：:-]?/)
  if (m2) return [m2[1].toUpperCase()]
  return []
}

const IMAGE_EXT_RE = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i

function decodeSafe(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** 校验资源路径是否存在；返回解析后的绝对路径 */
function resolveAsset(articleFile, rawSrc, obsidianBare) {
  let src = String(rawSrc || '').trim().replace(/\\/g, '/')
  if (!src) return null
  if (/^(https?:|data:|blob:|\/\/)/i.test(src)) return null
  src = decodeSafe(src.split('?')[0].split('#')[0])
  if (obsidianBare) {
    // 裸文件名 → blogs/图片/<文件名>（与 transformObsidianImageEmbeds 一致）
    if (!src.includes('/')) return join(BLOGS_DIR, '图片', src)
  }
  if (src.startsWith('/blogs/')) return join(ROOT, src.slice(1))
  if (src.startsWith('blogs/')) return join(ROOT, src)
  // 与 applyImageBase 一致：./assets/、../assets/、assets/ 都按站点根 public/assets 处理
  if (/^(?:\.\/|\.\.\/)*assets\//i.test(src)) {
    return join(ROOT, 'public', src.replace(/^(?:\.\/|\.\.\/)+/, ''))
  }
  if (src.startsWith('/')) return join(ROOT, 'public', src.slice(1))
  return resolve(dirname(articleFile), src)
}

/** 校验单个文件 */
function checkFile(file, reporter) {
  const original = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  const text = original.replace(/\r\n/g, '\n')

  // ---------- C01 frontmatter ----------
  let body = text
  if (text.startsWith('---\n')) {
    const closeIdx = text.indexOf('\n---', 3)
    const following = closeIdx >= 0 ? text[closeIdx + 4] : ''
    const closed = closeIdx >= 0 && (following === undefined || following === '\n' || following === '\r')
    if (!closed) {
      reporter.error('C01', file, 1, 'frontmatter 缺少闭合的 ---，整篇会被当成正文')
    } else {
      const front = text.slice(4, closeIdx)
      const endIdx = closeIdx + 4
      // 屏蔽 frontmatter，保留行号
      body = maskRange(text, 0, endIdx)

      const lines = front.split('\n')
      const dateLine = lines.find((l) => /^date\s*:/.test(l))
      const hasTags = lines.some((l) => /^tags\s*:/.test(l))
      if (dateLine) {
        const value = dateLine.replace(/^date\s*:/, '').trim().replace(/^['"]|['"]$/g, '')
        if (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/.test(value)) {
          reporter.warn('C01', file, lineAt(text, 4 + front.indexOf(dateLine)), `date 格式建议为 YYYY-MM-DD，当前为「${value}」`)
        }
      }
      if (hasTags) reporter.warn('C01', file, lineAt(text, 4 + front.indexOf('\ntags') + 1), 'tags 由目录生成，frontmatter 里的 tags 无效')

      // ---------- C09 来源与核验元数据 ----------
      const aiLine = lines.find((l) => /^(?:ai_assisted|aiAssisted)\s*:/.test(l))
      if (aiLine) {
        const value = aiLine
          .replace(/^(?:ai_assisted|aiAssisted)\s*:/, '')
          .replace(/\s+#.*$/, '')
          .trim()
          .replace(/^['"]|['"]$/g, '')
          .toLowerCase()
        if (!['none', 'draft', 'edited'].includes(value)) {
          reporter.warn('C09', file, lineAt(text, 4 + front.indexOf(aiLine)), `ai_assisted 仅支持 none / draft / edited，当前为「${value}」`)
        }
      }
      const verifiedLine = lines.find((l) => /^verified\s*:/.test(l))
      if (verifiedLine) {
        const value = verifiedLine
          .replace(/^verified\s*:/, '')
          .replace(/\s+#.*$/, '')
          .trim()
          .replace(/^['"]|['"]$/g, '')
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          reporter.warn('C09', file, lineAt(text, 4 + front.indexOf(verifiedLine)), `verified 格式建议为 YYYY-MM-DD，当前为「${value}」`)
        }
      }
    }
  } else {
    reporter.warn('C01', file, 1, '缺少 frontmatter')
  }

  // 屏蔽围栏代码块后的正文（保留行号）
  const noFence = maskCodeFences(body)

  // ---------- C02 标题层级 ----------
  // 只记录 h1~h3 供引用比对；站点目录树支持多个 h1，历史文章也大量使用，
  // 因此不校验 h1 数量，只拦截目录识别不到的 h5 及更深标题。
  {
    const lines = noFence.split('\n')
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      const m = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
      if (!m) continue
      const level = m[1].length
      const lineNo = i + 1
      if (level >= 5) {
        reporter.warn('C02', file, lineNo, `使用了 ${level} 级标题，目录只识别到 ###，更细层次请用加粗段落或列表`)
      }
    }
  }
  const headingLines = []
  for (const line of noFence.split('\n')) {
    const m = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/)
    if (!m) continue
    const rawText = headingPlainText(m[2])
    const cleanText = rawText.replace(STAR_SUFFIX_RE, '').trim()
    headingLines.push({ rawText, cleanText })
  }

  const headingSet = new Set()
  for (const { rawText, cleanText } of headingLines) {
    for (const candidate of [rawText, cleanText, cleanText.toLowerCase().replace(/\s+/g, '-')]) {
      const key = normalizeReferenceLabel(candidate)
      if (key) headingSet.add(key)
    }
  }

  // ---------- 逐行检查（跳过行内代码） ----------
  const lines = noFence.split('\n')
  const seenRefs = new Set()
  const seenAnchors = new Set()
  const seenImages = new Set()

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim()) continue
    const lineNo = i + 1
    const ranges = inlineCodeRanges(line)

    // C03 手写锚点
    {
      const re = /\[[^\]]*\]\(#[^)\s]+\)/g
      let m
      while ((m = re.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        const key = `${lineNo}:${m[0]}`
        if (seenAnchors.has(key)) continue
        seenAnchors.add(key)
        reporter.warn('C03', file, lineNo, `手写锚点链接 ${m[0]}，Hash 路由下会跳回首页；文内跳转请用 [[#标题]]`)
      }
    }

    // C05 文内引用
    {
      const re = /\[\[#([^[\]\n]+)\]\]/g
      let m
      while ((m = re.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        const raw = m[1].trim()
        if (!raw) continue
        const key = normalizeReferenceLabel(raw)
        if (headingSet.has(key)) continue
        if (seenRefs.has(key)) continue
        seenRefs.add(key)
        reporter.warn('C05', file, lineNo, `文内引用 [[#${raw}]] 找不到对应标题，将按原文显示`)
      }
    }

    // C06 原始标签
    {
      const re = /<\s*(script|style)\b/gi
      let m
      while ((m = re.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        reporter.warn('C06', file, lineNo, `正文出现原始 <${m[1].toLowerCase()}> 标签，v-html 渲染可能破坏页面结构`)
        break
      }
    }

    // C07 本地绝对路径（排除 https:// 等协议前缀）
    {
      const re = /(?<![A-Za-z0-9])[A-Za-z]:(?:\\|\/(?!\/))[^\s)`|]+/g
      let m
      while ((m = re.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        reporter.warn('C07', file, lineNo, `正文出现本地绝对路径「${m[0]}」，部署后必然 404`)
        break
      }
    }

    // C08 图片资源
    {
      // Obsidian 嵌入：![[...]]
      const obRe = /!\[\[([^\]\n]+)\]\]/g
      let m
      while ((m = obRe.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        const inner = m[1].trim()
        const target = (inner.split('|')[0] || '').trim().replace(/\\/g, '/')
        if (!target || !IMAGE_EXT_RE.test(target)) continue
        const isBare = target.indexOf('/') === -1
        const resolved = resolveAsset(file, target, isBare)
        if (!resolved || existsSync(resolved)) continue
        const key = `ob:${resolved}`
        if (seenImages.has(key)) continue
        seenImages.add(key)
        reporter.warn('C08', file, lineNo, `图片不存在：![[${target}]]（解析为 ${relative(ROOT, resolved)}）`)
      }

      // Markdown 图片：![alt](path)
      const mdRe = /!\[[^\]]*\]\(([^)\n]+)\)/g
      while ((m = mdRe.exec(line)) !== null) {
        if (inRanges(ranges, m.index)) continue
        let rawSrc = m[1].trim()
        rawSrc = rawSrc.replace(/\s+["'][^"']*["']$/, '').trim()
        if (rawSrc.startsWith('<') && rawSrc.endsWith('>')) rawSrc = rawSrc.slice(1, -1).trim()
        if (!rawSrc) continue
        if (/^(https?:|data:|blob:|\/\/)/i.test(rawSrc)) continue
        if (rawSrc.startsWith('#')) continue
        const resolved = resolveAsset(file, rawSrc, false)
        if (!resolved || existsSync(resolved)) continue
        const key = `md:${resolved}`
        if (seenImages.has(key)) continue
        seenImages.add(key)
        reporter.warn('C08', file, lineNo, `图片不存在：${rawSrc}（解析为 ${relative(ROOT, resolved)}）`)
      }
    }
  }

  // ---------- C04 习题块 ----------
  const taskOpen = (body.match(/\[task\]/g) || []).length
  const taskClose = (body.match(/\[\\task\]/g) || []).length
  checkBalance('task', taskOpen, taskClose)

  const tagPairs = ['question', 'options', 'answer', 'analysis']
  const counts = {}
  for (const tag of tagPairs) {
    const open = (body.match(new RegExp(`\\[${tag}\\]`, 'g')) || []).length
    const close = (body.match(new RegExp(`\\[\\\\${tag}\\]`, 'g')) || []).length
    counts[tag] = { open, close }
    checkBalance(tag, open, close)
  }

  function checkBalance(tag, open, close) {
    if (open === close) return
    reporter.error('C04', file, 1, `[${tag}] 与 [\\${tag}] 数量不一致（开 ${open} / 闭 ${close}），对应块不会被识别`)
  }

  // 错误闭合：[/task] 等
  {
    const re = /\[\/(task|question|options|answer|analysis)\]/g
    let m
    while ((m = re.exec(body)) !== null) {
      reporter.error('C04', file, lineAt(body, m.index), `结束标记写成了 ${m[0]}，应为 [\\${m[1]}]（反斜杠）`)
    }
  }

  // 每个 task 块内部：question / 选项与答案字母
  {
    const taskRe = /\[task\]([\s\S]*?)\[\\task\]/g
    let m
    while ((m = taskRe.exec(body)) !== null) {
      const inner = m[1]
      const blockLine = lineAt(body, m.index)

      if (!/\[question\][\s\S]*?\[\\question\]/.test(inner)) {
        reporter.warn('C04', file, blockLine, '例题块缺少 [question]…[\\question] 题干')
      }

      const optionKeys = []
      const optRe = /\[options\]([\s\S]*?)\[\\options\]/g
      let om
      while ((om = optRe.exec(inner)) !== null) {
        optionKeys.push(...parseOptionKeys(om[1]))
      }
      const uniqueOptionKeys = [...new Set(optionKeys)]

      const answerKeys = []
      const ansRe = /\[answer\]([\s\S]*?)\[\\answer\]/g
      let am
      while ((am = ansRe.exec(inner)) !== null) {
        answerKeys.push(...resolveAnswerKeys(am[1]))
      }
      const uniqueAnswerKeys = [...new Set(answerKeys)]

      if (uniqueOptionKeys.length && !/\[answer\]/.test(inner)) {
        reporter.warn('C04', file, blockLine, '例题有选项但没有 [answer] 块')
      }
      if (uniqueOptionKeys.length && /\[answer\]/.test(inner) && !uniqueAnswerKeys.length) {
        reporter.warn('C04', file, blockLine, '例题有选项，但 [answer] 中未解析出选项字母')
      }
      for (const key of uniqueAnswerKeys) {
        if (uniqueOptionKeys.length && !uniqueOptionKeys.includes(key)) {
          reporter.error(
            'C04',
            file,
            blockLine,
            `答案字母 ${key} 不在选项中（选项：${uniqueOptionKeys.join(',')}）`,
          )
        }
      }
    }
  }
}

const files = collectArticles(BLOGS_DIR)
const reporter = createReporter()
for (const file of files) checkFile(file, reporter)

const errors = reporter.items.filter((i) => i.level === 'error')
const warnings = reporter.items.filter((i) => i.level === 'warning')

if (JSON_OUT) {
  console.log(JSON.stringify({ scanned: files.length, errors, warnings }, null, 2))
} else {
  console.log(`[check-content] 扫描文章：${files.length}，error：${errors.length}，warning：${warnings.length}`)
  const order = { error: 0, warning: 1 }
  const sorted = [...reporter.items].sort(
    (a, b) => order[a.level] - order[b.level] || a.file.localeCompare(b.file) || a.line - b.line,
  )
  for (const item of sorted) {
    console.log(`  ${item.level === 'error' ? 'ERROR' : 'WARN '} ${item.rule} ${item.file}:${item.line}  ${item.message}`)
  }
  if (!errors.length && !warnings.length) {
    console.log('[check-content] 未发现内容规则问题')
  }
}

if (errors.length || (STRICT && warnings.length)) {
  process.exitCode = 1
}
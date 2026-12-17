/**
 * Markdown 渲染引擎
 * 依赖：useMermaid, useCodeBlock, useAnswer, useImageViewer
 * 负责：Front Matter剥离、Obsidian图片嵌入、自定义块（task/answer/options/question）、
 *       数学公式（KaTeX）、内部引用 [[#标题]]、资源URL重写、列表颜色、引用块样式
 *
 * 注：marked 和 highlight.js 在 renderMarkdown 中按需动态导入，
 *     避免 BlogContent 仅使用 annotateTaskLabels 时打包这两个大库。
 */
import { useMermaid } from './useMermaid'
import { useCodeBlock } from './useCodeBlock'
import { useAnswer } from './useAnswer'
import { useImageViewer } from './useImageViewer'

export function useMarkdown() {
    const { render: renderMermaid } = useMermaid()
    const { enhance: enhanceCodeBlocks } = useCodeBlock()
    const { bindAll: bindAnswers } = useAnswer()
    const { init: initImageViewer } = useImageViewer()

    // ==================== 工具函数 ====================
    function getSiteBasePath() {
        const pathname = window.location?.pathname || '/'
        const idx = pathname.lastIndexOf('/')
        return idx >= 0 ? pathname.slice(0, idx + 1) : '/'
    }

    // ==================== Front Matter 剥离 ====================
    function stripFrontMatter(markdown) {
        if (typeof markdown !== 'string' || !markdown) return ''
        const text = markdown.replace(/^\uFEFF/, '')
        const lines = text.split(/\r?\n/)
        if (lines.length === 0 || lines[0].trim() !== '---') return text
        for (let i = 1; i < lines.length; i++) {
            if (lines[i].trim() === '---') {
                return lines.slice(i + 1).join('\n').replace(/^\s*\n/, '')
            }
        }
        return text
    }

    // ==================== Obsidian 图片嵌入转换 ====================
    function transformObsidianImageEmbeds(markdown) {
        if (typeof markdown !== 'string' || !markdown) return markdown || ''
        return markdown.replace(/!\[\[([^\]\n]+)\]\]/g, (match, inner) => {
            const raw = String(inner || '').trim()
            if (!raw) return match
            const parts = raw.split('|')
            const targetRaw = (parts[0] || '').trim()
            if (!targetRaw) return match
            const target = targetRaw.replace(/\\/g, '/')
            if (!/\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(target)) return match
            let alt = (parts[1] || '').trim()
            if (!alt) alt = target.split('/').pop().replace(/\.[^.]+$/, '')
            let src = target
            const hasKnownPrefix = /^(?:https?:\/\/|\/|\.{1,2}\/|assets\/|blogs\/)/i.test(src)
            const isBareFilename = src.indexOf('/') === -1
            if (!hasKnownPrefix && isBareFilename) src = `/blogs/图片/${src}` // i18n-ignore: 图片资源路径约定
            return `![${alt}](${src})`
        })
    }

    // ==================== 有序列表规范化 ====================
    function normalizeOrderedListIndentation(md) {
        if (!md || typeof md !== 'string') return md || ''
        const blocks = []
        let idx = 0
        const escaped = md.replace(/```[\s\S]*?```/g, m => {
            const key = '@@CODELIST_' + idx++ + '@@'
            blocks.push(m)
            return key
        })
        const result = escaped.replace(/^[ \t]{1,3}(\d+[.)])/gm, '$1')
        return result.replace(/@@CODELIST_(\d+)@@/g, (_, n) => blocks[parseInt(n, 10)] || '')
    }

    // ==================== 资源 URL 重写 ====================
    function rewriteMarkdownAssetUrls(rootEl, sourcePath) {
        if (!rootEl) return
        const sourceDir = sourcePath && sourcePath.includes('/')
            ? sourcePath.slice(0, sourcePath.lastIndexOf('/') + 1)
            : ''
        const siteBasePath = getSiteBasePath()
        const origin = window.location?.origin || ''
        const mdBase = origin + siteBasePath + sourceDir.replace(/^\/+/, '')
        const siteBaseNoSlash = siteBasePath.endsWith('/') ? siteBasePath.slice(0, -1) : siteBasePath

        function toAbsoluteBySiteRoot(pathLike) {
            const prefixed = (siteBaseNoSlash || '') + '/' + String(pathLike).replace(/^\/+/, '')
            return new URL(prefixed, origin).href
        }

        rootEl.querySelectorAll('img').forEach(img => {
            const rawSrc = img.getAttribute('src')
            if (!rawSrc) return
            const src = String(rawSrc).trim().replace(/\\/g, '/')
            if (!src) return
            if (/^(https?:|data:|blob:|\/\/)/i.test(src)) return
            if (src.startsWith('#')) return
            try {
                if (src.startsWith('/')) {
                    const prefixed = (siteBaseNoSlash || '') + src
                    img.setAttribute('src', new URL(prefixed, origin).href)
                    return
                }
                if (/^(?:\.\/|\.\.\/)*assets\//i.test(src) || /^assets\//i.test(src)) {
                    const normalized = src.replace(/^(?:\.\/|\.\.\/)+/, '')
                    img.setAttribute('src', toAbsoluteBySiteRoot(normalized))
                    return
                }
                img.setAttribute('src', new URL(src, mdBase).href)
            } catch { /* 资源路径非法时保留原始 src */ }
        })
    }

    // ==================== 列表标记颜色 ====================
    const MACARON_MARKER_PALETTE = ['#f59ab5', '#74c4f7', '#86dfbe', '#f7bf8a', '#b29af2', '#eea9ef', '#8fd8fb', '#f6bddc']

    /** FNV-1a 32 位哈希：同一文章与序号得到同一颜色 */
    function hashMarkerSeed(value) {
        let hash = 2166136261
        for (let i = 0; i < value.length; i++) {
            hash ^= value.charCodeAt(i)
            hash = Math.imul(hash, 16777619)
        }
        return hash >>> 0
    }

    /**
     * 按文章种子与节点序号确定性地分配马卡龙列表标记色，
     * 重开文章或重渲染时颜色保持稳定。
     * @param {HTMLElement} rootEl - 已渲染的内容容器
     * @param {string} seed - 文章路径等稳定标识
     */
    function applyListMarkerColors(rootEl, seed = '') {
        if (!rootEl) return
        const items = rootEl.querySelectorAll('ul li, ol li')
        items.forEach((li, index) => {
            const hash = hashMarkerSeed(`${seed}#${index}`)
            li.style.setProperty('--macaron-marker-color', MACARON_MARKER_PALETTE[hash % MACARON_MARKER_PALETTE.length])
        })
    }

    // ==================== 标题 ID 与内部引用 ====================
    /**
     * 内部引用的原始文本，按本次渲染的占位符序号缓存。
     * 每次 renderMarkdown 前清空，避免上一篇的引用串到下一篇。
     */
    const internalRefPlaceholders = []

    /** 把标题 / 引用文本归一化后再比对，反引号、强调符号不参与匹配 */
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

    /**
     * 将 `[[#标题]]` 替换为占位符，交给 marked 之后再还原成链接。
     * 代码块与行内代码里的同形文本保持字面量，不参与解析。
     */
    function stashInternalRefs(markdown) {
        internalRefPlaceholders.length = 0
        if (typeof markdown !== 'string' || !markdown.includes('[[#')) return markdown || ''

        const protectedFragments = []
        const stash = (match) => {
            const key = `@@REFCODE_${protectedFragments.length}@@`
            protectedFragments.push(match)
            return key
        }

        let text = markdown
            .replace(/```[\s\S]*?```/g, stash)
            .replace(/~~~[\s\S]*?~~~/g, stash)
            .replace(/`[^`\n]*`/g, stash)

        text = text.replace(/\[\[#([^[\]\n]+)\]\]/g, (match, inner) => {
            const raw = String(inner || '').trim()
            if (!raw) return match
            // 标题里常带 `code`，占位符需要先还原再参与文本匹配
            const restored = raw
                .replace(/@@REFCODE_(\d+)@@/g, (_, num) => protectedFragments[parseInt(num, 10)] || '')
                .trim()
            const idx = internalRefPlaceholders.length
            internalRefPlaceholders.push({ raw: restored })
            return `@@INTERNALREF_${idx}@@`
        })

        return text.replace(/@@REFCODE_(\d+)@@/g, (_, num) => protectedFragments[parseInt(num, 10)] || '')
    }

    /**
     * Hash 路由下不能直接写 `#heading`：那会把 `#/blog/:id` 整个冲掉。
     * 这里生成带 `?section=` 的站内深链，普通点击再由 useBlogToc 拦截为平滑滚动。
     */
    function buildSectionHref(targetId) {
        const hashPath = String(window.location?.hash || '').replace(/^#/, '').split('?')[0]
        if (hashPath.startsWith('/blog/')) {
            return `#${hashPath}?section=${encodeURIComponent(targetId)}`
        }
        return `#${encodeURIComponent(targetId)}`
    }

    function assignHeadingIdsAndLinkifyRefs(rootEl) {
        if (!rootEl) return
        const STAR_SUFFIX_RE = /(?:【\s*[!！]\s*】|\[\s*[!！]\s*\]|［\s*[!！]\s*］)\s*$/
        const map = new Map()
        const usedIds = new Set()
        const registerRef = (label, id) => {
            const key = normalizeReferenceLabel(label)
            if (key && !map.has(key)) map.set(key, id)
        }
        rootEl.querySelectorAll('h1, h2, h3').forEach(h => {
            const rawText = (h.textContent || '').trim()
            if (!rawText) return
            const cleanText = rawText.replace(STAR_SUFFIX_RE, '').trim()
            h.dataset.headingPlainText = cleanText
            if (STAR_SUFFIX_RE.test(rawText)) {
                if (!h.dataset.starDecorated) {
                    h.textContent = cleanText
                    const star = document.createElement('span')
                    star.className = 'heading-star-marker'
                    star.setAttribute('aria-hidden', 'true')
                    star.textContent = '★'
                    h.appendChild(star)
                    h.dataset.starDecorated = '1'
                    h.dataset.starMarked = '1'
                }
            }
            const base = h.id?.trim() || cleanText.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || 'heading'
            let id = base
            let c = 0
            // 渲染阶段 container 尚未挂载到 document，不能依赖 document.getElementById 去重；
            // 只用本次渲染的局部 Set，既保证同一篇文章内 id 唯一，也避免旧文章 DOM 影响新文章 id。
            while (usedIds.has(id)) {
                c += 1
                id = base + '-' + c
            }
            usedIds.add(id)
            h.id = id
            registerRef(rawText, id)
            registerRef(cleanText, id)
            registerRef(cleanText.toLowerCase().replace(/\s+/g, '-'), id)
        })
        // 替换 [[#标题]] 引用
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false)
        const textNodes = []
        while (walker.nextNode()) textNodes.push(walker.currentNode)
        textNodes.forEach(node => {
            const parentTag = node.parentElement?.tagName?.toLowerCase() || ''
            if (['a', 'code', 'pre', 'textarea'].includes(parentTag)) return
            const txt = node.nodeValue || ''
            if (!txt.includes('[#') && !txt.includes('@@INTERNALREF_')) return
            const parts = []
            let last = 0
            const re = /@@INTERNALREF_(\d+)@@/g
            let m
            while ((m = re.exec(txt)) !== null) {
                const before = txt.slice(last, m.index)
                if (before) parts.push(document.createTextNode(before))
                const rawRef = (internalRefPlaceholders[parseInt(m[1], 10)]?.raw || '').trim()
                const refText = normalizeReferenceLabel(rawRef)
                const targetId = map.get(refText) || map.get(refText.toLowerCase().replace(/\s+/g, '-'))
                if (targetId) {
                    const a = document.createElement('a')
                    a.setAttribute('href', buildSectionHref(targetId))
                    a.setAttribute('data-section-target', targetId)
                    a.className = 'internal-ref'
                    a.textContent = refText
                    parts.push(a)
                } else {
                    parts.push(document.createTextNode(`[[#${rawRef}]]`))
                }
                last = m.index + m[0].length
            }
            const tail = txt.slice(last)
            if (tail) parts.push(document.createTextNode(tail))
            if (parts.length) {
                const frag = document.createDocumentFragment()
                parts.forEach(p => frag.appendChild(p))
                node.parentNode.replaceChild(frag, node)
            }
        })
    }

    // ==================== 数学公式缓存 ====================
    /**
     * 解析阶段把 $$...$$ / $...$ 替换为占位符 @@MATHD_n@@ / @@MATHI_n@@，
     * 渲染完成后再用 KaTeX 还原（见 renderMathPlaceholders）。
     * 每次 renderMarkdown 前必须清空。
     */
    const displayMathBlocks = []
    const inlineMathBlocks = []

    // ==================== 自定义块解析（完整） ====================
    function processCustomBlocks(markdownText, marked) {
        if (!markdownText) return markdownText

        // 辅助：提取数学公式（用于选项内部）
        function extractMathFrom(text) {
            if (!text) return ''
            const codeBlocks = []
            const stashCode = (match) => {
                const idx = codeBlocks.length
                codeBlocks.push(match)
                return `@@CODE_${idx}@@`
            }
            let protectedText = text
                .replace(/```[\s\S]*?```/g, stashCode)
                .replace(/~~~[\s\S]*?~~~/g, stashCode)
                .replace(/`[^`\n]*`/g, stashCode)

            // 显示数学 $$...$$
            let tmp = protectedText.replace(/\$\$[\s\S]*?\$\$/g, (match) => {
                const inner = match.slice(2, -2)
                const idx = displayMathBlocks.length
                displayMathBlocks.push(inner)
                return `@@MATHD_${idx}@@`
            })

            // 内联数学 $...$（转义 \$ 跳过）
            let out = ''
            for (let i = 0; i < tmp.length; i++) {
                const ch = tmp[i]
                if (ch === '$' && tmp[i + 1] !== '$' && tmp[i - 1] !== '\\') {
                    let j = i + 1, closed = false
                    while (j < tmp.length) {
                        if (tmp[j] === '$' && tmp[j - 1] !== '\\') { closed = true; break }
                        j++
                    }
                    if (closed) {
                        const inner = tmp.slice(i + 1, j)
                        const idx = inlineMathBlocks.length
                        inlineMathBlocks.push(inner)
                        out += `@@MATHI_${idx}@@`
                        // 停到收尾的 $ 上，让 for 的 i++ 走到 j+1；
                        // 写成 i = j + 1 会连同公式后紧跟的一个字符（多半是标点）一起跳过。
                        i = j
                        continue
                    }
                }
                out += ch
            }
            // 恢复代码块
            return out.replace(/@@CODE_(\d+)@@/g, (_, num) => codeBlocks[parseInt(num, 10)] || '')
        }

        // ---- 题目来源：抽出 [question] 开头紧跟的括号内容 ----
        function escapeHtmlText(text) {
            return String(text).replace(/[&<>"']/g, ch => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[ch]))
        }

        function splitQuestionSource(rawText) {
            const text = String(rawText || '')
            // 全角 / 半角括号均可，允许括号与题干之间有空白
            const matched = text.match(/^\s*[（(]\s*([^（）()]*?)\s*[）)]\s*/)
            if (!matched) return { source: '', question: text }
            const source = matched[1].trim()
            // 空括号（如填空题的「（ ）」）不算来源，原样留在题干里
            if (!source) return { source: '', question: text }
            return { source, question: text.slice(matched[0].length) }
        }

        function buildQuestionSourceHtml(source) {
            if (!source) return ''
            return '<span class="md-question-source">'
                + '<span class="md-question-source-label" data-i18n="source_label">来源</span>'
                + `<span class="md-question-source-text">${escapeHtmlText(source)}</span>`
                + '</span>'
        }

        // ---- 构建选项 HTML ----
        function buildOptionsHtml(optionsText) {
            if (!optionsText) return '<div class="md-options"></div>'
            const rawLines = optionsText.split(/\r?\n/)
            const explicitKeyPattern = /^\s*([A-Ga-g])\s*[)）.：:-]?\s*(.*)$/
            const hasExplicitKeys = rawLines.some(line => explicitKeyPattern.test(line))
            const optionItems = []

            if (hasExplicitKeys) {
                let current = null
                rawLines.forEach(line => {
                    const matched = line.match(explicitKeyPattern)
                    if (matched) {
                        if (current) optionItems.push(current)
                        current = { key: matched[1].toUpperCase(), content: matched[2] || '' }
                        return
                    }
                    if (current) current.content += `\n${line}`
                })
                if (current) optionItems.push(current)
            } else {
                let autoIndex = 0
                rawLines.forEach(line => {
                    if (!line.trim()) return
                    optionItems.push({
                        key: String.fromCharCode('A'.charCodeAt(0) + autoIndex),
                        content: line.trim()
                    })
                    autoIndex++
                })
            }

            const parts = ['<div class="md-options">']
            optionItems.forEach(item => {
                const optionProtected = extractMathFrom((item.content || '').trim())
                const optionHtmlRaw = marked.parse(optionProtected) || optionProtected
                parts.push(`
          <div class="md-option" role="button" tabindex="0" data-key="${item.key}">
            <strong class="md-option-key">${item.key}</strong>
            <div class="md-option-text">${optionHtmlRaw}</div>
          </div>
        `)
            })
            parts.push('</div>')
            return parts.join('\n')
        }

        // ---- 处理 question / options / task / answer/analysis ----
        const questionsHtml = []
        const optionsHtml = []

        function processInnerForQuestionsAndOptions(innerText) {
            if (!innerText) return ''
            let step = innerText.replace(/\[question\]([\s\S]*?)\[\\question\]/g, (_, qinner) => {
                const { source, question } = splitQuestionSource(qinner)
                const innerProtected = extractMathFrom(question)
                const innerHtml = marked.parse(innerProtected) || innerProtected
                const idx = questionsHtml.length
                questionsHtml.push(buildQuestionSourceHtml(source) + innerHtml)
                return `@@QUESTION_${idx}@@`
            })

            step = step.replace(/\[options\]([\s\S]*?)\[\\options\]/g, (_, optInner) => {
                const idx = optionsHtml.length
                optionsHtml.push(buildOptionsHtml(optInner))
                return `@@OPTION_${idx}@@`
            })

            return step
        }

        let transformed = processInnerForQuestionsAndOptions(markdownText)

        // 处理 task
        // 题头在 HTML 阶段就落地，编号 / 题型由 annotateTaskLabels 与 useAnswer 回填，
        // 这样视觉上不再依赖 ::before 的绝对定位拼接。
        transformed = transformed.replace(/\[task\]([\s\S]*?)\[\\task\]/g, (_, inner) => {
            return '\n<div class="md-task">'
                + '<div class="md-task-head">'
                + '<span class="md-task-tag" data-i18n="task_label">例题</span>'
                + '<span class="md-task-index"></span>'
                + '<span class="md-task-type"></span>'
                + '</div>'
                + inner + '</div>\n'
        })

        // 处理 answer/analysis
        const answerRegex = /\[(answer|analysis)\]([\s\S]*?)\[\\\1\]/g
        const segments = []
        let lastIdx = 0
        let m
        while ((m = answerRegex.exec(transformed)) !== null) {
            const before = transformed.slice(lastIdx, m.index)
            if (before) segments.push({ type: 'text', content: extractMathFrom(before) })
            const tag = m[1]
            const innerRaw = m[2] || ''
            const innerProtected = extractMathFrom(innerRaw)
            const innerHtml = marked.parse(innerProtected) || innerProtected
            segments.push({ type: 'anspart', sub: tag, raw: innerRaw, content: innerHtml })
            lastIdx = m.index + m[0].length
        }
        if (lastIdx < transformed.length) {
            const tail = transformed.slice(lastIdx)
            if (tail) segments.push({ type: 'text', content: extractMathFrom(tail) })
        }

        // 合并 answer + analysis
        let combinedProtected = ''
        const answersHtml = []

        function extractAnswerKeys(rawText) {
            const raw = String(rawText || '').trim()
            if (!raw) return []
            const compact = raw.replace(/[\s,，;；、/|·\-.)）:]*/g, '')
            if (compact && /^[A-G]+$/i.test(compact)) {
                return compact.toUpperCase().split('').filter((k, i, arr) => arr.indexOf(k) === i)
            }
            return []
        }

        function resolveAnswerMeta(rawText) {
            const raw = String(rawText || '')
            const keys = extractAnswerKeys(raw)
            if (keys.length) return { keys, mode: keys.length > 1 ? 'multi' : 'single' }
            let letter = ''
            const singleLetter = raw.trim().match(/^([A-Ga-g])\s*[).]?\s*$/)
            if (singleLetter) {
                letter = singleLetter[1].toUpperCase()
            } else {
                const kw = raw.match(/(?:答案|结论|Answer)[:：\s]*([A-Ga-g])/i) // i18n-ignore: 答案标记解析规则
                if (kw) letter = kw[1].toUpperCase()
                else {
                    const firstLine = raw.split(/\r?\n/)[0] || ''
                    const m2 = firstLine.match(/^\s*([A-Ga-g])[)）.：:-]?/)
                    if (m2) letter = m2[1].toUpperCase()
                }
            }
            return { keys: letter ? [letter] : [], mode: 'single' }
        }

        /**
         * 答案是否「只有一个/组选项字母」。
         * 只有这种情况才把答案压成题头里的字母；带正文的答案要走独立的正文块，
         * 否则段子、表格、代码块会被塞进行内 span 里。
         */
        function isAnswerKeyOnly(rawText, keys) {
            if (!keys || !keys.length) return false
            const compact = String(rawText || '').trim().replace(/[\s,，、;；/|·\-.)）:：。]*/g, '').toUpperCase()
            if (!compact || !/^[A-G]+$/.test(compact)) return false
            const unique = Array.from(new Set(compact.split('')))
            return unique.length === keys.length && unique.every(k => keys.includes(k))
        }

        for (let i = 0; i < segments.length; i++) {
            const seg = segments[i]
            if (seg.type === 'text') {
                combinedProtected += seg.content
                continue
            }
            if (seg.type === 'anspart' && seg.sub === 'answer') {
                let analysisHtml = ''
                let j = i + 1
                for (; j < segments.length; j++) {
                    const s2 = segments[j]
                    if (s2.type === 'anspart' && s2.sub === 'analysis') {
                        analysisHtml = s2.content || ''
                        break
                    }
                    if (s2.type === 'text' && (s2.content || '').trim() === '') continue
                    break
                }
                if (j < segments.length && segments[j].type === 'anspart' && segments[j].sub === 'analysis') {
                    i = j
                }
                answersHtml.push({
                    answerHtml: seg.content || '',
                    analysisHtml,
                    answerRaw: seg.raw || ''
                })
                combinedProtected += `@@ANSWERN_${answersHtml.length - 1}@@`
                continue
            }
            if (seg.type === 'anspart' && seg.sub === 'analysis') {
                combinedProtected += seg.content || ''
            }
        }

        // 使用 marked 解析剩余文本
        let html = marked.parse(combinedProtected) || combinedProtected

        // 还原答案占位符
        html = html.replace(/@@ANSWERN_(\d+)@@/g, (_, num) => {
            const i = parseInt(num, 10)
            const obj = answersHtml[i] || { answerHtml: '', analysisHtml: '', answerRaw: '' }
            const contentId = `answer-content-${i}`
            const submitId = `answer-submit-${i}`
            const answerMeta = resolveAnswerMeta(obj.answerRaw || '')
            const answerKeys = answerMeta.keys || []
            const isMultiChoice = answerMeta.mode === 'multi'
            const answerKeysAttr = answerKeys.join(',')
            const isKeyOnly = isAnswerKeyOnly(obj.answerRaw || '', answerKeys)

            const actionHtml = isMultiChoice ? `
        <div class="answer-actions">
          <div class="answer-actions-row">
            <button id="${submitId}" class="answer-submit" type="button" aria-expanded="false" aria-controls="${contentId}">
              <span class="answer-submit-label" data-i18n="submit_answer">提交答案</span>
              <span class="answer-submit-icon" aria-hidden="true">√</span>
            </button>
          </div>
          <button class="answer-toggle" type="button" aria-expanded="false" aria-controls="${contentId}">
            <span class="answer-toggle-label answer-toggle-label--closed" data-i18n="view_answer">查看答案</span>
            <svg class="answer-toggle-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="answer-toggle-label answer-toggle-label--open" data-i18n="hide_answer">收起答案</span>
          </button>
        </div>
      ` : `
        <div class="answer-actions">
          <button class="answer-toggle" type="button" aria-expanded="false" aria-controls="${contentId}">
            <span class="answer-toggle-label answer-toggle-label--closed" data-i18n="view_answer">查看答案</span>
            <svg class="answer-toggle-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="answer-toggle-label answer-toggle-label--open" data-i18n="hide_answer">收起答案</span>
          </button>
        </div>
      `

            // 题头只放「答案」标签；纯字母答案才把字母并列进来。
            // 有正文时正文独立成块，段落 / 表格 / 代码块才有正常的块级排布。
            const headerHtml = isKeyOnly
                ? `<div class="answer-header"><strong data-i18n="answer_label">答案</strong><span class="answer-letter">${answerKeys.join(', ')}</span></div>`
                : '<div class="answer-header"><strong data-i18n="answer_label">答案</strong></div>'
            const bodyHtml = isKeyOnly || !obj.answerHtml
                ? ''
                : `<div class="answer-body">${obj.answerHtml}</div>`
            const analysisSectionHtml = obj.analysisHtml
                ? '<div class="answer-analysis">'
                    + '<div class="answer-analysis-head"><span class="answer-analysis-label" data-i18n="analysis_label">解析</span></div>'
                    + `<div class="answer-analysis-body">${obj.analysisHtml}</div>`
                    + '</div>'
                : ''

            return `
        <div class="answer-block${isMultiChoice ? ' is-multiple' : ''}" data-answer="${answerKeys[0] || ''}" data-answer-keys="${answerKeysAttr}" data-answer-mode="${answerMeta.mode}">
          ${actionHtml}
          <div id="${contentId}" class="answer-content" hidden>
            <div class="answer-inner">
              ${headerHtml}
              ${bodyHtml}
              ${analysisSectionHtml}
            </div>
          </div>
        </div>
      `
        })

        // 还原 question 和 options
        html = html.replace(/@@QUESTION_(\d+)@@/g, (_, num) => {
            const i = parseInt(num, 10)
            return `\n<div class="md-question">${questionsHtml[i] || ''}</div>\n`
        })
        html = html.replace(/@@OPTION_(\d+)@@/g, (_, num) => {
            const i = parseInt(num, 10)
            return optionsHtml[i] || ''
        })

        return wrapTables(html)
    }

    // ==================== 表格滚动容器 ====================
    // table 自身不适合同时承担圆角、阴影和横向滚动；
    // 统一包一层 .md-table-wrap，滚动发生在容器上，表格本体只负责排版。
    function wrapTables(html) {
        if (typeof html !== 'string' || !html) return html || ''
        return html.replace(
            /<table([^>]*)>([\s\S]*?)<\/table>/gi,
            (_, attrs, body) => `<div class="md-table-wrap"><table${attrs}>${wrapTableCells(body)}</table></div>`
        )
    }

    // 单元格内容包一层，才能让 max-width 在自动表格布局里稳定生效；
    // 直接给 td / th 设 max-width 会被表格布局忽略。
    // (?=[\s>]) 确保只匹配 th / td 标签，不会把 <thead> 误当成 <th>。
    function wrapTableCells(body) {
        return body.replace(
            /<(th|td)(?=[\s>])([^>]*)>([\s\S]*?)<\/\1>/gi,
            (match, tag, attrs, inner) => `<${tag}${attrs}><div class="md-table-cell">${inner}</div></${tag}>`
        )
    }

    // ==================== 任务标签标注 ====================
    // 给「后面（可隔连续分割线）紧接题组」的线加升级样式；
    // 提前调用可以让紧凑间距在 Mermaid 等异步增强之前生效，避免布局闪动。
    function markTaskUpgradeHrs(rootEl) {
        if (!rootEl) return
        const children = Array.from(rootEl.children)
        children.forEach((el, index) => {
            if (el?.tagName?.toLowerCase() !== 'hr') return
            let nextIndex = index + 1
            while (nextIndex < children.length && children[nextIndex]?.tagName?.toLowerCase() === 'hr') {
                nextIndex += 1
            }
            if (children[nextIndex]?.classList?.contains('md-task')) {
                el.classList.add('md-task-upgrade-hr')
            }
        })
    }

    function annotateTaskLabels(rootEl) {
        if (!rootEl) return
        markTaskUpgradeHrs(rootEl)
        const children = Array.from(rootEl.children)
        if (!children.length) return
        let h1Index = 0, h2Index = 0, h3Index = 0
        const taskInfos = []
        let depth = 0

        children.forEach(el => {
            if (!el?.tagName) return
            const tag = el.tagName.toLowerCase()
            if (tag === 'hr') {
                // 同组题沿用级别，下一条分割线在当前级别上再升一级。
                depth = Math.min(depth + 1, 2)
                return
            }
            if (tag === 'h1') {
                h1Index += 1; h2Index = 0; h3Index = 0; depth = 0
                return
            }
            if (tag === 'h2') {
                if (h1Index === 0) return
                h2Index += 1; h3Index = 0; depth = 0
                return
            }
            if (tag === 'h3') {
                if (h1Index === 0) return
                h3Index += 1; depth = 0
                return
            }
            if (el.classList?.contains('md-task')) {
                taskInfos.push({ element: el, fullKey: [h1Index, h2Index, h3Index].join('-'), depth })
                return
            }
            depth = 0
        })

        const displayKeyGroups = new Map()
        taskInfos.forEach(info => {
            const parts = info.fullKey.split('-').map(Number)
            if (info.depth > 0) {
                let stripped = 0
                for (let i = parts.length - 1; i >= 0 && stripped < info.depth; i--) {
                    if (parts[i] > 0 && i > 0) { parts[i] = 0; stripped++ }
                }
            }
            const key = parts.filter(num => num > 0).join('-')
            if (!displayKeyGroups.has(key)) displayKeyGroups.set(key, [])
            displayKeyGroups.get(key).push(info)
        })

        displayKeyGroups.forEach((group, key) => {
            group.forEach((info, index) => {
                const suffix = group.length > 1 ? `（${index + 1}）` : ''
                info.element.dataset.taskLabel = key
                info.element.dataset.taskSuffix = suffix ? ` ${suffix}` : ''
                info.element.dataset.taskIndex = String(index + 1)
                info.element.dataset.taskTotal = String(group.length)
                // 题头里的编号（形如 #2-1-1）；同号多题追加（1）（2）区分
                const indexEl = info.element.querySelector('.md-task-index')
                if (indexEl) indexEl.textContent = `${key}${suffix}`
            })
        })
    }

    // ==================== 数学公式还原（KaTeX） ====================
    /**
     * 把文本节点中的 @@MATHD_n@@ / @@MATHI_n@@ 占位符替换为 KaTeX 渲染结果
     * @param {HTMLElement} rootEl - 待处理的容器
     * @param {object} katex - KaTeX 实例
     */
    function renderMathPlaceholders(rootEl, katex) {
        if (!rootEl || !katex) return
        const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false)
        const textNodes = []
        while (walker.nextNode()) textNodes.push(walker.currentNode)

        textNodes.forEach(node => {
            const text = node.nodeValue || ''
            if (!text.includes('@@MATH')) return
            const parentTag = node.parentElement?.tagName?.toLowerCase() || ''
            if (['code', 'pre', 'textarea'].includes(parentTag)) return

            const re = /@@MATH([DI])_(\d+)@@/g
            if (!re.test(text)) return
            re.lastIndex = 0

            const parts = []
            let last = 0
            let m
            while ((m = re.exec(text)) !== null) {
                if (m.index > last) parts.push(document.createTextNode(text.slice(last, m.index)))
                const isDisplay = m[1] === 'D'
                const tex = (isDisplay ? displayMathBlocks : inlineMathBlocks)[parseInt(m[2], 10)]
                const span = document.createElement('span')
                span.className = isDisplay ? 'math-display' : 'math-inline'
                if (typeof tex === 'string') {
                    try {
                        span.innerHTML = katex.renderToString(tex.trim(), {
                            displayMode: isDisplay,
                            throwOnError: false,
                            strict: false
                        })
                    } catch {
                        span.textContent = isDisplay ? `$$${tex}$$` : `$${tex}$`
                    }
                }
                parts.push(span)
                last = m.index + m[0].length
            }
            if (last < text.length) parts.push(document.createTextNode(text.slice(last)))
            if (!parts.length) return

            const frag = document.createDocumentFragment()
            parts.forEach(p => frag.appendChild(p))
            node.parentNode.replaceChild(frag, node)
        })
    }

    // ==================== 过宽行内公式标记 ====================
    /**
     * 给宽度超出容器的行内公式打上 is-overflowing（只有这类公式才变成可横向滚动的
     * inline-block，其余保持行内对齐，避免基线偏移）
     * @param {HTMLElement} rootEl - 已渲染到页面上的文章容器
     */
    function markWideMath(rootEl) {
        if (!rootEl) return
        rootEl.querySelectorAll('.math-inline').forEach(el => {
            const parent = el.parentElement
            if (!parent) return
            el.classList.remove('is-overflowing')
            const cs = getComputedStyle(parent)
            const limit = parent.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0)
            if (limit > 0 && el.getBoundingClientRect().width > limit + 1) {
                el.classList.add('is-overflowing')
            }
        })
    }

    // 逐段检查可见内容，兼容多个粗体片段、换行和包在链接里的粗体。
    function isFullyBoldParagraph(p) {
        if (!p.textContent.trim()) return false
        function covered(node) {
            if (node.nodeType === Node.TEXT_NODE) return !node.textContent.trim()
            if (node.nodeType !== Node.ELEMENT_NODE) return true
            if (node.matches('strong, b, br')) return true
            return node.hasChildNodes() && Array.from(node.childNodes).every(covered)
        }
        return covered(p)
    }

    // ==================== 主渲染函数 ====================
    async function renderMarkdown(rawMarkdown, sourcePath = '') {
        if (!rawMarkdown) return ''

        // 按需动态导入 marked 和 highlight.js（大库，仅执行渲染时加载）
        const { marked } = await import('marked')
        const hljs = (await import('@/shared/utils/highlight')).default

        // 清空上一次渲染遗留的数学公式缓存
        displayMathBlocks.length = 0
        inlineMathBlocks.length = 0

        // 1. 预处理
        let md = stripFrontMatter(rawMarkdown)
        md = transformObsidianImageEmbeds(md)
        md = normalizeOrderedListIndentation(md)
        md = stashInternalRefs(md)

        // 2. 处理自定义块（返回 HTML 片段，其中数学公式已被替换为占位符）
        let html = processCustomBlocks(md, marked)

        // 3. 创建临时容器进行后处理
        const container = document.createElement('div')
        container.innerHTML = html

        // 3.1 还原数学公式（KaTeX 体积较大，仅在存在公式时按需加载）
        if (displayMathBlocks.length || inlineMathBlocks.length) {
            try {
                const katex = (await import('katex')).default
                renderMathPlaceholders(container, katex)
            } catch (e) {
                console.warn('[Markdown] 数学公式渲染失败:', e)
            }
        }

        // 5. 资源重写
        rewriteMarkdownAssetUrls(container, sourcePath)

        // 6. 标题 ID 与内部引用（需处理 [[#标题]]，在 processCustomBlocks 中未处理）
        //    但内部引用需要在渲染后处理，我们在此调用
        assignHeadingIdsAndLinkifyRefs(container)

        // 7. 代码高亮
        container.querySelectorAll('pre code:not(.language-mermaid):not(.lang-mermaid)')
            .forEach(block => hljs.highlightElement(block))

        // 8. 所有后处理（代码块增强、Mermaid、图片查看器、答案交互、任务标签等）
        //    由 BlogContent 在真实 DOM 上统一处理，避免事件监听在序列化中丢失

        // 9. 列表标记颜色（按文章与序号确定性分配）
        applyListMarkerColors(container, sourcePath)

        // 只处理引用块自己的首段，避免命中列表项中的段落。
        container.querySelectorAll('blockquote > p:first-of-type').forEach(p => {
            if (isFullyBoldParagraph(p)) p.classList.add('md-quote-title')
        })

        return container.innerHTML
    }

    // ==================== 导出 ====================
    return {
        renderMarkdown,
        stripFrontMatter,
        enhanceCodeBlocks,      // 暴露供外部调用
        renderMermaid,          // 暴露供外部调用
        bindAnswers,            // 暴露供外部调用
        initImageViewer,        // 暴露供外部调用
        markTaskUpgradeHrs,
        annotateTaskLabels,
        markWideMath,
        applyListMarkerColors,
        rewriteMarkdownAssetUrls,
        transformObsidianImageEmbeds,
        normalizeOrderedListIndentation
    }
}

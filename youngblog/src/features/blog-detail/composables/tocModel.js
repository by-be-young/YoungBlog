/**
 * 目录树与滚动定位的纯函数模型
 *
 * 这一层不依赖 Vue、不碰 DOM，方便直接用 `scripts/test-toc.mjs` 跑用例：
 * - `createTocModel` 把标题列表整理成树，并保证 id 唯一；
 * - `resolveActivePath` 把当前节点压成根 / 子 / 叶三级 id；
 * - `pickActiveNode` 根据缓存的标题坐标找出判定线之上的最后一个标题；
 * - `computeReadingProgress` 计算阅读进度。
 *
 * 有状态的 DOM 读取、事件绑定与展开逻辑在 `useBlogToc.js`。
 */

/** 标题末尾的「星标」标记：`【!】`、`[!]`、`［!］`（全角/半角感叹号均可） */
export const STAR_MARKER_RE = /(?:【\s*[!！]\s*】|\[\s*[!！]\s*\]|［\s*[!！]\s*］)\s*$/u

/** 只有标记、没有文字的标题仍然保留一个兜底文本 */
const FALLBACK_TEXT = '未命名标题' // i18n-ignore: 纯函数模型兜底文本

function collapseWhitespace(value) {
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
  const clean = collapseWhitespace(raw)
  const marked = STAR_MARKER_RE.test(clean)
  const text = marked ? collapseWhitespace(clean.replace(STAR_MARKER_RE, '')) : clean
  return {
    text: text || clean || FALLBACK_TEXT,
    star: Boolean(explicitStar) || marked,
  }
}

function normalizeId(raw, level, index, usedIds) {
  const base = collapseWhitespace(raw) || `toc-auto-h${level}-${index}`
  let id = base
  let suffix = 2
  while (usedIds.has(id)) {
    id = `${base}--${suffix}`
    suffix += 1
  }
  usedIds.add(id)
  return id
}

/**
 * 生成目录树。
 *
 * 规则：
 * - 只接受 `minLevel..maxLevel`（默认 1..3）的标题；
 * - 空标题、显式隐藏的标题会被跳过；
 * - 父节点是「前一个层级更小的标题」，跳级（h1 → h3）不会丢节点；
 * - 没有父节点的标题成为根节点，允许 h2 / h3 出现在文章开头；
 * - 重复或缺失的 id 会被改成稳定、唯一的 id，调用方负责写回 DOM。
 *
 * @param {Array<{id?: string, level: number, text?: string, star?: boolean, el?: HTMLElement|null, hidden?: boolean}>} headings
 * @param {{ minLevel?: number, maxLevel?: number }} options
 * @returns {{ tree: object[], flat: object[], byId: Map<string, object>, skipped: number }}
 */
export function createTocModel(headings, options = {}) {
  const minLevel = options.minLevel ?? 1
  const maxLevel = options.maxLevel ?? 3

  const tree = []
  const flat = []
  const byId = new Map()
  const usedIds = new Set()
  const stack = []
  let skipped = 0

  ;(Array.isArray(headings) ? headings : []).forEach((heading, index) => {
    if (!heading || heading.hidden) {
      skipped += 1
      return
    }

    const level = Number(heading.level)
    if (!Number.isInteger(level) || level < minLevel || level > maxLevel) {
      skipped += 1
      return
    }

    const clean = collapseWhitespace(heading.text)
    const marked = STAR_MARKER_RE.test(clean)
    const text = marked ? collapseWhitespace(clean.replace(STAR_MARKER_RE, '')) : clean
    if (!text) {
      skipped += 1
      return
    }

    const id = normalizeId(heading.id, level, flat.length + 1, usedIds)

    while (stack.length && stack[stack.length - 1].level >= level) stack.pop()
    const parent = stack[stack.length - 1] || null
    const node = {
      id,
      level,
      text,
      star: Boolean(heading.star) || marked,
      order: index,
      el: heading.el ?? null,
      parentId: parent?.id || '',
      children: [],
      depth: parent ? parent.depth + 1 : 0,
      path: parent ? [...parent.path, id] : [id],
    }

    if (parent) parent.children.push(node)
    else tree.push(node)

    stack.push(node)
    flat.push(node)
    byId.set(id, node)
  })

  return { tree, flat, byId, skipped }
}

/**
 * 根据当前标题得到根 / 子 / 叶三级 id。模板只关心当前链路，而不是整棵树。
 * @param {object|null} node
 * @returns {{ nodeId: string, rootId: string, childId: string, leafId: string }}
 */
export function resolveActivePath(node) {
  if (!node) {
    return { nodeId: '', rootId: '', childId: '', leafId: '' }
  }
  return {
    nodeId: node.id || '',
    rootId: node.path?.[0] || '',
    childId: node.path?.[1] || '',
    leafId: node.path?.[2] || '',
  }
}

/** 跳转起点栈的上限，防止长文反复跳转后无限增长 */
export const JUMP_STACK_LIMIT = 20

/**
 * 记录一次文内跳转的起点。
 *
 * 同一位置连续点击（例如重复点同一个目录项）不重复入栈；
 * 超过上限时丢弃最早的记录，保证「返回」始终回到最近的阅读位置。
 *
 * @param {Array<{ route?: string, top: number, nodeId?: string }>} stack
 * @param {{ route?: string, top: number, nodeId?: string }} origin
 * @param {number} [limit]
 * @returns {Array<{ route: string, top: number, nodeId: string }>}
 */
export function pushJumpOrigin(stack, origin, limit = JUMP_STACK_LIMIT) {
  const list = Array.isArray(stack) ? stack.slice() : []
  const top = Math.max(0, Math.round(Number(origin?.top) || 0))
  const route = String(origin?.route || '')
  const nodeId = String(origin?.nodeId || '')

  const last = list[list.length - 1]
  if (last && last.route === route && Math.abs(last.top - top) <= 2) {
    return list
  }

  list.push({ route, top, nodeId })
  while (list.length > limit) list.shift()
  return list
}

/**
 * 取出最近一次跳转起点。
 * @param {Array<{ route?: string, top: number, nodeId?: string }>} stack
 * @returns {{ origin: { route: string, top: number, nodeId: string } | null, stack: Array }}
 */
export function popJumpOrigin(stack) {
  const list = Array.isArray(stack) ? stack.slice() : []
  const origin = list.pop() || null
  return { origin, stack: list }
}

/**
 * 找到「最后一个落在判定线之上的标题」。
 *
 * 测量记录已经缓存了标题的文档绝对位置，滚动时只需读一次 scrollY，
 * 不再对每个标题调用 getBoundingClientRect。
 *
 * @param {Array<{ node: object, top: number }>} measurements 按 DOM 顺序排列的测量结果
 * @param {number} line 判定线（文档绝对坐标）
 * @returns {object|null}
 */
export function pickActiveNode(measurements, line) {
  if (!Number.isFinite(line)) return null

  let best = null
  ;(Array.isArray(measurements) ? measurements : []).forEach((entry) => {
    if (!entry || !entry.node || !Number.isFinite(entry.top)) return
    if (entry.top > line) return
    // 同一位置时后出现的标题优先（例如折叠块里的重叠标题）
    if (!best || entry.top >= best.top) best = entry
  })

  return best ? best.node : null
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

/**
 * 阅读进度：以正文容器为尺子，扣除顶部导航与判定线后的可视区间。
 *
 * @param {{ rootTop: number, rootHeight: number, viewportHeight: number, navHeight: number, gap?: number }} input
 * @returns {number} 0..100
 */
export function computeReadingProgress({
  rootTop,
  rootHeight,
  viewportHeight,
  navHeight,
  gap = 20,
}) {
  const viewport = Math.max(Number(viewportHeight) || 0, 1)
  const height = Number(rootHeight) || 0
  const top = Number(rootTop) || 0

  if (height <= 0) return 0

  const offset = Math.max(Number(navHeight) || 0, 0) + gap
  const usable = Math.max(viewport - offset, 1)

  if (height <= usable) {
    // 整篇文章一屏放得下：内容进入视口即视为读完
    return top < viewport ? 100 : 0
  }

  const passed = Math.max(0, offset - top)
  const total = Math.max(height - usable, 1)
  return clamp((passed / total) * 100, 0, 100)
}

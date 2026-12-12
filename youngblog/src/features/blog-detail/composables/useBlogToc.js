/**
 * 博客详情页目录导航
 *
 * 重写说明：
 * 旧实现把「测量 / 布局 / 居中 / 高亮」拆成多套定时器与 observer，彼此覆盖，
 * 典型症状是滚动时高亮滞后或卡住、目录列表自己跳动、指示器与行脱节、
 * 深链进入时展开状态错乱。本文件改成单一同步链路：
 *
 *   scroll / resize / ResizeObserver / body class
 *        ↓
 *   scheduleSync() / scheduleMeasure()      （各自只保留一个 rAF）
 *        ↓
 *   sync()                                  （只读一次 scrollY）
 *        ↓
 *   setActiveNode() → 正文高亮 + 章节跟随 + 目录指示器
 *
 * 约定：
 * - 标题坐标只在内容尺寸真正变化时重算，滚动过程中不再逐个测量标题；
 * - 程序化滚动用「目标 + 看门狗」解锁，用户一操作立即恢复手动同步；
 * - 目录列表自身滚动时重新计算指示器，指示器不会脱离当前行；
 * - 展开状态只跟随当前根章节，手动折叠仅对当前章节生效。
 */
import { nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import {
  computeReadingProgress,
  createTocModel,
  pickActiveNode,
  popJumpOrigin,
  pushJumpOrigin,
  resolveActivePath,
} from './tocModel'

const ACTIVE_LINE_OFFSET = 28
const SCROLL_TOP_OFFSET = 10
const SHORT_ARTICLE_GAP = 60
const FALLBACK_NAV_HEIGHT = 64
const PIN_MAX_AGE = 5000
const PIN_IDLE_MS = 220
const LIST_INTERACT_GRACE = 1200
const LAYOUT_SETTLE_DELAY = 200
const BRANCH_SETTLE_DELAY = 320

function cssEscape(value) {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(String(value))
  }
  return String(value).replace(/["\\]/g, '\\$&')
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function now() {
  return typeof performance !== 'undefined' && performance.now
    ? performance.now()
    : Date.now()
}

function readScrollY() {
  if (typeof window === 'undefined') return 0
  return window.scrollY ?? window.pageYOffset ?? 0
}

function emptyModel() {
  return { tree: [], flat: [], byId: new Map(), skipped: 0 }
}

export function useBlogToc(options) {
  const {
    contentHtml,
    contentId,
    isCompact,
    routeKey = () => '',
    goRouteBack = null,
  } = options

  const tree = shallowRef([])
  const progress = ref(0)
  const openRootId = ref('')
  const activeNodeId = ref('')
  const activeRootId = ref('')
  const activeChildId = ref('')
  const activeLeafId = ref('')
  const isShortArticle = ref(false)
  const hasHeadings = ref(false)
  const canGoBack = ref(false)

  const listWrapRef = ref(null)
  const tocListRef = ref(null)
  const indicatorRef = ref(null)
  const bugRef = ref(null)

  /** @type {{ tree: object[], flat: object[], byId: Map<string, object>, skipped: number }} */
  let model = emptyModel()
  /** @type {Array<{ node: object, top: number }>} */
  let measurements = []
  let contentTop = 0
  let contentHeight = 0
  let navHeight = FALLBACK_NAV_HEIGHT

  let contentEl = null
  let articleEl = null
  let observedRootEl = null
  let maxScrollY = 0

  let highlighted = new Set()
  let followRootId = ''
  let manualClosedRootId = ''
  let lastListInteraction = 0

  /** @type {{ nodeId: string, targetTop: number, arrived: boolean, startedAt: number, lastY: number, lastMoveAt: number } | null} */
  let pin = null

  /** @type {Array<{ route: string, top: number, nodeId: string }>} */
  let jumpOrigins = []

  let mounted = false
  let buildSeq = 0
  let syncRaf = 0
  let measureRaf = 0
  let overlayRaf = 0
  let overlayQueued = false
  let pendingReveal = null
  let pinTimer = null
  let resizeTimer = null
  let resizeObserver = null
  let bodyObserver = null

  /* ==================== DOM 定位 ==================== */

  function resolveRoot(force = false) {
    if (!force && contentEl?.isConnected) return contentEl
    const id = contentId()
    contentEl =
      (id ? document.getElementById(id) : null) ||
      document.querySelector('.article-content')
    return contentEl
  }

  function resolveArticle(force = false) {
    if (!force && articleEl?.isConnected) return articleEl
    articleEl =
      resolveRoot(force)?.closest('.blog-article') ||
      document.querySelector('.blog-article')
    return articleEl
  }

  function readNavHeight() {
    if (typeof document === 'undefined') return FALLBACK_NAV_HEIGHT
    // 沉浸阅读用 transform 把导航栏移出视口，元素仍有布局尺寸；
    // 只看 rect 会把 64px 的空白当成遮挡，必须识别 body 状态。
    if (document.body?.classList.contains('immersive-reading-active')) return 0

    const nav = document.querySelector('.navbar')
    if (!nav) return FALLBACK_NAV_HEIGHT
    if (!nav.getClientRects().length) return 0
    return nav.offsetHeight || 0
  }

  /* ==================== 正文高亮 ==================== */

  function applyContentHighlight(path) {
    const next = new Set()
    ;[path.rootId, path.childId, path.leafId].forEach((id) => {
      const el = id ? model.byId.get(id)?.el : null
      if (el) next.add(el)
    })

    highlighted.forEach((el) => {
      if (!next.has(el)) el.classList.remove('is-toc-active')
    })
    next.forEach((el) => {
      if (!highlighted.has(el)) el.classList.add('is-toc-active')
    })
    highlighted = next
  }

  function clearContentHighlight() {
    highlighted.forEach((el) => el.classList.remove('is-toc-active'))
    highlighted = new Set()
  }

  /* ==================== 展开 / 折叠 ==================== */

  function ensureDefaultOpen() {
    if (activeNodeId.value || openRootId.value || manualClosedRootId) return
    const first = model.tree.find((node) => node.children?.length)
    if (first) openRootId.value = first.id
  }

  /**
   * 当前根章节变化时只做一件事：展开新章节，收起旧章节。
   * 手动折叠标记只在"换章节"时失效，同一章节内滚动不会把用户折叠的目录重新拉开。
   */
  function followActiveRoot(rootId) {
    if (rootId === followRootId) return
    followRootId = rootId
    manualClosedRootId = ''

    const root = model.byId.get(rootId)
    if (root?.children?.length) {
      openRootId.value = root.id
    } else if (openRootId.value) {
      openRootId.value = ''
    }
  }

  /* ==================== 当前节点 ==================== */

  function setActiveNode(node) {
    const path = resolveActivePath(node)
    if (path.nodeId === activeNodeId.value) return

    activeNodeId.value = path.nodeId
    activeRootId.value = path.rootId
    activeChildId.value = path.childId
    activeLeafId.value = path.leafId
    applyContentHighlight(path)

    if (path.rootId) {
      followActiveRoot(path.rootId)
    } else {
      ensureDefaultOpen()
    }

    const target = path.leafId || path.childId || path.rootId
    if (target && now() - lastListInteraction > LIST_INTERACT_GRACE) {
      queueOverlaySync({ id: target, mode: 'nearest' })
    } else {
      queueOverlaySync()
    }
  }

  /* ==================== 目录指示器 ==================== */

  function hidePieces() {
    if (indicatorRef.value) indicatorRef.value.style.opacity = '0'
    if (bugRef.value) bugRef.value.style.opacity = '0'
  }

  function rowElement(nodeId, selector = '.toc-link') {
    const list = tocListRef.value
    if (!list || !nodeId) return null
    return list.querySelector(
      `li[data-node-id="${cssEscape(nodeId)}"] ${selector}`,
    )
  }

  function branchElement(rootId) {
    const list = tocListRef.value
    if (!list || !rootId) return null
    return list.querySelector(
      `li[data-node-id="${cssEscape(rootId)}"] .toc-children`,
    )
  }

  function positionOverlays() {
    const wrap = listWrapRef.value
    const indicator = indicatorRef.value
    const bug = bugRef.value
    if (!wrap) {
      hidePieces()
      return
    }

    const wrapRect = wrap.getBoundingClientRect()
    if (!wrapRect.width || !wrapRect.height) {
      hidePieces()
      return
    }

    const childNode = activeChildId.value
      ? model.byId.get(activeChildId.value)
      : null
    const leafNode = activeLeafId.value
      ? model.byId.get(activeLeafId.value)
      : null
    const branchVisible = Boolean(
      childNode && openRootId.value === activeRootId.value,
    )

    if (indicator) {
      const anchor =
        childNode && branchVisible ? rowElement(childNode.id) : null
      const rect = anchor?.getBoundingClientRect()
      if (rect?.height) {
        const left = Math.round(rect.left - wrapRect.left - 10)
        const top = Math.round(rect.top - wrapRect.top + wrap.scrollTop - 4)
        const width = Math.max(0, Math.round(wrapRect.width - left - 6))
        const height = Math.round(rect.height + 8)
        Object.assign(indicator.style, {
          left: `${left}px`,
          top: `${top}px`,
          width: `${width}px`,
          height: `${height}px`,
          opacity: '1',
        })
      } else {
        indicator.style.opacity = '0'
      }
    }

    if (bug) {
      const anchor = leafNode && branchVisible ? rowElement(leafNode.id) : null
      const rect = anchor?.getBoundingClientRect()
      if (rect?.height) {
        Object.assign(bug.style, {
          left: `${Math.max(0, Math.round(rect.left - wrapRect.left - 20))}px`,
          top: `${Math.round(
            rect.top - wrapRect.top + wrap.scrollTop + (rect.height - 18) / 2,
          )}px`,
          opacity: '1',
        })
      } else {
        bug.style.opacity = '0'
      }
    }
  }

  /**
   * 目录列表滚动时必须重算指示器，否则行动了、绿条和小虫还停在旧坐标。
   */
  function requestOverlaySync() {
    if (!mounted || overlayRaf) return
    overlayRaf = requestAnimationFrame(() => {
      overlayRaf = 0
      positionOverlays()

      const reveal = pendingReveal
      pendingReveal = null
      if (!reveal) return

      const id =
        reveal.id || activeLeafId.value || activeChildId.value || activeRootId.value
      if (id) scrollRowIntoView(id, reveal.mode)
    })
  }

  /**
   * 等 DOM 更新完再量目录，避免叶子节点刚插入时 rect 为 0。
   */
  function queueOverlaySync(reveal = null) {
    if (!mounted) return
    if (reveal) pendingReveal = reveal
    if (overlayQueued) return
    overlayQueued = true
    nextTick(() => {
      overlayQueued = false
      requestOverlaySync()
    })
  }

  /**
   * 只在需要时滚动目录列表：center 用于点击 / 深链，nearest 用于滚动跟随。
   */
  function scrollRowIntoView(nodeId, mode = 'nearest') {
    const wrap = listWrapRef.value
    if (!wrap || !nodeId || wrap.clientHeight <= 0) return

    const row = rowElement(nodeId)
    if (!row) return

    const wrapRect = wrap.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()
    if (rowRect.height <= 0) return

    const rowTop = rowRect.top - wrapRect.top + wrap.scrollTop
    const rowBottom = rowTop + rowRect.height
    const maxScroll = Math.max(0, wrap.scrollHeight - wrap.clientHeight)

    let next = null
    if (mode === 'center') {
      next = rowTop - (wrap.clientHeight - rowRect.height) / 2
    } else {
      const pad = Math.min(56, wrap.clientHeight * 0.22)
      if (rowTop < wrap.scrollTop + pad) {
        next = rowTop - pad
      } else if (rowBottom > wrap.scrollTop + wrap.clientHeight - pad) {
        next = rowBottom - wrap.clientHeight + pad
      }
    }

    if (next === null) return
    next = Math.max(0, Math.min(maxScroll, Math.round(next)))
    if (Math.abs(wrap.scrollTop - next) < 2) return

    wrap.scrollTo({
      top: next,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  /**
   * 展开动画（grid-template-rows 0fr → 1fr）结束前量到的行高是塌陷的，
   * 居中必须等动画结束；无动画环境直接执行。
   */
  function whenBranchSettled(rootId, callback) {
    if (!rootId || prefersReducedMotion()) {
      callback()
      return
    }

    const branch = branchElement(rootId)
    if (!branch) {
      callback()
      return
    }

    let done = false
    let timer = 0

    const finish = () => {
      if (done) return
      done = true
      branch.removeEventListener('transitionend', onEnd)
      clearTimeout(timer)
      callback()
    }

    const onEnd = (event) => {
      if (event.target === branch && event.propertyName === 'grid-template-rows') {
        finish()
      }
    }

    branch.addEventListener('transitionend', onEnd)
    timer = setTimeout(finish, BRANCH_SETTLE_DELAY)
  }

  /* ==================== 滚动同步 ==================== */

  function scheduleSync() {
    if (syncRaf) return
    syncRaf = requestAnimationFrame(() => {
      syncRaf = 0
      sync()
    })
  }

  function sync() {
    if (!mounted) return
    const y = readScrollY()

    const nextProgress = Math.round(
      computeReadingProgress({
        rootTop: contentTop - y,
        rootHeight: contentHeight,
        viewportHeight: window.innerHeight,
        navHeight,
      }),
    )
    if (nextProgress !== progress.value) progress.value = nextProgress

    if (pin) {
      const pinnedNode = model.byId.get(pin.nodeId)
      if (pinnedNode) {
        if (!pin.arrived && Math.abs(y - pin.targetTop) <= 2) {
          pin.arrived = true
          if (pinTimer) {
            clearTimeout(pinTimer)
            pinTimer = null
          }
        }
        // 到达目标后继续锁定，直到用户自己滚动为止；
        // 页面底部无法把标题顶到判定线时，点击的最后章节也不会被上一节抢走。
        if (pin.arrived || now() - pin.startedAt < PIN_MAX_AGE) {
          setActiveNode(pinnedNode)
          return
        }
      }
      clearPin()
    }

    // 已经到底时直接点亮最后一个标题，避免最后一节永远高亮不到。
    const atBottom = maxScrollY > 4 && y >= maxScrollY - 2
    const nextNode =
      atBottom && measurements.length
        ? measurements[measurements.length - 1].node
        : pickActiveNode(measurements, y + navHeight + ACTIVE_LINE_OFFSET)
    setActiveNode(nextNode)
    // 还没有任何标题越过判定线时，先把第一个可展开章节打开，
    // 避免移动端目录只剩一排折叠的根节点。
    if (!activeNodeId.value) ensureDefaultOpen()
  }

  /* ==================== 几何测量 ==================== */

  function measureGeometry() {
    const root = resolveRoot()
    if (!root) {
      measurements = []
      contentTop = 0
      contentHeight = 0
      return
    }

    if (observedRootEl !== root) observeContent()

    const y = readScrollY()
    const rect = root.getBoundingClientRect()
    contentTop = rect.top + y
    contentHeight = rect.height

    const next = []
    model.flat.forEach((node) => {
      const el = node.el
      if (!el || !el.isConnected || !el.getClientRects().length) return
      next.push({ node, top: el.getBoundingClientRect().top + y })
    })
    measurements = next
  }

  function measureShortArticle() {
    if (isCompact.value) {
      isShortArticle.value = false
      return
    }

    const article = resolveArticle()
    if (!article || !model.flat.length) {
      isShortArticle.value = false
      return
    }

    const rect = article.getBoundingClientRect()
    const available = window.innerHeight - navHeight
    isShortArticle.value =
      rect.height > 0 && rect.height + SHORT_ARTICLE_GAP <= available
  }

  function measure() {
    if (!mounted) return
    navHeight = readNavHeight()
    maxScrollY = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    )
    measureGeometry()
    measureShortArticle()
  }

  function scheduleMeasure() {
    if (measureRaf) return
    measureRaf = requestAnimationFrame(() => {
      measureRaf = 0
      measure()
      sync()
      requestOverlaySync()
    })
  }

  /* ==================== 观察器 ==================== */

  function observeContent() {
    resizeObserver?.disconnect()
    resizeObserver = null

    if (typeof ResizeObserver === 'undefined') return

    const root = resolveRoot(true)
    const article = resolveArticle(true)
    if (!root && !article) {
      observedRootEl = null
      return
    }

    observedRootEl = root
    resizeObserver = new ResizeObserver(() => scheduleMeasure())
    if (root) resizeObserver.observe(root)
    if (article && article !== root) resizeObserver.observe(article)
  }

  /**
   * 沉浸阅读 / 主题切换只改 body class，不触发 resize，
   * 这里补一个轻量观察器，保证导航高度和判定线及时更新。
   */
  function observeBodyState() {
    bodyObserver?.disconnect()
    bodyObserver = null
    if (typeof MutationObserver === 'undefined') return

    bodyObserver = new MutationObserver(() => {
      if (mounted) scheduleMeasure()
    })
    bodyObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    })
  }

  /* ==================== 程序化滚动 ==================== */

  function clearPin() {
    pin = null
    if (pinTimer) {
      clearTimeout(pinTimer)
      pinTimer = null
    }
  }

  function armPinWatchdog() {
    if (pinTimer) clearTimeout(pinTimer)

    pinTimer = setTimeout(() => {
      pinTimer = null
      if (!pin) return

      const y = readScrollY()
      if (Math.abs(y - pin.targetTop) <= 2) {
        pin.arrived = true
        return
      }
      const stopped = now() - pin.lastMoveAt > PIN_IDLE_MS
      if (stopped || now() - pin.startedAt > PIN_MAX_AGE) {
        clearPin()
        scheduleSync()
        return
      }
      armPinWatchdog()
    }, PIN_IDLE_MS)
  }

  function startPin(node, targetTop) {
    clearPin()
    pin = {
      nodeId: node.id,
      targetTop,
      arrived: false,
      startedAt: now(),
      lastY: readScrollY(),
      lastMoveAt: now(),
    }
    armPinWatchdog()
  }

  /* ==================== 对外交互 ==================== */

  function syncCanGoBack() {
    canGoBack.value = jumpOrigins.length > 0
  }

  /**
   * 跳转前把当前位置压栈，供右下角「返回」球回退。
   * 只记录用户主动跳转；深链定位（instant）不产生返回记录。
   */
  function recordJumpOrigin() {
    jumpOrigins = pushJumpOrigin(jumpOrigins, {
      route: routeKey(),
      top: readScrollY(),
      nodeId: activeNodeId.value,
    })
    syncCanGoBack()
  }

  /**
   * 回到上一次跳转前的位置。
   * 起点不在当前文章时（预留给跨文章引用），退回浏览器上一页。
   */
  function goBack() {
    const { origin, stack } = popJumpOrigin(jumpOrigins)
    jumpOrigins = stack
    syncCanGoBack()
    if (!origin) return

    clearPin()
    const sameRoute = !origin.route || origin.route === routeKey()
    if (sameRoute) {
      window.scrollTo({
        top: origin.top,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
      scheduleSync()
      return
    }

    if (typeof goRouteBack === 'function') goRouteBack()
    else window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /**
   * 正文里的 `[[#标题]]` 链接统一拦截：
   * Hash 路由下原生 `#id` 会跳到首页，必须走目录的滚动定位。
   */
  function onContentClick(event) {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return
    }

    const target = event.target instanceof Element ? event.target.closest('a.internal-ref') : null
    if (!target) return

    const root = resolveRoot()
    if (!root || !root.contains(target)) return

    const id = target.getAttribute('data-section-target') || ''
    const node = id ? findNode(id) : null
    if (!node?.el?.isConnected) return

    event.preventDefault()
    scrollToNode(node)
  }

  function toggleRoot(node) {
    if (!node?.children?.length) return

    if (openRootId.value === node.id) {
      openRootId.value = ''
      manualClosedRootId = node.id
      queueOverlaySync()
      return
    }

    openRootId.value = node.id
    manualClosedRootId = ''
    nextTick(() => {
      requestOverlaySync()
      whenBranchSettled(node.id, () => {
        queueOverlaySync({ id: node.id, mode: 'nearest' })
      })
    })
  }

  function scrollToNode(node, { instant = false } = {}) {
    const el = node?.el
    if (!el || !el.isConnected) return

    const root = resolveRoot()
    if (!root || !root.contains(el)) return

    navHeight = readNavHeight()
    const maxTop = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    )
    const targetTop = Math.min(
      maxTop,
      Math.max(
        0,
        Math.round(
          readScrollY() +
            el.getBoundingClientRect().top -
            navHeight -
            SCROLL_TOP_OFFSET,
        ),
      ),
    )

    const rootId = node.path?.[0] || ''
    const rootNode = rootId ? model.byId.get(rootId) : null
    const branchWillOpen = Boolean(
      rootNode?.children?.length && openRootId.value !== rootId,
    )

    // 只有用户主动跳转且确实产生位移时才记录起点，重复点击同一节不叠加。
    if (!instant && Math.abs(targetTop - readScrollY()) > 4) recordJumpOrigin()

    if (rootId) {
      openRootId.value = rootId
      followRootId = rootId
    }
    manualClosedRootId = ''

    setActiveNode(node)
    startPin(node, targetTop)

    window.scrollTo({
      top: targetTop,
      behavior: instant || prefersReducedMotion() ? 'auto' : 'smooth',
    })

    if (branchWillOpen) {
      nextTick(() => {
        requestOverlaySync()
        whenBranchSettled(rootId, () => {
          queueOverlaySync({ id: node.id, mode: 'center' })
        })
      })
    } else {
      queueOverlaySync({ id: node.id, mode: 'center' })
    }
  }

  function refresh() {
    if (!mounted) return
    measure()
    sync()
    const target =
      activeLeafId.value || activeChildId.value || activeRootId.value
    queueOverlaySync(target ? { id: target, mode: 'nearest' } : null)
  }

  function findNode(id) {
    return model.byId.get(String(id)) || null
  }

  /* ==================== 事件 ==================== */

  function onScroll() {
    if (pin) {
      const y = readScrollY()
      // 已到位后仍发生明显位移，只可能是用户自己拖动滚动条（这类操作
      // 不一定有 pointer/wheel 事件），此时立即交还同步权。
      if (pin.arrived && Math.abs(y - pin.targetTop) > 8) {
        clearPin()
        scheduleSync()
        return
      }
      if (Math.abs(y - pin.lastY) > 0.5) {
        pin.lastY = y
        pin.lastMoveAt = now()
      }
    }
    scheduleSync()
  }

  function onResize() {
    clearPin()
    scheduleMeasure()
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => {
      resizeTimer = null
      if (mounted) scheduleMeasure()
    }, LAYOUT_SETTLE_DELAY)
  }

  function onUserIntent() {
    if (!pin) return
    clearPin()
    scheduleSync()
  }

  function onResourceLoad(event) {
    const target = event.target
    if (!target || target.tagName !== 'IMG') return
    const root = resolveRoot()
    if (root && root.contains(target)) scheduleMeasure()
  }

  function onListScroll() {
    requestOverlaySync()
  }

  function onListInteract() {
    lastListInteraction = now()
  }

  function bindListListeners() {
    const wrap = listWrapRef.value
    if (!wrap) return
    wrap.addEventListener('scroll', onListScroll, { passive: true })
    wrap.addEventListener('pointerdown', onListInteract, { passive: true })
    wrap.addEventListener('wheel', onListInteract, { passive: true })
    wrap.addEventListener('touchstart', onListInteract, { passive: true })
  }

  function unbindListListeners() {
    const wrap = listWrapRef.value
    if (!wrap) return
    wrap.removeEventListener('scroll', onListScroll)
    wrap.removeEventListener('pointerdown', onListInteract)
    wrap.removeEventListener('wheel', onListInteract)
    wrap.removeEventListener('touchstart', onListInteract)
  }

  /* ==================== 模型与生命周期 ==================== */

  function buildModel() {
    const root = resolveRoot(true)
    if (!root) {
      model = emptyModel()
      tree.value = []
      hasHeadings.value = false
      measurements = []
      return
    }

    const raw = []
    root.querySelectorAll('h1, h2, h3').forEach((el) => {
      if (el.hasAttribute('data-toc-skip')) return
      if (el.getAttribute('aria-hidden') === 'true') return
      raw.push({
        id: el.id,
        level: Number(el.tagName.charAt(1)),
        text: el.dataset.headingPlainText ?? el.textContent ?? '',
        star: el.dataset.starMarked === '1',
        el,
      })
    })

    model = createTocModel(raw)
    model.flat.forEach((node) => {
      if (!node.el) return
      if (node.el.id !== node.id) node.el.id = node.id
    })

    tree.value = model.tree
    hasHeadings.value = model.flat.length > 0
  }

  function resetState() {
    openRootId.value = ''
    followRootId = ''
    manualClosedRootId = ''
    activeNodeId.value = ''
    activeRootId.value = ''
    activeChildId.value = ''
    activeLeafId.value = ''
    progress.value = 0
    measurements = []
    contentTop = 0
    contentHeight = 0
    pin = null
    jumpOrigins = []
    syncCanGoBack()
    if (pinTimer) {
      clearTimeout(pinTimer)
      pinTimer = null
    }
    pendingReveal = null
    clearContentHighlight()
    hidePieces()
  }

  function rebuild() {
    const seq = ++buildSeq
    nextTick(() => {
      if (!mounted || seq !== buildSeq) return
      resetState()
      buildModel()
      observeContent()
      measure()
      sync()
      queueOverlaySync()
    })
  }

  watch(() => [contentHtml(), contentId()], rebuild, { flush: 'post' })

  // 切换文章 / 章节深链变化后，旧文章的返回记录不再有意义。
  watch(routeKey, () => {
    jumpOrigins = []
    syncCanGoBack()
  })

  watch(isCompact, () => {
    if (!mounted) return
    measureShortArticle()
    requestOverlaySync()
  })

  onMounted(() => {
    mounted = true
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('wheel', onUserIntent, { passive: true })
    window.addEventListener('touchstart', onUserIntent, { passive: true })
    window.addEventListener('keydown', onUserIntent)
    window.addEventListener('pointerdown', onUserIntent, true)
    document.addEventListener('load', onResourceLoad, true)
    document.addEventListener('click', onContentClick)
    bindListListeners()
    observeBodyState()

    if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (mounted) scheduleMeasure()
        })
        .catch(() => {})
    }

    nextTick(() => {
      if (!mounted) return
      resetState()
      buildModel()
      observeContent()
      measure()
      sync()
      queueOverlaySync()
    })
  })

  onUnmounted(() => {
    mounted = false
    buildSeq += 1

    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('wheel', onUserIntent)
    window.removeEventListener('touchstart', onUserIntent)
    window.removeEventListener('keydown', onUserIntent)
    window.removeEventListener('pointerdown', onUserIntent, true)
    document.removeEventListener('load', onResourceLoad, true)
    document.removeEventListener('click', onContentClick)
    unbindListListeners()

    clearPin()
    clearTimeout(resizeTimer)
    resizeTimer = null

    resizeObserver?.disconnect()
    resizeObserver = null
    bodyObserver?.disconnect()
    bodyObserver = null

    if (syncRaf) cancelAnimationFrame(syncRaf)
    if (measureRaf) cancelAnimationFrame(measureRaf)
    if (overlayRaf) cancelAnimationFrame(overlayRaf)
    syncRaf = 0
    measureRaf = 0
    overlayRaf = 0

    pendingReveal = null
    clearContentHighlight()
  })

  return {
    tree,
    progress,
    openRootId,
    activeNodeId,
    activeRootId,
    activeChildId,
    activeLeafId,
    isShortArticle,
    hasHeadings,
    canGoBack,
    listWrapRef,
    tocListRef,
    indicatorRef,
    bugRef,
    toggleRoot,
    scrollToNode,
    goBack,
    refresh,
    findNode,
  }
}

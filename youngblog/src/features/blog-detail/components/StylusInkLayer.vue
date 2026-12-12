<template>
  <div class="stylus-ink-layer">
    <canvas
      ref="canvasRef"
      class="stylus-ink-canvas"
      :class="{ 'is-active': penActive }"
      aria-hidden="true"
    ></canvas>

    <div
      v-if="toolbarVisible"
      class="stylus-ink-toolbar"
      :class="{ 'is-pen-input': penActive }"
      role="toolbar"
      :aria-label="i18n.get('stylus_ink_toolbar')"
    >
      <button
        type="button"
        class="ink-btn"
        :class="{ 'is-on': toolMode === 'pen' }"
        :title="i18n.get('stylus_ink_pen')"
        :aria-label="i18n.get('stylus_ink_pen')"
        :aria-pressed="toolMode === 'pen' ? 'true' : 'false'"
        @click="setTool('pen')"
      >
        <i class="fas fa-pen" aria-hidden="true"></i>
      </button>

      <button
        type="button"
        class="ink-btn"
        :class="{ 'is-on': toolMode === 'eraser' }"
        :title="i18n.get('stylus_ink_eraser')"
        :aria-label="i18n.get('stylus_ink_eraser')"
        :aria-pressed="toolMode === 'eraser' ? 'true' : 'false'"
        @click="setTool('eraser')"
      >
        <i class="fas fa-eraser" aria-hidden="true"></i>
      </button>

      <span class="ink-divider" aria-hidden="true"></span>

      <button
        type="button"
        class="ink-btn"
        :title="i18n.get('stylus_ink_undo')"
        :aria-label="i18n.get('stylus_ink_undo')"
        :disabled="!hasInk"
        @click="undoStroke"
      >
        <i class="fas fa-rotate-left" aria-hidden="true"></i>
      </button>

      <button
        type="button"
        class="ink-btn"
        :title="i18n.get('stylus_ink_clear')"
        :aria-label="i18n.get('stylus_ink_clear')"
        :disabled="!hasInk"
        @click="clearAll"
      >
        <i class="fas fa-trash-can" aria-hidden="true"></i>
      </button>

      <span class="ink-divider" aria-hidden="true"></span>

      <button
        type="button"
        class="ink-btn ink-btn-primary"
        :title="i18n.get('stylus_ink_keep')"
        :aria-label="i18n.get('stylus_ink_keep')"
        @click="keepInk"
      >
        <i class="fas fa-check" aria-hidden="true"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
/**
 * 详情页触控笔迹层
 *
 * 行为约束：
 * - 只处理 pointerType === 'pen'：笔可书写，鼠标 / 手指完全不参与绘制；
 * - 笔的 pointerdown / pointerup / click 在 window 捕获阶段被拦截，
 *   既不落到文章里的链接按钮，也不会触发页面悬停；
 * - 笔悬停时激活画布，让 hover 命中面转移到画布上，离开后立即恢复；
 * - 笔迹以「页面坐标」存储，画布固定在视口，滚动时重绘，视觉上跟随文章滚动；
 * - 笔迹只存在内存里，退出详情页或切换文章时全部丢弃，不写入任何存储。
 */
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'

const props = defineProps({
  pageKey: { type: String, default: '' },
})

const i18n = useI18nStore()

const canvasRef = ref(null)
const toolbarVisible = ref(false)
const penActive = ref(false)
const toolMode = ref('pen')
const hasInk = ref(false)

/**
 * 墨色不透明：半透明墨在笔画接缝处会叠加变深，
 * 宽笔高速行笔时能看出一串深色小点，很像「串珠」。
 */
const INK_COLOR = '#1e3048'
/** 基准笔宽（CSS px）：比早期 2.3 略粗一点，再叠加压力与速度带来的粗细变化 */
const INK_BASE_WIDTH = 2.65
const INK_MIN_WIDTH = 1.2
const INK_MAX_WIDTH = 4.6
const ERASE_RADIUS = 18
const SAMPLE_DISTANCE_SQ = 2.25
const PEN_CLICK_GUARD_MS = 700
/** 画布总像素上限，避免高 DPI 大屏上整屏重绘拖慢主线程 */
const MAX_CANVAS_PIXELS = 6000000

const COMPAT_MOUSE_EVENTS = [
  'mousedown',
  'mousemove',
  'mouseup',
  'click',
  'dblclick',
  'auxclick',
  'contextmenu',
  'mouseover',
  'mouseout',
  'mouseenter',
  'mouseleave',
]

let ctx = null
let cssWidth = 0
let cssHeight = 0
let strokes = []
let activeStroke = null
let activePointerId = null
let erasing = false
let eraserPoint = null
let rafId = 0
let activeDrawnPoints = 0
let penHover = false
let rawPainted = false
let lastPenAt = 0
let strokeScrollLock = null

/* ---------------- 画布尺寸与重绘 ---------------- */
function resizeCanvas() {
  const canvas = canvasRef.value
  if (!canvas || !ctx) return

  const rect = canvas.getBoundingClientRect()
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 1
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 1
  // 画布永远不超过视口：祖先带 transform 时 getBoundingClientRect 会偏大，
  // 直接把画布放大成整篇文章的高度会让每一帧的光栅化成本失控。
  const width = Math.max(1, Math.min(Math.round(rect.width) || viewportWidth, viewportWidth))
  const height = Math.max(1, Math.min(Math.round(rect.height) || viewportHeight, viewportHeight))
  let ratio = Math.max(1, Math.min(window.devicePixelRatio || 1, 2))
  if (width * height * ratio * ratio > MAX_CANVAS_PIXELS) {
    ratio = Math.max(1, Math.sqrt(MAX_CANVAS_PIXELS / (width * height)))
  }

  cssWidth = width
  cssHeight = height

  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

  redraw()
}

function scheduleRedraw() {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    redraw()
  })
}

function currentView() {
  return {
    x: window.scrollX,
    y: window.scrollY,
    width: cssWidth,
    height: cssHeight,
  }
}

function redraw() {
  if (!ctx || !cssWidth || !cssHeight) return

  const view = currentView()

  ctx.clearRect(0, 0, cssWidth, cssHeight)
  for (const stroke of strokes) drawStroke(stroke, view)
  if (activeStroke) {
    drawStroke(activeStroke, view)
    activeDrawnPoints = activeStroke.points.length
  } else {
    activeDrawnPoints = 0
  }
  if (eraserPoint) drawEraserPoint(eraserPoint, view)
}

function pointWidth(point) {
  return point.w > 0 ? point.w : INK_BASE_WIDTH
}

/**
 * 钢笔感：压力为主、速度为辅，落笔前几点收锋。
 * 压力大 → 笔画饱满，行笔快 → 笔画收细，像笔尖在纸上滑动时的粗细过渡。
 */
function resolveWidth(stroke, point, previous) {
  const raw = point.pressure > 0 ? Math.min(point.pressure, 1) : 0.5
  // 轻按接近 1.6px、重按 3.3px 左右：细的地方要真的细下去，钢笔感才明显
  let target = INK_BASE_WIDTH * (0.45 + Math.pow(raw, 0.85) * 0.86)

  if (previous) {
    // 用间隔 3 个点的窗口估速度：单点间隔受事件时间戳抖动影响太大，
    // 会让同一笔的线宽反复横跳，看起来像虚线
    const points = stroke.points
    const anchor = points.length >= 3 ? points[points.length - 3] : previous
    const dt = Math.min(60, Math.max(8, point.t - anchor.t))
    const speed = Math.hypot(point.x - anchor.x, point.y - anchor.y) / dt
    stroke.lastSpeed = stroke.lastSpeed ? stroke.lastSpeed * 0.7 + speed * 0.3 : speed
    target *= 1 - Math.min(0.3, stroke.lastSpeed * 0.4)
  }

  const index = stroke.points.length
  if (index === 0) target *= 0.5
  else if (index === 1) target *= 0.72
  else if (index === 2) target *= 0.88
  else if (index === 3) target *= 0.96

  // 相邻点平滑，避免压力抖动把线条画成忽粗忽细的锯齿
  const smoothed = stroke.lastWidth ? stroke.lastWidth * 0.55 + target * 0.45 : target
  stroke.lastWidth = smoothed
  const clamped = Math.max(INK_MIN_WIDTH, Math.min(INK_MAX_WIDTH, smoothed))

  // 0.25px 一档 + 回差：线宽在档位边界轻微浮动时不来回跳档，
  // 否则高速行笔会不断断成小段，视觉上像一串珠子
  const bucket = stroke.lastBucket
  if (bucket && Math.abs(clamped - bucket) < 0.13) return bucket
  const next = Math.round(clamped * 4) / 4
  stroke.lastBucket = next
  return next
}

function prepareInk(stroke) {
  ctx.strokeStyle = stroke.color
  ctx.fillStyle = stroke.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
}

function drawDot(point, view) {
  const x = point.x - view.x
  const y = point.y - view.y
  if (
    x < -ERASE_RADIUS ||
    y < -ERASE_RADIUS ||
    x > view.width + ERASE_RADIUS ||
    y > view.height + ERASE_RADIUS
  ) {
    return
  }

  ctx.lineWidth = pointWidth(point)
  ctx.beginPath()
  ctx.arc(x, y, ctx.lineWidth / 2, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * 把 [fromIndex, points.length) 区间的线段批量落屏。
 * 同线宽的连续线段串成一条折线（而不是一段一个胶囊），
 * 否则宽笔写在高速行笔时会看出「串珠」；
 * 每种线宽只发一次 stroke()，避免高事件频率把主线程压满。
 */
function paintSegments(stroke, fromIndex, view) {
  const points = stroke.points
  const margin = 8
  const buckets = new Map()
  let prevWidth = 0
  let run = null

  for (let index = fromIndex; index < points.length; index += 1) {
    const from = points[index - 1]
    const to = points[index]
    const x1 = from.x - view.x
    const y1 = from.y - view.y
    const x2 = to.x - view.x
    const y2 = to.y - view.y

    if (
      (x1 < -margin && x2 < -margin) ||
      (x1 > view.width + margin && x2 > view.width + margin) ||
      (y1 < -margin && y2 < -margin) ||
      (y1 > view.height + margin && y2 > view.height + margin)
    ) {
      // 跳过的线段不能在画布上连成一条，断掉当前的折线
      run = null
      continue
    }

    // 线宽已在采样时按 0.25px 量化，这里直接用起点宽度：
    // 相邻段更容易落在同一档，长折线不会被切成一堆小段
    const width = pointWidth(from)
    let runs = buckets.get(width)
    if (!runs) {
      runs = []
      buckets.set(width, runs)
    }

    if (run && width === prevWidth) {
      run.push(x2, y2)
    } else {
      run = [x1, y1, x2, y2]
      runs.push(run)
    }
    prevWidth = width
  }

  for (const [width, runs] of buckets) {
    ctx.lineWidth = width
    ctx.beginPath()
    for (const runPoints of runs) {
      ctx.moveTo(runPoints[0], runPoints[1])
      for (let index = 2; index < runPoints.length; index += 2) {
        ctx.lineTo(runPoints[index], runPoints[index + 1])
      }
    }
    ctx.stroke()
  }
}

/**
 * 只补齐当前笔画尚未落屏的尾段。
 * 书写时不再整屏清空重绘，避免长笔画把每一帧都拖成 O(总点数)。
 */
function drawActiveTail() {
  if (!ctx || !activeStroke) return

  const points = activeStroke.points
  if (activeDrawnPoints >= points.length) return

  const view = currentView()
  prepareInk(activeStroke)
  if (points.length === 1) {
    drawDot(points[0], view)
    activeDrawnPoints = 1
    return
  }

  if (activeDrawnPoints === 0) {
    drawDot(points[0], view)
    activeDrawnPoints = 1
  }

  paintSegments(activeStroke, activeDrawnPoints, view)
  activeDrawnPoints = points.length
}

function drawStroke(stroke, view) {
  const points = stroke.points
  if (!points.length) return

  const margin = 8
  if (
    stroke.maxX < view.x - margin ||
    stroke.minX > view.x + view.width + margin ||
    stroke.maxY < view.y - margin ||
    stroke.minY > view.y + view.height + margin
  ) {
    return
  }

  prepareInk(stroke)

  if (points.length === 1) {
    drawDot(points[0], view)
    return
  }

  paintSegments(stroke, 1, view)
}

function drawEraserPoint(point, view) {
  const x = point.x - view.x
  const y = point.y - view.y
  if (x < -ERASE_RADIUS || y < -ERASE_RADIUS || x > view.width + ERASE_RADIUS || y > view.height + ERASE_RADIUS) {
    return
  }

  ctx.beginPath()
  ctx.arc(x, y, ERASE_RADIUS, 0, Math.PI * 2)
  ctx.lineWidth = 1.2
  ctx.strokeStyle = 'rgba(200, 64, 112, 0.35)'
  ctx.stroke()
}

/* ---------------- 笔迹数据 ---------------- */
function pagePoint(event) {
  const point = {
    x: event.clientX + window.scrollX,
    y: event.clientY + window.scrollY,
    pressure: typeof event.pressure === 'number' ? event.pressure : 0,
    t: typeof event.timeStamp === 'number' ? event.timeStamp : performance.now(),
    w: 0,
  }
  return point
}

function expandBounds(stroke, point) {
  if (point.x < stroke.minX) stroke.minX = point.x
  if (point.x > stroke.maxX) stroke.maxX = point.x
  if (point.y < stroke.minY) stroke.minY = point.y
  if (point.y > stroke.maxY) stroke.maxY = point.y
}

function beginStroke(event) {
  const point = pagePoint(event)
  const stroke = {
    color: INK_COLOR,
    width: INK_BASE_WIDTH,
    points: [],
    minX: point.x,
    maxX: point.x,
    minY: point.y,
    maxY: point.y,
    lastWidth: 0,
    lastSpeed: 0,
    lastBucket: 0,
  }
  point.w = resolveWidth(stroke, point, null)
  stroke.points.push(point)
  activeStroke = stroke
  activeDrawnPoints = 0
  rawPainted = false
  activePointerId = event.pointerId
  strokeScrollLock = { x: window.scrollX, y: window.scrollY }
  capturePointer(event.pointerId)
  drawActiveTail()
}

/**
 * 把一个指针事件（含合并事件）里的采样点追加进当前笔画，返回新增点数。
 * 滚动偏移每个事件只读一次，避免逐点访问 window 造成额外开销。
 */
function appendStrokePoint(event) {
  if (!activeStroke) return 0

  const coalesced =
    typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : []
  const samples = coalesced.length ? coalesced : [event]
  const offsetX = window.scrollX
  const offsetY = window.scrollY
  const points = activeStroke.points
  let last = points.length ? points[points.length - 1] : null
  let added = 0

  for (const sample of samples) {
    const x = sample.clientX + offsetX
    const y = sample.clientY + offsetY

    if (last) {
      const dx = x - last.x
      const dy = y - last.y
      if (dx * dx + dy * dy < SAMPLE_DISTANCE_SQ) continue
    }

    const point = {
      x,
      y,
      pressure: typeof sample.pressure === 'number' ? sample.pressure : 0,
      t: typeof sample.timeStamp === 'number' ? sample.timeStamp : performance.now(),
      w: 0,
    }
    point.w = resolveWidth(activeStroke, point, last)
    points.push(point)
    expandBounds(activeStroke, point)
    last = point
    added += 1
  }

  return added
}

function capturePointer(pointerId) {
  try {
    canvasRef.value?.setPointerCapture(pointerId)
  } catch {
    // 指针捕获不可用时不影响 window 级绘制，忽略即可
  }
}

function releasePointer(pointerId) {
  if (pointerId == null) return
  try {
    canvasRef.value?.releasePointerCapture(pointerId)
  } catch {
    // 同上
  }
}

function finishStroke() {
  const pointerId = activePointerId
  const wasErasing = erasing
  activePointerId = null
  erasing = false
  eraserPoint = null

  if (activeStroke) {
    // 落笔到抬笔之间可能还有未落屏的尾段，先补画再归档
    drawActiveTail()
    const stroke = activeStroke
    activeStroke = null
    if (stroke.points.length) {
      strokes.push(stroke)
      hasInk.value = true
    }
  }

  activeDrawnPoints = 0
  rawPainted = false
  strokeScrollLock = null
  releasePointer(pointerId)
  // 画笔抬笔无需整屏重绘；橡皮要清掉画布上的橡皮圈
  if (wasErasing) scheduleRedraw()
}

/* ---------------- 橡皮擦 ---------------- */
function strokeIntersects(stroke, point, radiusSq) {
  if (
    point.x < stroke.minX - ERASE_RADIUS ||
    point.x > stroke.maxX + ERASE_RADIUS ||
    point.y < stroke.minY - ERASE_RADIUS ||
    point.y > stroke.maxY + ERASE_RADIUS
  ) {
    return false
  }

  for (const sample of stroke.points) {
    const dx = sample.x - point.x
    const dy = sample.y - point.y
    if (dx * dx + dy * dy <= radiusSq) return true
  }

  return false
}

function eraseAt(point) {
  const radiusSq = ERASE_RADIUS * ERASE_RADIUS
  let removed = false

  strokes = strokes.filter((stroke) => {
    if (strokeIntersects(stroke, point, radiusSq)) {
      removed = true
      return false
    }
    return true
  })

  if (removed) {
    hasInk.value = strokes.length > 0
    scheduleRedraw()
  }
}

function eraseAlong(from, to) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  const steps = Math.max(1, Math.ceil(distance / (ERASE_RADIUS * 0.45)))

  for (let index = 1; index <= steps; index += 1) {
    const ratio = index / steps
    eraseAt({
      x: from.x + dx * ratio,
      y: from.y + dy * ratio,
    })
  }

  eraserPoint = to
  scheduleRedraw()
}

function startErasing(event) {
  activePointerId = event.pointerId
  erasing = true
  eraserPoint = pagePoint(event)
  strokeScrollLock = { x: window.scrollX, y: window.scrollY }
  capturePointer(event.pointerId)
  eraseAt(eraserPoint)
  scheduleRedraw()
}

/* ---------------- 指针事件 ---------------- */
let guardElements = null
let guardApplied = false

/**
 * 笔悬停时，位于画布之上、无法被画布拦截的界面也不响应悬停。
 * 只改这两个元素的行内样式：给 body 加类会让浏览器重算整篇文档的样式，
 * 这个页面有两万多个元素，一次重算 200ms 以上，落笔会明显卡住。
 */
function setHoverGuard(on) {
  if (guardApplied === on) return
  guardApplied = on

  if (!guardElements) {
    guardElements = ['.navbar', '.immersive-exit-fab']
      .map((selector) => document.querySelector(selector))
      .filter(Boolean)
  }

  const value = on ? 'none' : ''
  for (const el of guardElements) {
    if (el.isConnected && el.style.pointerEvents !== value) el.style.pointerEvents = value
  }

  // 沉浸模式等界面可能稍后才挂载，下次激活时重新查找
  if (on && guardElements.length < 2) guardElements = null
}

function activatePenLayer() {
  setHoverGuard(true)
  if (!penActive.value) penActive.value = true
}

function deactivatePenLayer() {
  penHover = false
  setHoverGuard(false)
  if (penActive.value) penActive.value = false
}

function isEraserButton(event) {
  return event.button === 5 || (event.buttons & 32) === 32
}

function eraseFollow(event) {
  const next = pagePoint(event)
  const previous = eraserPoint || next
  eraseAlong(previous, next)
}

function onPointerDown(event) {
  if (event.pointerType === 'pen') {
    event.preventDefault()
    event.stopImmediatePropagation()
    lastPenAt = performance.now()
    penHover = true
    activatePenLayer()

    if (activePointerId !== null) {
      // 丢失 pointerup（例如在窗口外抬笔）时用下一次落笔收尾，避免卡在旧笔画
      finishStroke()
    }

    toolbarVisible.value = true

    if (toolMode.value === 'eraser' || isEraserButton(event)) {
      startErasing(event)
    } else {
      beginStroke(event)
    }
    return
  }
  penHover = false
  lastPenAt = 0
  if (penActive.value && activePointerId === null) {
    deactivatePenLayer()
  }
}

function onPointerMove(event) {
  if (event.pointerType === 'pen') {
    event.preventDefault()
    event.stopImmediatePropagation()
    lastPenAt = performance.now()
    penHover = true
    activatePenLayer()

    if (event.pointerId !== activePointerId) return
    // 已经有 pointerrawupdate 实时补点，这里不再重复采样
    if (rawPainted) return

    if (erasing) {
      eraseFollow(event)
      return
    }

    if (appendStrokePoint(event) > 0) drawActiveTail()
    return
  }
  penHover = false
  lastPenAt = 0
  if (penActive.value && activePointerId === null) {
    deactivatePenLayer()
  }
}

/**
 * pointerrawupdate 不受帧对齐限制，事件一产生就派发，
 * 比 pointermove 少 10ms 左右的排队延迟，是低延迟手写的标准入口。
 */
function onPointerRawUpdate(event) {
  if (event.pointerType !== 'pen') return
  if (activePointerId === null || event.pointerId !== activePointerId) return

  if (erasing) {
    eraseFollow(event)
    return
  }

  if (appendStrokePoint(event) > 0) {
    rawPainted = true
    drawActiveTail()
  }
}

function onPointerUp(event) {
  if (event.pointerType !== 'pen') return

  event.preventDefault()
  event.stopImmediatePropagation()

  lastPenAt = performance.now()
  penHover = true

  if (event.pointerId === activePointerId) {
    if (!erasing && activeStroke) {
      // 补上抬笔瞬间的位置，避免笔画末尾被截断
      appendStrokePoint(event)
      drawActiveTail()
    }
    finishStroke()
  }
}

function onPointerCancel(event) {
  if (event.pointerType !== 'pen') return
  if (event.pointerId === activePointerId) finishStroke()
}

function onLostPointerCapture(event) {
  if (event.pointerType !== 'pen') return
  if (event.pointerId === activePointerId) finishStroke()
}

function onPointerOut(event) {
  if (event.pointerType !== 'pen') return

  if (event.pointerId === activePointerId) {
    if (!event.relatedTarget) {
      finishStroke()
      deactivatePenLayer()
    }
    return
  }

  if (event.relatedTarget) return

  // 笔离开数位板感应范围：撤掉画布的 hover 拦截，恢复页面交互
  deactivatePenLayer()
}

function onCompatMouseEvent(event) {
  const recentPen = penHover || performance.now() - lastPenAt < PEN_CLICK_GUARD_MS
  if (!recentPen) return

  event.preventDefault()
  event.stopImmediatePropagation()
}

function onScroll() {
  // 书写过程中页面被误判成平移时立即复位，保证笔迹留在文章上
  if (strokeScrollLock && activePointerId !== null) {
    const { x, y } = strokeScrollLock
    if (Math.abs(window.scrollX - x) > 1 || Math.abs(window.scrollY - y) > 1) {
      window.scrollTo({ left: x, top: y, behavior: 'instant' })
      return
    }
  }

  if (!strokes.length && !activeStroke) return
  scheduleRedraw()
}

/**
 * 部分设备会把笔的拖动识别为原生平移（Pointer Events 的 preventDefault
 * 不足以阻止滚动），这里用非 passive 的 touchmove 兜底：
 * 笔在感应范围内或正在书写时拒绝默认手势。
 * 不拦 touchstart，避免把随后的手指点击一并吞掉。
 */
function onTouchGuard(event) {
  if (activePointerId === null && !penHover) return
  if (event.cancelable) event.preventDefault()
}

function onResize() {
  resizeCanvas()
}

function onWindowBlur() {
  if (activePointerId !== null) finishStroke()
  deactivatePenLayer()
}

/* ---------------- 工具栏 ---------------- */
function setTool(mode) {
  toolMode.value = mode
}

function undoStroke() {
  if (activeStroke) {
    activeStroke = null
    activeDrawnPoints = 0
    scheduleRedraw()
    return
  }

  if (!strokes.length) return
  strokes.pop()
  hasInk.value = strokes.length > 0
  scheduleRedraw()
}

function clearAll() {
  strokes = []
  activeStroke = null
  activeDrawnPoints = 0
  eraserPoint = null
  hasInk.value = false
  scheduleRedraw()
}

function keepInk() {
  toolbarVisible.value = false
}

function resetInk() {
  strokes = []
  activeStroke = null
  activeDrawnPoints = 0
  erasing = false
  eraserPoint = null
  activePointerId = null
  hasInk.value = false
  toolMode.value = 'pen'
  toolbarVisible.value = false
  deactivatePenLayer()
  scheduleRedraw()
}

defineExpose({ reset: resetInk })

watch(
  () => props.pageKey,
  () => resetInk(),
)

/* ---------------- 生命周期 ---------------- */
onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return

  ctx = canvas.getContext('2d')
  resizeCanvas()

  window.addEventListener('resize', onResize)
  window.addEventListener('orientationchange', onResize)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('blur', onWindowBlur)
  window.addEventListener('pointerdown', onPointerDown, true)
  window.addEventListener('pointermove', onPointerMove, true)
  window.addEventListener('pointerup', onPointerUp, true)
  window.addEventListener('pointercancel', onPointerCancel, true)
  window.addEventListener('pointerout', onPointerOut, true)
  window.addEventListener('lostpointercapture', onLostPointerCapture, true)
  window.addEventListener('pointerrawupdate', onPointerRawUpdate, true)
  window.addEventListener('touchmove', onTouchGuard, { capture: true, passive: false })

  for (const type of COMPAT_MOUSE_EVENTS) {
    window.addEventListener(type, onCompatMouseEvent, true)
  }
})

onUnmounted(() => {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }

  window.removeEventListener('resize', onResize)
  window.removeEventListener('orientationchange', onResize)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('blur', onWindowBlur)
  window.removeEventListener('pointerdown', onPointerDown, true)
  window.removeEventListener('pointermove', onPointerMove, true)
  window.removeEventListener('pointerup', onPointerUp, true)
  window.removeEventListener('pointercancel', onPointerCancel, true)
  window.removeEventListener('pointerout', onPointerOut, true)
  window.removeEventListener('lostpointercapture', onLostPointerCapture, true)
  window.removeEventListener('pointerrawupdate', onPointerRawUpdate, true)
  window.removeEventListener('touchmove', onTouchGuard, { capture: true })

  for (const type of COMPAT_MOUSE_EVENTS) {
    window.removeEventListener(type, onCompatMouseEvent, true)
  }

  strokes = []
  activeStroke = null
  activePointerId = null
  eraserPoint = null
  ctx = null

  setHoverGuard(false)
  guardElements = null
})
</script>

<style scoped>
.stylus-ink-layer {
  display: contents;
}

.stylus-ink-canvas {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1180;
  pointer-events: none;
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
}

.stylus-ink-canvas.is-active {
  pointer-events: auto;
}

.stylus-ink-toolbar {
  position: fixed;
  left: 50%;
  bottom: calc(22px + env(safe-area-inset-bottom, 0px));
  z-index: 1190;
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px 7px;
  border-radius: 999px;
  border: 1px solid rgba(255, 182, 201, 0.55);
  background: rgba(253, 249, 242, 0.86);
  box-shadow: 0 14px 32px rgba(23, 34, 47, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(12px) saturate(1.25);
  -webkit-backdrop-filter: blur(12px) saturate(1.25);
  transform: translateX(-50%);
  animation: stylus-ink-toolbar-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.ink-btn {
  width: 2.35rem;
  height: 2.35rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 50%;
  background: transparent;
  color: #42536a;
  font: inherit;
  font-size: 0.92rem;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease,
    transform 0.16s ease;
}

.ink-btn.is-on {
  border-color: rgba(200, 64, 112, 0.35);
  background: linear-gradient(
    135deg,
    rgba(255, 210, 226, 0.9),
    rgba(226, 220, 255, 0.85) 55%,
    rgba(205, 246, 233, 0.85)
  );
  color: #8c2f53;
  box-shadow: 0 4px 12px rgba(200, 64, 112, 0.18);
}

.ink-btn-primary {
  color: #1b6a58;
}

.ink-btn:hover:not(:disabled) {
  background: rgba(255, 214, 226, 0.55);
  color: #8c2f53;
}

.ink-btn:active:not(:disabled) {
  transform: scale(0.92);
}

.ink-btn:focus-visible {
  outline: 2px solid rgba(200, 64, 112, 0.6);
  outline-offset: 1px;
}

.ink-btn:disabled {
  opacity: 0.35;
  cursor: default;
}

.ink-divider {
  width: 1px;
  height: 1.3rem;
  margin: 0 2px;
  background: rgba(66, 83, 106, 0.16);
}

/* 笔在感应范围内时，工具栏不响应悬停高亮（笔本身点不到按钮，只用鼠标/手指操作） */
.stylus-ink-toolbar.is-pen-input .ink-btn:hover:not(:disabled) {
  background: transparent;
  color: inherit;
}

.stylus-ink-toolbar.is-pen-input .ink-btn.is-on {
  background: linear-gradient(
    135deg,
    rgba(255, 210, 226, 0.9),
    rgba(226, 220, 255, 0.85) 55%,
    rgba(205, 246, 233, 0.85)
  );
  color: #8c2f53;
}

:global(body.immersive-reading-active .stylus-ink-toolbar) {
  bottom: calc(86px + env(safe-area-inset-bottom, 0px));
}

@keyframes stylus-ink-toolbar-in {
  from {
    opacity: 0;
    transform: translate(-50%, 8px) scale(0.96);
  }

  to {
    opacity: 1;
    transform: translateX(-50%) scale(1);
  }
}

@media (max-width: 480px) {
  .stylus-ink-toolbar {
    bottom: calc(16px + env(safe-area-inset-bottom, 0px));
    padding: 4px 6px;
  }

  .ink-btn {
    width: 2.15rem;
    height: 2.15rem;
    font-size: 0.86rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stylus-ink-toolbar {
    animation: none;
  }

  .ink-btn {
    transition: none;
  }
}
</style>

/**
 * Mermaid 语法图表渲染（含全屏查看器）
 *
 * 渲染引擎用 pele（npm: pele，MIT）：Obsidian 1.15 起已弃用 mermaid.js，
 * 内置的正是这个引擎来解析 mermaid 语法并自行布局/绘制。
 * 换用同一引擎后，节点尺寸、自环位置、连线形态与 Obsidian 预览一致。
 */

import { useI18nStore } from '@/shared/stores/i18nStore'

// 模块级缓存：动态导入后各组件共用同一份 pele。
let peleModule = null

// 模块级单例：useCodeBlock / useMarkdown 会各自创建一份 composable，
// 全屏查看器必须共用同一个实例，否则事件回调会绑在上一份缩放状态上。
let fullscreenViewer = null

/**
 * 与 Obsidian 1.15.1 内置的 mermaid 兼容配置保持一致：
 * flowchart / sequence / er 关闭 useMaxWidth（自然尺寸），其余走默认响应式。
 * cScale0-7 / pie1-8 为博客的低饱和马卡龙色阶。
 */
const OBSIDIAN_CONFIG = {
    themeVariables: {
        cScale0: '#e7efe4',
        cScale1: '#f3ecdf',
        cScale2: '#e5eef2',
        cScale3: '#f2e8ed',
        cScale4: '#ece7f2',
        cScale5: '#e9f0ec',
        cScale6: '#f5efe2',
        cScale7: '#e3eeea',
        pie1: '#e7efe4',
        pie2: '#f3ecdf',
        pie3: '#e5eef2',
        pie4: '#f2e8ed',
        pie5: '#ece7f2',
        pie6: '#e9f0ec',
        pie7: '#f5efe2',
        pie8: '#e3eeea'
    },
    flowchart: { useMaxWidth: false },
    sequence: { useMaxWidth: false },
    er: { useMaxWidth: false }
}

/**
 * pele 完全依赖 CSS 变量着色。SVG 克隆到 body 后不再继承文章容器上的
 * --pele-* 变量，必须把解析后的值原样带过去，否则节点会变成黑块。
 */
const PELE_THEME_VARS = [
    '--_bg',
    '--_fg',
    '--_m',
    '--_l',
    '--_s',
    '--_a',
    '--_b',
    '--_c',
    '--_r',
    '--_fm'
]

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value))
}

export function useMermaid() {
    const i18n = useI18nStore()

    /**
     * 动态加载 pele（仅在首次需要时加载）
     * @returns {Promise<boolean>} 是否加载成功
     */
    async function ensurePele() {
        if (peleModule) return true
        try {
            peleModule = await import('pele')
            return true
        } catch (e) {
            console.warn('Pele 加载失败', e)
            return false
        }
    }

    /**
     * 渲染页面中所有未渲染的 Mermaid 图表
     * @param {HTMLElement} rootEl
     */
    async function render(rootEl) {
        if (!rootEl) return
        const loaded = await ensurePele()
        if (!loaded) return

        const nodes = Array.from(rootEl.querySelectorAll('.mermaid-block__diagram:not([data-mermaid-rendered="1"]):not([data-mermaid-rendering="1"])'))
            // 折叠答案里的图表容器宽度为 0，pele 量不到可用宽度、排版会错乱。
            // 先跳过，等答案展开后由 useAnswer 再次触发 render。
            .filter(node => node.getClientRects().length > 0)
        if (!nodes.length) return
        nodes.forEach(node => node.setAttribute('data-mermaid-rendering', '1'))

        // 读取站点注入的图表字体（--font-mermaid），与 Obsidian 的取值方式一致
        let fontFamily
        try {
            fontFamily = getComputedStyle(nodes[0]).getPropertyValue('--font-mermaid').trim() || undefined
        } catch {
            fontFamily = undefined
        }

        // pele 的 mount 同步完成解析与绘制；响应式适配由它按容器宽度自行处理，
        // 解析/渲染错误会以 .pele-error 气泡显示在图位置，不影响同页其它图。
        nodes.forEach(node => {
            const source = node.textContent.trim()
            try {
                peleModule.mount(node, source, {
                    config: OBSIDIAN_CONFIG,
                    fontFamily,
                    zoom: false,
                    onError: (err) => console.warn('Pele render error', err)
                })
                node.setAttribute('data-mermaid-rendered', '1')
            } catch (e) {
                console.warn('Pele render error', e)
            } finally {
                node.removeAttribute('data-mermaid-rendering')
            }
        })
    }

    /**
     * 确保全屏查看器已创建（模块级单例）
     */
    function ensureFullscreenViewer() {
        if (fullscreenViewer) return fullscreenViewer

        // HMR 后 DOM 里可能残留旧查看器，先清掉，避免复用旧事件闭包
        const stale = document.getElementById('mermaid-viewer-overlay')
        if (stale) {
            stale.remove()
            document.body.classList.remove('mermaid-viewer-open')
        }

        const overlay = document.createElement('div')
        overlay.id = 'mermaid-viewer-overlay'
        overlay.className = 'mermaid-viewer-overlay'
        overlay.setAttribute('aria-hidden', 'true')
        overlay.inert = true
        overlay.innerHTML = `
            <div class="mermaid-viewer-stage" role="dialog" aria-modal="true" aria-label="${i18n.get('mermaid_viewer_label')}">
                <div class="mermaid-viewer-content"></div>
                <div class="mermaid-viewer-toolbar" role="toolbar" aria-label="${i18n.get('mermaid_viewer_toolbar')}">
                    <button class="mermaid-viewer-tool" type="button" data-mermaid-viewer-action="zoom-out" aria-label="${i18n.get('mermaid_viewer_zoom_out')}" title="${i18n.get('mermaid_viewer_zoom_out')}">
                        <span class="mermaid-viewer-symbol" aria-hidden="true">−</span>
                    </button>
                    <button class="mermaid-viewer-tool mermaid-viewer-zoom" type="button" data-mermaid-viewer-action="fit" aria-label="${i18n.get('mermaid_viewer_fit')}" title="${i18n.get('mermaid_viewer_fit')}">
                        <span class="mermaid-viewer-zoom-label">100%</span>
                    </button>
                    <button class="mermaid-viewer-tool" type="button" data-mermaid-viewer-action="zoom-in" aria-label="${i18n.get('mermaid_viewer_zoom_in')}" title="${i18n.get('mermaid_viewer_zoom_in')}">
                        <span class="mermaid-viewer-symbol" aria-hidden="true">+</span>
                    </button>
                    <span class="mermaid-viewer-toolbar-divider" aria-hidden="true"></span>
                    <button class="mermaid-viewer-tool" type="button" data-mermaid-viewer-action="fit" aria-label="${i18n.get('mermaid_viewer_fit')}" title="${i18n.get('mermaid_viewer_fit')}">
                        <i class="fas fa-expand" aria-hidden="true"></i>
                        <span class="mermaid-viewer-tool-label">${i18n.get('mermaid_viewer_fit_short')}</span>
                    </button>
                </div>
                <button class="mermaid-viewer-close" type="button" aria-label="${i18n.get('mermaid_viewer_close')}" title="${i18n.get('mermaid_viewer_close')}">
                    <i class="fas fa-times" aria-hidden="true"></i>
                </button>
                <p class="mermaid-viewer-hint">${i18n.get('mermaid_viewer_hint')}</p>
            </div>
        `
        document.body.appendChild(overlay)

        const stageEl = overlay.querySelector('.mermaid-viewer-stage')
        const contentEl = overlay.querySelector('.mermaid-viewer-content')
        const closeBtn = overlay.querySelector('.mermaid-viewer-close')
        const toolbarEl = overlay.querySelector('.mermaid-viewer-toolbar')
        const zoomLabel = overlay.querySelector('.mermaid-viewer-zoom-label')
        const zoomOutBtn = overlay.querySelector('[data-mermaid-viewer-action="zoom-out"]')
        const zoomInBtn = overlay.querySelector('[data-mermaid-viewer-action="zoom-in"]')
        const fitBtns = Array.from(overlay.querySelectorAll('[data-mermaid-viewer-action="fit"]'))
        const fitShortLabel = overlay.querySelector('.mermaid-viewer-tool-label')
        const hintEl = overlay.querySelector('.mermaid-viewer-hint')

        /** 查看器是模块级单例，切换语言后再次打开时刷新文案 */
        function applyLabels() {
            stageEl?.setAttribute('aria-label', i18n.get('mermaid_viewer_label'))
            toolbarEl?.setAttribute('aria-label', i18n.get('mermaid_viewer_toolbar'))
            const setLabel = (el, key) => {
                if (!el) return
                el.setAttribute('aria-label', i18n.get(key))
                el.setAttribute('title', i18n.get(key))
            }
            setLabel(zoomOutBtn, 'mermaid_viewer_zoom_out')
            setLabel(zoomInBtn, 'mermaid_viewer_zoom_in')
            fitBtns.forEach((btn) => setLabel(btn, 'mermaid_viewer_fit'))
            setLabel(closeBtn, 'mermaid_viewer_close')
            if (fitShortLabel) fitShortLabel.textContent = i18n.get('mermaid_viewer_fit_short')
            if (hintEl) hintEl.textContent = i18n.get('mermaid_viewer_hint')
        }

        const zoomState = {
            scale: 1,
            fitScale: 1,
            minScale: 0.06,
            maxScale: 8,
            baseWidth: 0,
            baseHeight: 0,
            tx: 0,
            ty: 0,
            autoFit: true,
            svg: null,
            dragging: false,
            pointerId: null,
            startX: 0,
            startY: 0,
            startTx: 0,
            startTy: 0,
            lastFocused: null
        }

        function applyView() {
            if (!zoomState.svg) return
            const { baseWidth, baseHeight, scale, tx, ty } = zoomState
            zoomState.svg.style.width = baseWidth + 'px'
            zoomState.svg.style.height = baseHeight + 'px'
            contentEl.style.width = baseWidth + 'px'
            contentEl.style.height = baseHeight + 'px'
            contentEl.style.transform = `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(${scale})`
            if (zoomLabel) zoomLabel.textContent = Math.round(scale * 100) + '%'
        }

        /** 计算适配区域：左右留白 + 顶部呼吸区 + 底部工具条空间 */
        function measureViewport() {
            const stageW = stageEl?.clientWidth || window.innerWidth * 0.9
            const stageH = stageEl?.clientHeight || window.innerHeight * 0.9
            return {
                width: Math.max(120, stageW - 96),
                height: Math.max(120, stageH - 158)
            }
        }

        function computeFitScale() {
            if (!zoomState.baseWidth || !zoomState.baseHeight) return 1
            const view = measureViewport()
            return clamp(
                Math.min(view.width / zoomState.baseWidth, view.height / zoomState.baseHeight),
                0.06,
                2.2
            )
        }

        function fitToViewport() {
            if (!zoomState.svg) return
            zoomState.fitScale = computeFitScale()
            zoomState.scale = zoomState.fitScale
            zoomState.tx = 0
            zoomState.ty = 0
            zoomState.autoFit = true
            applyView()
        }

        /** 限制平移范围：图不会彻底拖出视野 */
        function clampPan() {
            const w = zoomState.baseWidth * zoomState.scale
            const h = zoomState.baseHeight * zoomState.scale
            const limitX = Math.max(0, (w - (stageEl?.clientWidth || 0)) / 2) + 72
            const limitY = Math.max(0, (h - (stageEl?.clientHeight || 0)) / 2) + 72
            zoomState.tx = clamp(zoomState.tx, -limitX, limitX)
            zoomState.ty = clamp(zoomState.ty, -limitY, limitY)
        }

        /** 以舞台中心（或指定点）为锚点缩放 */
        function zoomBy(factor, clientX, clientY) {
            if (!zoomState.svg) return
            const next = clamp(zoomState.scale * factor, zoomState.minScale, zoomState.maxScale)
            if (next === zoomState.scale) return

            let cx = 0
            let cy = 0
            if (typeof clientX === 'number' && typeof clientY === 'number' && stageEl) {
                const rect = stageEl.getBoundingClientRect()
                cx = clientX - (rect.left + rect.width / 2)
                cy = clientY - (rect.top + rect.height / 2)
            }

            const k = next / zoomState.scale
            zoomState.tx = cx - k * (cx - zoomState.tx)
            zoomState.ty = cy - k * (cy - zoomState.ty)
            zoomState.scale = next
            zoomState.autoFit = false
            clampPan()
            applyView()
        }

        function resetZoom() {
            zoomState.scale = 1
            zoomState.fitScale = 1
            zoomState.baseWidth = 0
            zoomState.baseHeight = 0
            zoomState.tx = 0
            zoomState.ty = 0
            zoomState.autoFit = true
            zoomState.svg = null
            zoomState.dragging = false
            zoomState.pointerId = null
            if (contentEl) {
                contentEl.style.width = ''
                contentEl.style.height = ''
                contentEl.style.transform = ''
            }
        }

        function close() {
            overlay.classList.remove('is-open')
            overlay.setAttribute('aria-hidden', 'true')
            overlay.inert = true
            document.body.classList.remove('mermaid-viewer-open')
            stageEl?.classList.remove('is-dragging')
            const focused = zoomState.lastFocused
            resetZoom()
            if (contentEl) contentEl.innerHTML = ''
            if (focused && focused.isConnected) {
                focusElement(focused)
            }
        }

        function focusElement(el) {
            try {
                el.focus({ preventScroll: true })
            } catch {
                /* 老浏览器忽略 preventScroll */
            }
        }

        function open(diagramEl) {
            if (!diagramEl) return false

            const svg = diagramEl.querySelector('svg')
            if (!svg || !contentEl) return false

            applyLabels()

            // 取源图基准尺寸：优先 viewBox（pele 在容器里会等比缩小，页面尺寸会偏小），
            // 没有 viewBox 时退回实际渲染尺寸
            const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
            let baseW = 0
            let baseH = 0
            if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
                baseW = vb[2]
                baseH = vb[3]
            }
            if (!baseW || !baseH) {
                const rect = svg.getBoundingClientRect()
                baseW = rect.width
                baseH = rect.height
            }
            if (!baseW || !baseH) return false

            const svgClone = svg.cloneNode(true)
            // 保留主题：把原图解析后的 pele 变量与字体复制到克隆上，
            // 不再粗暴 removeAttribute('style')，否则节点会全部变黑。
            try {
                const computed = getComputedStyle(svg)
                PELE_THEME_VARS.forEach((name) => {
                    const value = computed.getPropertyValue(name).trim()
                    if (value) svgClone.style.setProperty(name, value)
                })
                if (computed.fontFamily) svgClone.style.fontFamily = computed.fontFamily
                if (computed.fontSize) svgClone.style.fontSize = computed.fontSize
                if (computed.color) svgClone.style.color = computed.color
            } catch {
                /* 隐藏容器里取不到计算样式时保留原始 style */
            }

            svgClone.removeAttribute('width')
            svgClone.removeAttribute('height')
            svgClone.setAttribute('focusable', 'false')
            svgClone.style.display = 'block'
            svgClone.style.maxWidth = 'none'
            svgClone.style.maxHeight = 'none'

            contentEl.innerHTML = ''
            contentEl.appendChild(svgClone)

            zoomState.svg = svgClone
            zoomState.baseWidth = baseW
            zoomState.baseHeight = baseH

            zoomState.lastFocused = document.activeElement
            overlay.inert = false
            overlay.classList.add('is-open')
            overlay.setAttribute('aria-hidden', 'false')
            document.body.classList.add('mermaid-viewer-open')
            fitToViewport()

            if (closeBtn) {
                requestAnimationFrame(() => focusElement(closeBtn))
            }
            return true
        }

        // ---- 背景点击关闭 ----
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close()
        })

        if (closeBtn) closeBtn.addEventListener('click', close)

        // ---- 工具条 ----
        if (toolbarEl) {
            toolbarEl.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-mermaid-viewer-action]')
                if (!btn) return
                const action = btn.dataset.mermaidViewerAction
                if (action === 'zoom-in') zoomBy(1.25)
                else if (action === 'zoom-out') zoomBy(1 / 1.25)
                else if (action === 'fit') fitToViewport()
            })
        }

        // ---- 滚轮缩放（以指针位置为锚点） ----
        stageEl?.addEventListener(
            'wheel',
            (e) => {
                if (!overlay.classList.contains('is-open') || !zoomState.svg) return
                e.preventDefault()
                // 鼠标滚轮与触控板的事件密度差异很大，按 delta 连续缩放，避免触控板一格飞出去
                const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
                const factor = clamp(Math.exp(-delta * 0.0015), 0.8, 1.25)
                zoomBy(factor, e.clientX, e.clientY)
            },
            { passive: false }
        )

        // ---- 拖拽平移 ----
        stageEl?.addEventListener('pointerdown', (e) => {
            if (!overlay.classList.contains('is-open') || !zoomState.svg) return
            if (e.pointerType === 'mouse' && e.button !== 0) return
            if (e.target.closest('button')) return

            zoomState.dragging = true
            zoomState.pointerId = e.pointerId
            zoomState.startX = e.clientX
            zoomState.startY = e.clientY
            zoomState.startTx = zoomState.tx
            zoomState.startTy = zoomState.ty
            stageEl.classList.add('is-dragging')
            try {
                stageEl.setPointerCapture(e.pointerId)
            } catch {
                /* 指针捕获失败时仍可拖拽 */
            }
        })

        stageEl?.addEventListener('pointermove', (e) => {
            if (!zoomState.dragging || e.pointerId !== zoomState.pointerId) return
            zoomState.tx = zoomState.startTx + (e.clientX - zoomState.startX)
            zoomState.ty = zoomState.startTy + (e.clientY - zoomState.startY)
            zoomState.autoFit = false
            clampPan()
            applyView()
        })

        function endDrag(e) {
            if (!zoomState.dragging) return
            if (e && e.pointerId !== zoomState.pointerId) return
            zoomState.dragging = false
            zoomState.pointerId = null
            stageEl?.classList.remove('is-dragging')
        }

        stageEl?.addEventListener('pointerup', endDrag)
        stageEl?.addEventListener('pointercancel', endDrag)

        // ---- 双击：适应 / 100% 之间切换 ----
        stageEl?.addEventListener('dblclick', (e) => {
            if (!zoomState.svg || e.target.closest('button')) return
            if (Math.abs(zoomState.scale - zoomState.fitScale) < 0.02) {
                zoomState.scale = clamp(1, zoomState.minScale, zoomState.maxScale)
                zoomState.tx = 0
                zoomState.ty = 0
                zoomState.autoFit = false
                clampPan()
                applyView()
            } else {
                fitToViewport()
            }
        })

        // ---- 键盘 ----
        document.addEventListener('keydown', (e) => {
            if (!overlay.classList.contains('is-open')) return
            if (e.key === 'Escape') {
                e.preventDefault()
                close()
                return
            }
            if (e.key === '+' || e.key === '=') {
                e.preventDefault()
                zoomBy(1.25)
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault()
                zoomBy(1 / 1.25)
            } else if (e.key === '0') {
                e.preventDefault()
                fitToViewport()
            }
        })

        // ---- 窗口尺寸变化 ----
        window.addEventListener('resize', () => {
            if (!overlay.classList.contains('is-open') || !zoomState.svg) return
            zoomState.fitScale = computeFitScale()
            if (zoomState.autoFit) {
                zoomState.scale = zoomState.fitScale
                zoomState.tx = 0
                zoomState.ty = 0
            } else {
                clampPan()
            }
            applyView()
        })

        // 路由变化（浏览器后退等）时收起，避免遮罩残留挡住新页面
        window.addEventListener('hashchange', () => {
            if (overlay.classList.contains('is-open')) close()
        })

        fullscreenViewer = { open, close }
        return fullscreenViewer
    }

    /**
     * 打开全屏查看器
     * @param {HTMLElement} diagramEl - .mermaid-block__diagram 元素
     */
    function openFullscreen(diagramEl) {
        const viewer = ensureFullscreenViewer()
        viewer.open(diagramEl)
    }

    return { render, openFullscreen }
}

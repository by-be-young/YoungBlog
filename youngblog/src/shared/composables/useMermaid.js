/**
 * Mermaid 语法图表渲染（含全屏查看器）
 *
 * 渲染引擎用 pele（npm: pele，MIT）：Obsidian 1.15 起已弃用 mermaid.js，
 * 内置的正是这个引擎来解析 mermaid 语法并自行布局/绘制。
 * 换用同一引擎后，节点尺寸、自环位置、连线形态与 Obsidian 预览一致。
 */

// 模块级缓存：动态导入后各组件共用同一份 pele。
let peleModule = null

/**
 * 与 Obsidian 1.15.1 内置的 mermaid 兼容配置保持一致：
 * flowchart / sequence / er 关闭 useMaxWidth（自然尺寸），其余走默认响应式。
 * cScale0-7 / pie1-8 为博客的低饱和马卡龙色阶。
 */
const OBSIDIAN_CONFIG = {
    startOnLoad: false,
    securityLevel: 'strict',
    themeVariables: {
        fontFamily: 'var(--font-mermaid)',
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

export function useMermaid() {
    let fullscreenViewer = null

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
                node.__peleMounted = peleModule.mount(node, source, {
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
     * 确保全屏查看器已创建
     */
    function ensureFullscreenViewer() {
        if (fullscreenViewer) return fullscreenViewer

        let overlay = document.getElementById('mermaid-viewer-overlay')
        if (!overlay) {
            overlay = document.createElement('div')
            overlay.id = 'mermaid-viewer-overlay'
            overlay.className = 'mermaid-viewer-overlay'
            overlay.setAttribute('aria-hidden', 'true')
            overlay.innerHTML = `
                <div class="mermaid-viewer-stage" role="dialog" aria-modal="true" aria-label="Mermaid 全屏预览">
                    <div class="mermaid-viewer-content"></div>
                </div>
                <div class="mermaid-viewer-toolbar">
                    <button class="mermaid-viewer-close" type="button" aria-label="关闭全屏预览">&times;</button>
                </div>
            `
            document.body.appendChild(overlay)
        }

        // 兼容旧结构：工具条必须在舞台之外，否则会随滚动条一起滚动
        const toolbarEl = overlay.querySelector('.mermaid-viewer-toolbar')
        const stageEl = overlay.querySelector('.mermaid-viewer-stage')
        if (toolbarEl && stageEl && stageEl.contains(toolbarEl)) {
            overlay.appendChild(toolbarEl)
        }

        const contentEl = overlay.querySelector('.mermaid-viewer-content')
        const closeBtn = overlay.querySelector('.mermaid-viewer-close')

        const zoomState = {
            scale: 1,
            minScale: 0.4,
            maxScale: 4,
            baseWidth: 0,
            baseHeight: 0,
            svg: null
        }

        function clamp(value, min, max) {
            return Math.max(min, Math.min(max, value))
        }

        function applyZoom() {
            if (!zoomState.svg || !zoomState.baseWidth || !zoomState.baseHeight) return
            const w = zoomState.baseWidth * zoomState.scale
            const h = zoomState.baseHeight * zoomState.scale
            zoomState.svg.style.width = w + 'px'
            zoomState.svg.style.height = h + 'px'
            zoomState.svg.style.maxWidth = 'none'
            zoomState.svg.style.maxHeight = 'none'
        }

        function resetZoom() {
            zoomState.scale = 1
            zoomState.baseWidth = 0
            zoomState.baseHeight = 0
            zoomState.svg = null
        }

        function close() {
            overlay.classList.remove('is-open')
            overlay.setAttribute('aria-hidden', 'true')
            document.body.classList.remove('mermaid-viewer-open')
            resetZoom()
            if (contentEl) contentEl.innerHTML = ''
        }

        function open(diagramEl) {
            if (!diagramEl) return false

            const svg = diagramEl.querySelector('svg')
            if (!svg || !contentEl) return false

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

            // 初始缩放：尽量铺满可用区域（小图适度放大，大图按比例缩小）
            const stage = overlay.querySelector('.mermaid-viewer-stage')
            const stageStyle = stage ? getComputedStyle(stage) : null
            const padX = stageStyle ? (parseFloat(stageStyle.paddingLeft) || 0) + (parseFloat(stageStyle.paddingRight) || 0) : 0
            const padY = stageStyle ? (parseFloat(stageStyle.paddingTop) || 0) + (parseFloat(stageStyle.paddingBottom) || 0) : 0
            const maxW = Math.max(120, (stage?.clientWidth || window.innerWidth * 0.9) - padX - 8)
            const maxH = Math.max(120, (stage?.clientHeight || window.innerHeight * 0.9) - padY - 8)
            const fitScale = clamp(Math.min(maxW / baseW, maxH / baseH), 0.2, 3)

            contentEl.innerHTML = ''
            const svgClone = svg.cloneNode(true)
            svgClone.removeAttribute('style')
            svgClone.removeAttribute('width')
            svgClone.removeAttribute('height')
            svgClone.style.display = 'block'
            contentEl.appendChild(svgClone)

            zoomState.svg = svgClone
            zoomState.baseWidth = baseW
            zoomState.baseHeight = baseH
            zoomState.scale = fitScale
            applyZoom()

            overlay.classList.add('is-open')
            overlay.setAttribute('aria-hidden', 'false')
            document.body.classList.add('mermaid-viewer-open')
            return true
        }

        // 事件绑定（仅绑定一次）
        if (!overlay.__mermaidViewerBound) {
            overlay.__mermaidViewerBound = true

            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) close()
            })

            if (contentEl) {
                contentEl.addEventListener('wheel', (e) => {
                    if (!overlay.classList.contains('is-open')) return
                    if (!zoomState.svg || !zoomState.baseWidth || !zoomState.baseHeight) return

                    e.preventDefault()
                    const factor = e.deltaY < 0 ? 1.12 : (1 / 1.12)
                    zoomState.scale = clamp(zoomState.scale * factor, zoomState.minScale, zoomState.maxScale)
                    applyZoom()
                }, { passive: false })
            }

            if (closeBtn) {
                closeBtn.addEventListener('click', close)
            }

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && overlay.classList.contains('is-open')) close()
            })
        }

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

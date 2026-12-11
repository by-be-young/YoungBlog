/**
 * Mermaid 图表渲染（含全屏查看器）
 *
 * 使用 npm 安装的 mermaid 包（动态导入），无需全局 script 标签。
 */

// 模块级缓存：多个组件/composable 共用同一份 mermaid 实例与初始化状态，
// 避免折叠答案展开时重复 initialize 打断正在进行的渲染。
let mermaidModule = null
let mermaidInitialized = false

export function useMermaid() {
    let fullscreenViewer = null

    /**
     * 动态加载 mermaid（仅在首次需要时加载）
     * @returns {Promise<boolean>} 是否加载成功
     */
    async function ensureMermaid() {
        if (mermaidModule) return true
        try {
            mermaidModule = await import('mermaid')
            return true
        } catch (e) {
            console.warn('Mermaid 加载失败', e)
            return false
        }
    }

    /**
     * 渲染页面中所有未渲染的 Mermaid 图表
     * @param {HTMLElement} rootEl
     */
    async function render(rootEl) {
        if (!rootEl) return
        const loaded = await ensureMermaid()
        if (!loaded) return

        if (!mermaidInitialized) {
            /**
             * 视觉对齐 Obsidian 的 Mermaid 渲染。
             * 1. 字体跟随站点（Obsidian 注入 --font-mermaid，指向正文字体）；
             * 2. 关掉 flowchart / state / er 等图的 useMaxWidth，
             *    图保持自然像素尺寸，超出容器时横向滚动，而不是整体缩小把文字压糊；
             * 3. 用 base 主题 + 中性配色替代 Mermaid 默认的淡紫 / 紫罗兰，
             *    对齐 Obsidian 预览里「纸底、浅灰边框、深灰文字」的观感。
             */
            mermaidModule.default.initialize({
                startOnLoad: false,
                securityLevel: 'loose',
                theme: 'base',
                themeVariables: {
                    fontFamily: "'仓耳今楷01', 'CangErJinKai01', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif",
                    fontSize: '15px',
                    background: '#fffdfa',
                    primaryColor: '#f7f5ef',
                    primaryTextColor: '#333333',
                    primaryBorderColor: '#c8cfc9',
                    mainBkg: '#f7f5ef',
                    nodeBorder: '#c8cfc9',
                    nodeTextColor: '#333333',
                    lineColor: '#6b6b6b',
                    textColor: '#333333',
                    secondaryColor: '#f4f1e8',
                    tertiaryColor: '#f7f5ef',
                    edgeLabelBackground: '#fffdfa',
                    clusterBkg: '#f9f7f1',
                    clusterBorder: '#d9ddd7',
                    titleColor: '#2f5f4c',
                    // 状态图
                    labelColor: '#333333',
                    altBackground: '#f9f7f1',
                    stateBkg: '#f7f5ef',
                    stateLabelColor: '#333333',
                    compositeBackground: '#f7f5ef',
                    compositeTitleBackground: '#eef1ea',
                    compositeBorder: '#c8cfc9',
                    transitionColor: '#6b6b6b',
                    transitionLabelColor: '#555555',
                    noteBkgColor: '#fdf6e3',
                    noteTextColor: '#3a3a3a',
                    noteBorderColor: '#e3d5b0',
                    // 时序图
                    actorBkg: '#f7f5ef',
                    actorBorder: '#c8cfc9',
                    actorTextColor: '#333333',
                    signalColor: '#6b6b6b',
                    signalTextColor: '#333333',
                    activationBkgColor: '#eef1ea',
                    activationBorderColor: '#c8cfc9',
                    labelBoxBkgColor: '#f7f5ef',
                    labelBoxBorderColor: '#c8cfc9',
                    loopTextColor: '#333333',
                    // 类图
                    classText: '#333333',
                    // 思维导图 / 饼图等按色阶取色，换成站点的低饱和马卡龙色系
                    cScale0: '#e7efe4',
                    cScale1: '#f3ecdf',
                    cScale2: '#e5eef2',
                    cScale3: '#f2e8ed',
                    cScale4: '#ece7f2',
                    cScale5: '#e9f0ec',
                    cScale6: '#f5efe2',
                    cScale7: '#e3eeea'
                },
                flowchart: { useMaxWidth: false },
                sequence: { useMaxWidth: false },
                state: { useMaxWidth: false },
                class: { useMaxWidth: false },
                er: { useMaxWidth: false },
                git: { useMaxWidth: false },
                mindmap: { padding: 12 }
            })
            mermaidInitialized = true
        }

        const nodes = Array.from(rootEl.querySelectorAll('.mermaid-block__diagram:not([data-mermaid-rendered="1"]):not([data-mermaid-rendering="1"])'))
            // 折叠答案里的图表没有布局尺寸，mermaid 计算边线时会得到 NaN，
            // 渲染出 “Syntax error in text”。先跳过，等答案展开后再渲染。
            .filter(node => node.getClientRects().length > 0)
        if (!nodes.length) return
        nodes.forEach(node => node.setAttribute('data-mermaid-rendering', '1'))

        try {
            if (typeof mermaidModule.default.run === 'function') {
                await mermaidModule.default.run({ nodes })
                nodes.forEach(node => {
                    node.setAttribute('data-mermaid-rendered', '1')
                    node.removeAttribute('data-mermaid-rendering')
                })
            } else if (typeof mermaidModule.default.init === 'function') {
                mermaidModule.default.init(undefined, nodes)
                nodes.forEach(node => {
                    node.setAttribute('data-mermaid-rendered', '1')
                    node.removeAttribute('data-mermaid-rendering')
                })
            }
        } catch (e) {
            console.warn('Mermaid render error', e)
            nodes.forEach(node => node.removeAttribute('data-mermaid-rendering'))
        }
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

            // 取源图基准尺寸：优先页面上的实际渲染尺寸，其次 viewBox
            const rect = svg.getBoundingClientRect()
            let baseW = rect.width
            let baseH = rect.height
            if (!baseW || !baseH) {
                const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
                if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
                    baseW = vb[2]
                    baseH = vb[3]
                }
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

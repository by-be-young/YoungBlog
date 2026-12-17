# blog-detail · 文章详情

- 路由：`/blog/:id`（name `BlogDetail`）
- 入口：`BlogDetailView.vue`
- 依赖：`blogStore`、`settingsStore`、`useMarkdown`、`useBlogToc` 等

## 数据加载

```text
id → blogStore.getBlogById → fetch(resolveUrl(blog.contentFile))
   → useMarkdown.renderMarkdown(text, contentFile)
   → BlogContent 真实 DOM 增强
```

`contentFile` 是相对仓库根的路径（`blogs/...`），构建后需存在 `dist/blogs/`。

## 组件

| 组件 | 作用 |
| --- | --- |
| `BlogContent.vue` | 渲染 HTML 并绑定代码块 / Mermaid / 图片 / 习题 / 清单增强 |
| `ArticleActions.vue` | 详情页底部操作：复制链接、复制引用、系统分享与 GitHub Issue 纠错入口 |
| `TOC.vue` | 目录视图：树渲染、滚动高亮、自动居中、进度条、移动端弹层、文内引用拦截与返回 |
| `composables/useBlogToc.js` | 目录数据、章节状态、滚动追踪、跳转栈与短文章布局 |
| `PostNav.vue` | 上一篇 / 下一篇 / 相似文章 |
| `FloatingControls.vue` | 详情页浮动控制（沉浸、字号、导出、文内跳转返回） |
| `ExportModal.vue` | 导出 Markdown / 文本 |
| `DisplayModal.vue` | 字号、行距等阅读参数 |
| `StylusInkLayer.vue` | 触控笔迹层：笔书写、橡皮/撤销/清除，笔迹随滚动，离开页面即清空 |

> `features/about` 复用了 `BlogContent.vue`，以保持与详情页一致的 Markdown 渲染效果。

## 来源、语种与阅读操作

- 详情页头部从 `blogs.json` 读取 `readingTime` 展示阅读时长；`aiAssisted` / `sources` / `verified` 存在时展示低调的来源与核验标注。
- `ArticleActions.vue` 提供复制链接、复制引用（标题 + 作者 + 日期 + 链接）、系统分享（`navigator.share` 可用时）与预填文章信息的 GitHub Issue 纠错入口。

## 设置联动

- `settingsStore.isImmersive` → 宽屏 / 沉浸阅读；沉浸态为会话态，离开详情页即退出，宽屏偏好持久化在 `yb-settings-v1`。
- `exerciseMode` → `.md-task` 的隐藏 / 折叠 / 练习 / 展开。
- `codeMode` → 代码块 `peek` / `collapse` / `expand`。
- 切换由 `useSettings.apply(contentEl)` 落到 DOM。
- 已答错的题目在切换显示模式时保持答案解析展开，避免丢失反馈。

## 习题作答持久化

- 作答状态按 `yb-practice:<blogId>` 写入 `localStorage`，包含每题的选择键与对错；刷新或重新打开文章时自动恢复，答错仍展开答案解析。
- 已作答题目显示「重做本题」，页面顶部显示练习进度与「重置本页练习」（带确认）；重置会清除对应存储与 DOM 状态。
- 题目以渲染顺序作为本地键，插入或删除文章中的习题会导致后续题目的历史记录错位；修改文章题目结构时需知悉这一点。
- 打印时隐藏站点导航、背景与交互控件，强制展开答案与代码块并转为白底黑字（见 `src/assets/styles/global.css` 的 `@media print`）。

## 文内引用与返回

- 正文 `[[#标题]]` 由 `useMarkdown` 渲染为 `<a class="internal-ref" data-section-target>`，
  `href` 指向 `#/blog/:id?section=<headingId>`；裸 `#锚点` 在 Hash 路由下会跳到首页。
- `useBlogToc` 在 `document` 上代理点击：命中 `.article-content a.internal-ref` 时阻止默认跳转，
  调用 `scrollToNode` 平滑定位，并把跳转前的 `scrollY` 压入返回栈。
- 目录点击与内链点击共用同一套跳转栈；右下角 `FloatingControls` 的返回球只在栈非空时出现，
  点击后回到上一处位置。`?section=` 深链定位不产生返回记录。
- 新增文内链接不要手写 `[文字](#锚点)`，规则见 `docs/产品/需求-文内跳转与返回.md`。

## 触控笔迹

`StylusInkLayer.vue` 只响应 `pointerType === 'pen'`：

- 笔按下 / 抬起 / 悬停不触发页面链接与按钮，鼠标与手指不受影响；
- 笔迹以页面坐标保存，画布固定在视口并随滚动重绘；
- 笔画是「钢笔」模型：基准宽 `INK_BASE_WIDTH`（2.65px），按压力与行笔速度实时收放，
  落笔前几个点收锋；线宽按 0.25px 量化并带回差，避免高速行笔被切成一串小段；
- 墨色不透明（`#1e3048`）：半透明墨会在笔画接缝处叠加变深，宽笔看起来像串珠；
- 书写走 `pointerrawupdate` + 合并事件同步落屏，尾段按线宽批量合并成一条路径；
- 悬停拦截只改画布类与 `.navbar` 等元素的行内样式，**不要给 `html` / `body` 加类**：
  这两万多个元素会让一次样式重算花掉 200ms 以上，落笔会明显卡顿；
- 工具栏（画笔 / 橡皮 / 撤销 / 清除 / 保留）只能用鼠标或手指操作；
- 笔迹只存内存，切换文章与离开详情页时清空，不做持久化。

## 修改提示

- 改渲染相关逻辑前先读 `docs/架构/渲染管线.md`。
- 小节标题层级只到 `###`，目录依赖三级结构。
- 移动端改动后运行：

```bash
node scripts/verify-detail-mobile.mjs --id <文章ID>
```

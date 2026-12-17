# not-found

未知路由与无效文章链接的 404 落地页。

## 入口

- 路由：`/404`（`name: 'NotFound'`）与通配路由 `/:pathMatch(.*)*`（`name: 'NotFoundCatchAll'`）。
- 详情页 `BlogDetailView.vue` 在文章 ID 缺失或 `getBlogById` 找不到文章时，跳转到 `NotFound` 并带上 `from=/blog/<id>`。

## 依赖

- `useBlogStore().fetchBlogs()` / `latestBlogs`：展示最近更新的 5 篇文章。
- `useI18nStore`：`not_found_*` 三语键。
- `window.dispatchEvent(new CustomEvent('toggle-search'))`：打开全局搜索面板。

## 关键行为

- 展示请求地址（优先 `route.query.from`，否则 `route.fullPath`），不再静默重定向回首页。
- 提供「返回首页」「搜索文章」「返回上一页」三个操作；无浏览历史时返回首页。
- 复用纸面 + 黄绿主题变量，响应式适配窄屏，动效遵循 `prefers-reduced-motion`。
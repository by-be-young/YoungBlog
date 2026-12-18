# quick-links · 快捷链接

- 路由：`/quick-links`（name `QuickLinks`）
- 入口：`QuickLinksView.vue`
- 数据：`public/data/quick-links.json`

## 数据

```json
{
  "categories": [
    { "key": "friends", "label": "友链", "items": [{ "title": "", "url": "", "image": "" }] }
  ]
}
```

现有分类：`friends`、`Beihang`、`personal`、`Study`、`fun`、`ai`、`opensource`。

## 交互

| 元素 | 作用 |
| --- | --- |
| 分类导航 | 默认展示全部分组，个人链接排在最前，窄屏可横滑或展开 |
| 链接目录 | 支持图片卡片和紧凑列表，可按站名、网址或分组名搜索 |
| 站点操作 | 点击卡片在新标签页打开，复制按钮复制完整网址，星标切换收藏 |
| 我的收藏 | 按网址保存在浏览器本地，存储不可用时退回页面内存 |

请求使用 `cache: 'no-store'`，避免更新友链后仍看到旧数据。

## 修改提示

- 新增分类只需改 JSON，并在 `i18nStore` 中补对应的展示文案（如需）。
- 外链必须带 `rel="noopener noreferrer"`。
- 卡片图片建议使用 WebP 并放在 `public/assets/images/快速链接/`。

# scripts 脚本说明

Node.js 脚本，负责内容索引、构建后处理、本地预览、图片优化与验证。
脚本不在浏览器执行，不参与打包。

## 脚本一览

| 文件 | 命令 | 作用 | 产物 / 副作用 |
| --- | --- | --- | --- |
| `generate.js` | `node scripts/generate.js` | 解析 `blogs/**/*.md`，生成站点数据（含阅读时长、更新时间、摘要、关键词、h1–h2 大纲、语言与可选来源字段） | 写 `public/data/blogs.json`、`series.json`；保证 `background-images.json`、`announcements.json` 存在 |
| `postbuild.js` | `node scripts/postbuild.js` | 把 `blogs/` 复制到 `dist/blogs/` | 写 `dist/blogs/` |
| `generate-discovery.mjs` | `npm run gen:discovery`（构建时自动执行） | 读取 `public/data/site.json` 与文章索引，生成机器可读入口文件 | 写 `dist/sitemap.xml`、`rss.xml`、`robots.txt`、`llms.txt`、`data/article-meta.json` |
| `preview-server.mjs` | `node scripts/preview-server.mjs` | 静态预览：`dist` + 仓库根 | 启动 HTTP 服务（默认 4173） |
| `optimize-images.mjs` | `npm run optimize:images` | 按 `MANIFEST` 生成 WebP 变体 | 在图片旁写 `.webp`，不删原图 |
| `compare-image-quality.mjs` | `npm run check:images` | 对比原图与 WebP 的 PSNR / MAE | 只读，输出指标 |
| `image-info.mjs` | `node scripts/image-info.mjs <文件…>` | 解析 PNG / JPEG 文件头尺寸 | 只读，打印宽高 |
| `verify-detail-mobile.mjs` | `node scripts/verify-detail-mobile.mjs --id <id>` | 注入探针，跑多视口几何断言 | 写临时目录与截图；失败退出码 1 |
| `check-docs.mjs` | `npm run check:docs` | 校验 Markdown 相对链接、`scripts/...` 脚本与 `npm run <name>` 命令引用 | 只读；失败退出码 1 |
| `check-content.mjs` | `npm run check:content` | 校验 `blogs/**/*.md` 的内容规则（frontmatter、标题层级、习题块、引用、资源路径） | 只读；有 error 退出码 1，`--strict` 时 warning 也失败 |
| `check-i18n.mjs` | `npm run check:i18n` | 校验 `src/` 中的硬编码中文与三语词典键 / 占位符一致性（I01–I04） | 只读；有 error 退出码 1，`--strict` 时 warning 也失败 |

## generate.js

```bash
node scripts/generate.js              # 重建索引
node scripts/generate.js "公告正文"    # 追加公告并重建索引
```

- 扫描时**跳过** `blogs/模板/`、`.obsidian/` 与 `blogs/` 根目录下的非 Markdown 文件。
- 自动 ID = `contentFile` 的 FNV-1a 32 位哈希；移动文章会换 ID。
- 日期优先 frontmatter → 旧 `blogs.json` 同路径日期 → 文件 mtime。
- 详细规则见 `docs/参考/数据结构参考.md`。

## generate-discovery.mjs

```bash
npm run gen:discovery                          # 构建后单独重跑
SITE_URL=https://example.com/YoungBlog npm run gen:discovery  # 覆盖站点地址
```

- 读取 `public/data/site.json`（域名、名称、简介、作者、语言、许可）与 `dist/data/blogs.json`（缺失时回退 `public/data/blogs.json`）。
- 输出到 `dist/`：`sitemap.xml`（7 个静态页 + 全部文章 Hash 地址，`lastmod` 取 `updatedAt`）、`rss.xml`（最新 30 篇，描述优先 `summary`）、`robots.txt`（声明 sitemap、许可与 AI 抓取 / 引用说明）、`llms.txt`（站点简介、索引、许可、引用与 AI 使用说明与全部文章清单，描述优先 `summary`，附 Markdown 原文地址）、`data/article-meta.json`（按文章 ID 索引的静态元数据与 Article JSON-LD，含 `license`，`inLanguage` 取 `lang`）。
- 已接入 `npm run build` 与 `npm run build:github`（在 `postbuild.js` 之后执行）；产物仅写入 `dist/`，不提交。
- 站点地址优先取环境变量 `SITE_URL`，否则取 `site.json` 的 `url`。

## preview-server.mjs

```bash
node scripts/preview-server.mjs --port 4173 --root . --dist dist
```

- `/` 取 `dist/index.html`；`/blogs/**` 直接读仓库根的原文件；
- `/assets`、`/data` 走 `dist`。
- 仅用于本地验证，不进入构建产物。

## verify-detail-mobile.mjs

```bash
node scripts/verify-detail-mobile.mjs --id 3796104188 --out .tmp/verify
```

- 复制 `dist` 到临时目录并注入探针脚本；
- 用 Chrome `--dump-dom` 读取运行时几何信息；
- 覆盖手机 / 平板 / 桌面视口，输出截图路径。
- 依赖本机 Chrome，路径可用 `--chrome` 覆盖。

## check-content.mjs

```bash
npm run check:content                        # 全量检查
node scripts/check-content.mjs --strict      # warning 也导致退出码 1
node scripts/check-content.mjs --json        # 输出 JSON
```

- 扫描 `blogs/**/*.md`，跳过 `模板/`、`.obsidian/` 等目录；围栏代码块与行内代码不参与检查。
- 规则见脚本顶部注释 C01–C09（C09 校验 `ai_assisted` 取值与 `verified` 日期格式）；输出 `文件:行号` 与规则号，有 error 时退出码 1。
- 校验逻辑与 `src/shared/composables/useMarkdown.js` 对齐：习题块闭合标记、选项字母、答案字母、标题星标与 `[[#标题]]` 归一化、图片路径解析。
- 规则调整时同步更新本文、`docs/参考/脚本参考.md` 与 `docs/智能协作/内容写作提示词.md` 第 9 节。

## check-i18n.mjs

```bash
npm run check:i18n                        # 全量检查
node scripts/check-i18n.mjs --strict      # warning 也导致退出码 1
node scripts/check-i18n.mjs --json        # 输出 JSON
```

- 扫描 `src/**/*.vue` 与 `src/**/*.js`；剥离 HTML / JS 注释后，检查模板文本节点（I01）、`aria-label` / `aria-description` / `title` / `placeholder` / `alt` 属性（I02）与脚本中的中文（I03）。
- 同时校验 `i18nStore.js` 的 zh / en / ja 键集合与 `{param}` 占位符是否一致（I04）。
- 豁免：行内或上一行写 `i18n-ignore` 的行（如品牌水印、法定备案号、日历本地化格式、数据键）；带 `data-i18n` 的 HTML 模板占位；文件级豁免见脚本 `FILE_IGNORE`。
- 规则见脚本顶部注释；输出 `文件:行号` 与规则号，有 error 时退出码 1。

## 新增脚本约定

- 使用 ESM（`.mjs`）或与现有 `generate.js` / `postbuild.js` 保持一致。
- 路径一律由 `fileURLToPath(import.meta.url)` 推导仓库根，不依赖当前工作目录。
- 写文件前确保父目录存在；不要删除源文件。
- 需要人工判断的操作（覆盖、上传、部署）不要放进脚本。
- 新增脚本后同步本文件、`package.json` 与 `docs/参考/脚本参考.md`。

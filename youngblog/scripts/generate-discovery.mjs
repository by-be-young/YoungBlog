/**
 * 构建期生成机器可读的站点入口文件（M-01）：
 * - dist/sitemap.xml：站点静态页 + 全部文章（Hash 路由地址）
 * - dist/rss.xml：最新 30 篇文章的 RSS 2.0 订阅
 * - dist/robots.txt：允许抓取并声明 sitemap 地址
 * - dist/llms.txt：站点简介、索引与文章清单（含 Markdown 原文地址）
 * - dist/data/article-meta.json：每篇文章的静态元数据（标题、描述、地址、分享图与 Article JSON-LD）
 *
 * 站点名称、简介、域名读取 public/data/site.json；可用环境变量 SITE_URL 覆盖域名，
 * 供 GitHub Pages 子路径等另一套部署地址使用。产物只写入 dist/，不进入源码。
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')
const SITE_FILE = join(ROOT, 'public', 'data', 'site.json')
const DIST_DIR = join(ROOT, 'dist')
const DIST_BLOGS = join(DIST_DIR, 'data', 'blogs.json')
const PUBLIC_BLOGS = join(ROOT, 'public', 'data', 'blogs.json')

const RSS_LIMIT = 30

const STATIC_PAGES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/#/archive', changefreq: 'weekly', priority: '0.8' },
  { path: '/#/categories', changefreq: 'weekly', priority: '0.8' },
  { path: '/#/series', changefreq: 'weekly', priority: '0.8' },
  { path: '/#/quick-links', changefreq: 'monthly', priority: '0.5' },
  { path: '/#/about', changefreq: 'monthly', priority: '0.4' },
  { path: '/#/announcements', changefreq: 'weekly', priority: '0.5' },
]

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function escapeXml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      case "'":
        return '&apos;'
      default:
        return char
    }
  })
}

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function escapeMarkdownText(value) {
  return cleanText(value).replace(/([\\[\]])/g, '\\$1')
}

function encodePath(filePath) {
  return String(filePath || '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

function toRfc822(dateStr) {
  const date = new Date(`${dateStr}T00:00:00+08:00`)
  if (Number.isNaN(date.getTime())) return new Date().toUTCString()
  return date.toUTCString()
}

function sortBlogsByDateDesc(blogs) {
  return [...blogs].sort((a, b) => {
    const da = new Date(a?.date || 0).getTime()
    const db = new Date(b?.date || 0).getTime()
    return db - da
  })
}

function buildSitemap(blogs, siteUrl) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ]

  for (const page of STATIC_PAGES) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(`${siteUrl}${page.path}`)}</loc>`)
    lines.push(`    <changefreq>${page.changefreq}</changefreq>`)
    lines.push(`    <priority>${page.priority}</priority>`)
    lines.push('  </url>')
  }

  for (const blog of blogs) {
    lines.push('  <url>')
    lines.push(`    <loc>${escapeXml(`${siteUrl}/#/blog/${blog.id}`)}</loc>`)
    if (blog.updatedAt || blog.date) {
      lines.push(`    <lastmod>${escapeXml(blog.updatedAt || blog.date)}</lastmod>`)
    }
    lines.push('    <changefreq>monthly</changefreq>')
    lines.push('    <priority>0.7</priority>')
    lines.push('  </url>')
  }

  lines.push('</urlset>', '')
  return lines.join('\n')
}

function buildRss(blogs, siteUrl, site) {
  const sorted = sortBlogsByDateDesc(blogs).slice(0, RSS_LIMIT)
  const latestUpdate = sorted.reduce(
    (latest, blog) => {
      const value = String(blog.updatedAt || blog.date || '')
      return value > latest ? value : latest
    },
    '',
  )
  const lastBuildDate = latestUpdate ? toRfc822(latestUpdate) : new Date().toUTCString()
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(site.name)}</title>`,
    `    <link>${escapeXml(`${siteUrl}/`)}</link>`,
    `    <description>${escapeXml(site.description)}</description>`,
    `    <language>${escapeXml(site.language || 'zh-CN')}</language>`,
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${siteUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
  ]

  for (const blog of sorted) {
    const link = `${siteUrl}/#/blog/${blog.id}`
    lines.push('    <item>')
    lines.push(`      <title>${escapeXml(blog.title)}</title>`)
    lines.push(`      <link>${escapeXml(link)}</link>`)
    lines.push(`      <guid isPermaLink="true">${escapeXml(link)}</guid>`)
    if (blog.date) lines.push(`      <pubDate>${escapeXml(toRfc822(blog.date))}</pubDate>`)
    const description = cleanText(blog.summary) || cleanText(blog.excerpt)
    if (description) lines.push(`      <description>${escapeXml(description)}</description>`)
    for (const tag of Array.isArray(blog.tags) ? blog.tags : []) {
      lines.push(`      <category>${escapeXml(tag)}</category>`)
    }
    lines.push('    </item>')
  }

  lines.push('  </channel>', '</rss>', '')
  return lines.join('\n')
}

function buildRobots(siteUrl, site) {
  const license = cleanText(site?.license) || 'CC BY-NC-SA 4.0'
  const licenseUrl = site?.licenseUrl || 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
  return [
    '# Content license: ' + license + ' (' + licenseUrl + ')',
    '# AI crawlers may index and quote with attribution to ' + siteUrl + '/; commercial use is not permitted.',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
}

function buildLlms(blogs, siteUrl, site) {
  const lines = [
    `# ${cleanText(site.name)}`,
    '',
    `> ${cleanText(site.description)}`,
    '',
    `- 站点：${siteUrl}/`,
    `- 作者：${cleanText(site.author)}`,
    `- 语言：${cleanText(site.language || 'zh-CN')}`,
    `- 文章索引（JSON）：${siteUrl}/data/blogs.json`,
    `- 订阅（RSS）：${siteUrl}/rss.xml`,
    `- 站点地图：${siteUrl}/sitemap.xml`,
    `- Markdown 原文目录：${siteUrl}/blogs/`,
    `- 许可：${cleanText(site.license)}（${site.licenseUrl}）`,
    `- 引用与 AI 使用：可检索、索引与摘要引用，请注明作者「${cleanText(site.author)}」并链接原文；完整转载与二次创作遵循 ${cleanText(site.license)}，禁止商业使用。`,
  ]

  const groups = new Map()
  for (const blog of blogs) {
    const key = cleanText(blog.category) || '文章'
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(blog)
  }

  for (const [category, items] of groups) {
    lines.push('', `## ${category}`, '')
    for (const blog of items) {
      const title = escapeMarkdownText(blog.title)
      const articleLink = `${siteUrl}/#/blog/${blog.id}`
      const rawPath = encodePath(blog.contentFile)
      const rawSuffix = rawPath ? `（[Markdown 原文](${siteUrl}/${rawPath})）` : ''
      const excerpt = cleanText(blog.summary) || cleanText(blog.excerpt)
      const desc = excerpt ? `: ${escapeMarkdownText(excerpt)}` : ''
      lines.push(`- [${title}](${articleLink})${desc}${rawSuffix}`)
    }
  }

  lines.push('')
  return lines.join('\n')
}

function toIsoDateTime(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00+08:00` : text
}

function buildArticleMeta(blogs, siteUrl, site) {
  const defaultImage = `${siteUrl}/assets/images/blog_bg.webp`
  const author = site.author || site.name
  const map = {}

  for (const blog of blogs) {
    const url = `${siteUrl}/#/blog/${blog.id}`
    const imagePath = String(blog.image || 'assets/images/blog_bg.webp').replace(/^\/+/, '')
    const image = imagePath ? `${siteUrl}/${imagePath}` : defaultImage
    const description = cleanText(blog.summary) || cleanText(blog.excerpt) || cleanText(site.description)
    const published = toIsoDateTime(blog.date)
    const modified = toIsoDateTime(blog.updatedAt || blog.lastEditedDate || blog.date) || published
    const tags = Array.isArray(blog.tags) ? blog.tags.filter(Boolean) : []
    const keywords = Array.isArray(blog.keywords) && blog.keywords.length
      ? blog.keywords
      : tags
    const lang = blog.lang || site.language || 'zh-CN'
    const locale = lang === 'en' ? 'en_US' : lang === 'ja' ? 'ja_JP' : 'zh_CN'
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: cleanText(blog.title),
      description,
      image: [image],
      datePublished: published,
      dateModified: modified,
      author: { '@type': 'Person', name: author },
      publisher: { '@type': 'Person', name: site.name },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
      inLanguage: lang,
      license: site.licenseUrl || '',
      isAccessibleForFree: true,
    }
    if (keywords.length) jsonLd.keywords = keywords.join(', ')
    if (blog.category) jsonLd.articleSection = blog.category
    if (blog.series) jsonLd.isPartOf = { '@type': 'CreativeWorkSeries', name: blog.series }
    if (Number.isFinite(Number(blog.wordCount))) jsonLd.wordCount = Number(blog.wordCount)

    map[String(blog.id)] = {
      id: blog.id,
      title: cleanText(blog.title),
      description,
      url,
      siteName: site.name,
      author,
      locale,
      image,
      type: 'article',
      publishedTime: published,
      modifiedTime: modified,
      section: blog.category || '',
      tags,
      jsonLd,
    }
  }

  return `${JSON.stringify(map, null, 2)}\n`
}

function main() {
  const siteFile = existsSync(SITE_FILE) ? SITE_FILE : null
  if (!siteFile) {
    console.error(`[discovery] 缺少站点配置: ${SITE_FILE}`)
    process.exitCode = 1
    return
  }

  const site = readJson(siteFile)
  const rawSiteUrl = process.env.SITE_URL || site.url || ''
  const siteUrl = String(rawSiteUrl).trim().replace(/\/+$/, '')
  if (!/^https?:\/\/[^/]+/i.test(siteUrl)) {
    console.error(`[discovery] 站点地址无效: ${rawSiteUrl || '(空)'}`)
    process.exitCode = 1
    return
  }

  const blogsFile = existsSync(DIST_BLOGS) ? DIST_BLOGS : PUBLIC_BLOGS
  if (!existsSync(blogsFile)) {
    console.error(`[discovery] 缺少文章索引: ${blogsFile}`)
    process.exitCode = 1
    return
  }

  const blogs = readJson(blogsFile)
  if (!Array.isArray(blogs)) {
    console.error(`[discovery] 文章索引格式错误: ${blogsFile}`)
    process.exitCode = 1
    return
  }

  mkdirSync(DIST_DIR, { recursive: true })
  const outputs = [
    ['sitemap.xml', buildSitemap(blogs, siteUrl)],
    ['rss.xml', buildRss(blogs, siteUrl, site)],
    ['robots.txt', buildRobots(siteUrl, site)],
    ['llms.txt', buildLlms(blogs, siteUrl, site)],
    [join('data', 'article-meta.json'), buildArticleMeta(blogs, siteUrl, site)],
  ]

  for (const [name, content] of outputs) {
    const target = join(DIST_DIR, name)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content, 'utf8')
    if (!existsSync(target) || statSync(target).size === 0) {
      console.error(`[discovery] 产物写入失败: ${target}`)
      process.exitCode = 1
      return
    }
  }

  console.log(`[discovery] 站点地址: ${siteUrl}`)
  console.log(
    `[discovery] 已生成 sitemap.xml、rss.xml、robots.txt、llms.txt、data/article-meta.json（文章 ${blogs.length} 篇）`
  )
}

main()
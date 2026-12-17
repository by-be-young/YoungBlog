import { resolveUrl } from '@/shared/utils/url'

const DEFAULT_IMAGE_PATH = '/assets/images/blog_bg.webp'
const LICENSE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/'
const JSONLD_ID = 'page-jsonld'

const OG_LOCALE_MAP = {
  zh: 'zh_CN',
  en: 'en_US',
  ja: 'ja_JP',
}

/**
 * 把站内语言代码映射为 Open Graph 使用的 locale。
 * @param {string} lang
 * @returns {string}
 */
export function toOgLocale(lang) {
  return OG_LOCALE_MAP[lang] || OG_LOCALE_MAP.zh
}

/**
 * 站内资源路径转绝对地址；已是 http(s) 链接时原样返回。
 * @param {string} path
 * @returns {string}
 */
export function toAbsoluteUrl(path) {
  const value = String(path || '').trim()
  if (/^https?:\/\//i.test(value)) return value
  const normalized = value.startsWith('/') ? value : `/${value}`
  const resolved = resolveUrl(normalized || DEFAULT_IMAGE_PATH)
  if (typeof window === 'undefined') return resolved
  return new URL(resolved, window.location.origin).href
}

/**
 * 当前部署下的 Hash 路由绝对地址。
 * @param {string} path 例如 `/`、`/blog/123`
 * @returns {string}
 */
export function currentPageUrl(path = '/') {
  if (typeof window === 'undefined') return ''
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${window.location.origin}${window.location.pathname}#${normalized}`
}

function siteRootUrl() {
  if (typeof window === 'undefined') return ''
  return `${window.location.origin}${window.location.pathname}`
}

function toIsoDateTime(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00+08:00` : text
}

function setMeta(attr, key, content) {
  if (typeof document === 'undefined') return
  const head = document.head
  if (!head) return
  let el = head.querySelector(`meta[${attr}="${key}"]`)
  if (!content) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    head.appendChild(el)
  }
  el.setAttribute('content', String(content))
}

function removeMetaList(attr, key) {
  if (typeof document === 'undefined') return
  const head = document.head
  if (!head) return
  head.querySelectorAll(`meta[${attr}="${key}"]`).forEach((el) => el.remove())
}

function setMetaList(attr, key, values) {
  removeMetaList(attr, key)
  if (typeof document === 'undefined') return
  const head = document.head
  if (!head) return
  const list = Array.isArray(values) ? values.filter(Boolean) : []
  list.forEach((value) => {
    const el = document.createElement('meta')
    el.setAttribute(attr, key)
    el.setAttribute('content', String(value))
    head.appendChild(el)
  })
}

function setCanonical(href) {
  if (typeof document === 'undefined') return
  const head = document.head
  if (!head) return
  let el = head.querySelector('link[rel="canonical"]')
  if (!href) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    head.appendChild(el)
  }
  el.setAttribute('href', href)
}

function setJsonLd(data) {
  if (typeof document === 'undefined') return
  const head = document.head
  if (!head) return
  const existing = document.getElementById(JSONLD_ID)
  if (!data) {
    if (existing) existing.remove()
    return
  }
  const script = existing || document.createElement('script')
  script.id = JSONLD_ID
  script.type = 'application/ld+json'
  // 避免标题等文本中出现 </script> 时提前闭合脚本
  script.textContent = JSON.stringify(data).replace(/<\/script/gi, '<\\/script')
  if (!existing) head.appendChild(script)
}

function clearArticleMeta() {
  setMeta('property', 'article:published_time', '')
  setMeta('property', 'article:modified_time', '')
  setMeta('property', 'article:section', '')
  removeMetaList('property', 'article:tag')
}

/**
 * 写入站点 / 文章页共享的 head 元数据。
 * @param {object} options
 * @param {string} options.title
 * @param {string} options.description
 * @param {string} options.url
 * @param {string} options.siteName
 * @param {string} options.author
 * @param {string} options.locale
 * @param {string} options.image
 * @param {string} [options.type]
 * @param {string} [options.publishedTime]
 * @param {string} [options.modifiedTime]
 * @param {string} [options.section]
 * @param {string[]} [options.tags]
 * @param {object|null} [options.jsonLd]
 * @param {boolean} [options.noindex]
 */
function applyPageMeta(options) {
  if (typeof document === 'undefined') return
  const {
    title,
    description,
    url,
    siteName,
    author,
    locale,
    image,
    type = 'website',
    publishedTime = '',
    modifiedTime = '',
    section = '',
    tags = [],
    jsonLd = null,
    noindex = false,
  } = options || {}

  if (title) document.title = title
  setMeta('name', 'description', description)
  setMeta('name', 'author', author)
  setMeta('name', 'robots', noindex ? 'noindex, follow' : '')
  setCanonical(url)

  setMeta('property', 'og:type', type)
  setMeta('property', 'og:site_name', siteName)
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:image', image)
  setMeta('property', 'og:locale', locale)

  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setMeta('name', 'twitter:image', image)

  clearArticleMeta()
  if (publishedTime) {
    setMeta('property', 'article:published_time', publishedTime)
  }
  if (modifiedTime) {
    setMeta('property', 'article:modified_time', modifiedTime)
  }
  if (section) {
    setMeta('property', 'article:section', section)
  }
  if (tags.length) {
    setMetaList('property', 'article:tag', tags)
  }
  setJsonLd(jsonLd)
}

/**
 * 普通页面（首页、归档、关于、404 等）的站点级元数据。
 */
export function applySitePageMeta(options) {
  const {
    title = 'YoungBlog',
    description = '',
    url = currentPageUrl('/'),
    siteName = 'YoungBlog',
    author = '',
    locale = 'zh_CN',
    image = toAbsoluteUrl(DEFAULT_IMAGE_PATH),
    noindex = false,
  } = options || {}

  const jsonLd = noindex
    ? null
    : {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: siteName,
        description,
        url: siteRootUrl() || url,
        inLanguage: 'zh-CN',
      }

  applyPageMeta({
    title,
    description,
    url,
    siteName,
    author,
    locale,
    image,
    type: 'website',
    jsonLd,
    noindex,
  })
}

/**
 * 文章详情页元数据与 Article 结构化数据。
 */
export function applyArticleMeta(blog, options = {}) {
  if (!blog) return
  const {
    title = '',
    description = '',
    siteName = 'YoungBlog',
    author = '',
    locale = 'zh_CN',
    fallbackDescription = '',
  } = options

  const url = currentPageUrl(`/blog/${blog.id}`)
  const image = toAbsoluteUrl(blog.image || DEFAULT_IMAGE_PATH)
  const desc = description || blog.summary || blog.excerpt || fallbackDescription || ''
  const published = toIsoDateTime(blog.date)
  const modified = toIsoDateTime(blog.updatedAt || blog.lastEditedDate || blog.date)
  const tags = Array.isArray(blog.tags) ? blog.tags.filter(Boolean) : []

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: blog.title || title,
    description: desc,
    image: [image],
    datePublished: published,
    dateModified: modified || published,
    author: { '@type': 'Person', name: author || siteName },
    publisher: { '@type': 'Person', name: siteName },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    url,
    inLanguage: blog.lang || 'zh-CN',
    license: LICENSE_URL,
    isAccessibleForFree: true,
  }
  if (tags.length) jsonLd.keywords = tags.join(', ')
  if (blog.category) jsonLd.articleSection = blog.category
  if (blog.series) jsonLd.isPartOf = { '@type': 'CreativeWorkSeries', name: blog.series }
  if (Number.isFinite(Number(blog.wordCount))) jsonLd.wordCount = Number(blog.wordCount)

  applyPageMeta({
    title,
    description: desc,
    url,
    siteName,
    author,
    locale,
    image,
    type: 'article',
    publishedTime: published,
    modifiedTime: modified || published,
    section: blog.category || '',
    tags,
    jsonLd,
  })
}
<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="search-panel"
      :class="isDetailPage ? 'finder-root' : 'atlas-root'"
      @click="handleBackdropClick"
    >
      <!-- ==================== 站内检索：检索图鉴 ==================== -->
      <section v-if="!isDetailPage" class="atlas" role="dialog" aria-label="site-search">
        <header class="atlas-head">
          <div class="atlas-identity">
            <span class="atlas-mark" aria-hidden="true">
              <i class="fas fa-magnifying-glass"></i>
            </span>
            <span class="atlas-copy">
              <span class="atlas-kicker">SEARCH ATLAS <i>·</i> {{ i18n.currentTranslations.search_atlas_kicker }}</span>
              <span class="atlas-name">{{ i18n.currentTranslations.search }}</span>
            </span>
          </div>

          <div class="atlas-readout">
            <span class="readout-label">{{ keyword ? 'QUERY' : 'STATUS' }}</span>
            <span class="readout-value" :title="keyword">{{ keyword || 'STANDBY' }}</span>
          </div>

          <div class="atlas-hints" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> MOVE</span>
            <span><kbd>↵</kbd> OPEN</span>
            <span><kbd>ESC</kbd> CLOSE</span>
          </div>

          <button class="atlas-close" type="button" @click="closeSearch">
            <span class="sr-only">{{ i18n.currentTranslations.search_close }}</span>
          </button>
        </header>

        <div class="atlas-body">
          <aside class="atlas-rail">
            <section class="rail-hits">
              <span class="rail-label">HITS</span>
              <span class="rail-number">{{ hitNumber }}</span>
              <span class="rail-sub">{{ keyword ? countText : 'STANDBY' }}</span>
            </section>

            <section class="rail-scope">
              <span class="rail-label">SCOPE</span>
              <label class="scope-switch">
                <input type="checkbox" v-model="includeBody" @change="onSearch" />
                <span class="scope-track" aria-hidden="true"><i></i></span>
                <span class="scope-name">{{ i18n.currentTranslations.search_include_body }}</span>
              </label>
            </section>

            <section v-if="tagIndex.length" class="rail-tags">
              <span class="rail-label">TAG INDEX</span>
              <div class="rail-tag-list">
                <button
                  v-for="item in tagIndex"
                  :key="item.tag"
                  class="rail-tag"
                  type="button"
                  @click="applyTerm(item.tag)"
                >
                  <span>#</span>{{ item.tag }}<em>{{ item.count }}</em>
                </button>
              </div>
            </section>

            <section class="rail-keys">
              <span class="rail-label">KEYS</span>
              <ul>
                <li><kbd>↑</kbd><kbd>↓</kbd><span>MOVE</span></li>
                <li><kbd>↵</kbd><span>OPEN</span></li>
                <li><kbd>ESC</kbd><span>CLOSE</span></li>
              </ul>
            </section>

            <div class="rail-ruler" aria-hidden="true">
              <span v-for="n in 9" :key="n"></span>
            </div>
          </aside>

          <main class="atlas-main">
            <div class="query-block" :class="{ 'has-query': !!keyword }">
              <div class="query-meta">
                <span class="query-serial">01</span>
                <span class="query-label">QUERY</span>
                <span class="query-mode">{{ includeBody ? 'FULL TEXT' : 'META' }}</span>
              </div>
              <div class="query-field">
                <input
                  ref="inputRef"
                  type="search"
                  :placeholder="i18n.currentTranslations.search_placeholder"
                  v-model="keyword"
                  @input="onSearch"
                  @keydown.enter.prevent="handleEnter"
                  :aria-label="i18n.currentTranslations.search_input_label"
                />
                <button
                  v-if="keyword"
                  class="query-clear"
                  type="button"
                  :aria-label="i18n.currentTranslations.search_clear_label"
                  @click.stop="clearKeyword"
                >
                  <i class="fas fa-xmark"></i>
                </button>
              </div>
              <span class="query-rule" aria-hidden="true"><i></i></span>
            </div>

            <div ref="resultsRef" class="atlas-results" @scroll="onResultsScroll">
              <div v-if="!keyword" class="atlas-idle">
                <span class="idle-serial">00 / 00</span>
                <p class="idle-kicker">INDEX<br />WAITING</p>
                <p class="idle-copy">{{ i18n.currentTranslations.search_idle_hint }}</p>
                <div v-if="recentSearches.length" class="idle-recent">
                  <span class="idle-recent-label">RECENT</span>
                  <div class="idle-recent-list">
                    <button
                      v-for="term in recentSearches"
                      :key="term"
                      type="button"
                      @click="applyTerm(term)"
                    >
                      {{ term }}
                    </button>
                  </div>
                </div>
                <span class="idle-glyph" aria-hidden="true">
                  <i class="fas fa-magnifying-glass"></i>
                </span>
              </div>

              <div v-else-if="isLoading" class="atlas-loading">
                <span class="loading-bars" aria-hidden="true"><i></i><i></i><i></i></span>
                <span>{{ i18n.currentTranslations.search_body_loading }}</span>
              </div>

              <div v-else-if="!results.length" class="atlas-none">
                <span class="none-mark" aria-hidden="true">∅</span>
                <p>{{ i18n.currentTranslations.search_no_results }}</p>
                <span class="none-sub">TRY ANOTHER WORD</span>
              </div>

              <div v-else class="result-wall">
                <article
                  v-for="(result, index) in results"
                  :key="result.blog?.id ?? index"
                  class="atlas-card"
                  :class="{ 'is-active': index === activeIndex }"
                  :style="{ '--i': Math.min(index, 8) }"
                  role="button"
                  tabindex="0"
                  @click="onResultClick(result)"
                  @mouseenter="activeIndex = index"
                  @focus="activeIndex = index"
                  @keydown.enter.prevent="onResultClick(result)"
                  @keydown.space.prevent="onResultClick(result)"
                >
                  <span class="card-watermark" aria-hidden="true">{{ formatIndex(index) }}</span>
                  <div class="card-top">
                    <span class="card-serial">{{ formatIndex(index) }}</span>
                    <span v-if="result.blog?.type" class="card-type">{{ result.blog.type }}</span>
                    <span class="card-arrow" aria-hidden="true"><i class="fas fa-arrow-right"></i></span>
                  </div>
                  <h3 class="card-title" v-html="highlightText(result.blog?.title, keyword)"></h3>
                  <p class="card-excerpt" v-html="highlightText(result.blog?.excerpt || '', keyword)"></p>
                  <div class="card-meta">
                    <span v-if="result.blog?.category" class="card-category">{{ result.blog.category }}</span>
                    <span v-if="result.blog?.date" class="card-date">{{ result.blog.date }}</span>
                  </div>
                  <div v-if="result.blog?.tags?.length" class="card-tags">
                    <span
                      v-for="tag in result.blog.tags"
                      :key="tag"
                      class="card-tag"
                      v-html="highlightText(tag, keyword)"
                    ></span>
                  </div>
                </article>
              </div>
            </div>

            <footer class="atlas-foot">
              <span class="foot-count">{{ keyword ? countText : '00 / 00' }}</span>
              <span class="foot-track" aria-hidden="true"><i :style="{ width: `${scrollProgress}%` }"></i></span>
              <span class="foot-hint">SCROLL</span>
            </footer>
          </main>

          <aside class="atlas-side">
            <section v-if="seriesIndex.length" class="side-series">
              <span class="side-label">SERIES</span>
              <div class="side-list">
                <button
                  v-for="item in seriesIndex"
                  :key="item.series"
                  type="button"
                  @click="applyTerm(item.series)"
                >
                  <span>{{ item.series }}</span><em>{{ item.count }}</em>
                </button>
              </div>
            </section>

            <section class="side-mode">
              <span class="side-label">MODE</span>
              <p>{{ includeBody ? 'FULL TEXT' : 'META' }}</p>
              <span class="side-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            </section>

            <span class="side-mark" aria-hidden="true">A—Z</span>
          </aside>
        </div>
      </section>

      <!-- ==================== 篇内检索：页边定位抽屉 ==================== -->
      <section v-else class="finder" role="dialog" aria-label="article-search">
        <header class="finder-head">
          <div class="finder-copy">
            <span class="finder-kicker">IN ARTICLE</span>
            <span class="finder-title">{{ i18n.currentTranslations.search }}</span>
          </div>
          <div class="finder-count">
            <span class="finder-number">{{ hitNumber }}</span>
            <span class="finder-unit">HITS</span>
          </div>
          <button class="finder-close" type="button" @click="closeSearch">
            <span class="sr-only">{{ i18n.currentTranslations.search_close }}</span>
          </button>
        </header>

        <div class="finder-query" :class="{ 'has-query': !!keyword }">
          <input
            ref="inputRef"
            type="search"
            :placeholder="i18n.currentTranslations.search_article_placeholder"
            v-model="keyword"
            @input="onSearch"
            @keydown.enter.prevent="handleEnter"
            :aria-label="i18n.currentTranslations.search_input_label"
          />
          <button
            v-if="keyword"
            class="finder-clear"
            type="button"
            :aria-label="i18n.currentTranslations.search_clear_label"
            @click.stop="clearKeyword"
          >
            <i class="fas fa-xmark"></i>
          </button>
          <span class="finder-rule" aria-hidden="true"><i></i></span>
        </div>

        <div v-if="results.length" class="hit-map">
          <span class="hit-map-label">HIT MAP</span>
          <div class="hit-ticks">
            <button
              v-for="(result, index) in results"
              :key="result.index"
              type="button"
              class="hit-tick"
              :class="{ 'is-active': index === activeIndex }"
              :style="{ '--h': `${16 + ((index * 7) % 22)}px` }"
              :title="result.h1 || result.h2 || ''"
              :aria-label="i18n.currentTranslations.search_hit_label.replace('{n}', String(index + 1))"
              @click="selectHit(result, index)"
            ></button>
          </div>
        </div>

        <div ref="resultsRef" class="finder-results" @scroll="onResultsScroll">
          <div v-if="!keyword" class="finder-idle">
            <span class="finder-idle-num">00</span>
            <p>{{ i18n.currentTranslations.search_article_idle }}</p>
          </div>

          <div v-else-if="isLoading" class="finder-loading">
            <span class="loading-bars" aria-hidden="true"><i></i><i></i><i></i></span>
            <span>{{ i18n.currentTranslations.search_body_loading }}</span>
          </div>

          <div v-else-if="!results.length" class="finder-none">
            <span class="none-mark" aria-hidden="true">∅</span>
            <p>{{ i18n.currentTranslations.search_article_no_results }}</p>
          </div>

          <div v-else class="locator-list">
            <article
              v-for="(result, index) in results"
              :key="result.index"
              class="locator-row"
              :class="{ 'is-active': index === activeIndex }"
              :style="{ '--i': Math.min(index, 8) }"
              role="button"
              tabindex="0"
              @click="onResultClick(result)"
              @mouseenter="activeIndex = index"
              @focus="activeIndex = index"
              @keydown.enter.prevent="onResultClick(result)"
              @keydown.space.prevent="onResultClick(result)"
            >
              <span class="locator-serial">{{ formatIndex(index) }}</span>
              <div class="locator-copy">
                <span v-if="result.h1" class="locator-h1" :title="result.h1">{{ result.h1 }}</span>
                <span v-if="result.h2" class="locator-h2" :title="result.h2">{{ result.h2 }}</span>
                <p class="locator-text" v-html="result.snippet"></p>
              </div>
            </article>
          </div>
        </div>

        <footer class="finder-foot">
          <span class="finder-foot-label">LOCATE</span>
          <span class="finder-foot-count">{{ keyword ? countText : '—' }}</span>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { useBlogStore } from '@/shared/stores/blogStore'
import { resolveUrl } from '@/shared/utils/url'

const router = useRouter()
const route = useRoute()
const i18n = useI18nStore()
const blogStore = useBlogStore()

const isOpen = ref(false)
const keyword = ref('')
const includeBody = ref(false)
const isLoading = ref(false)
const results = ref([])
const inputRef = ref(null)
const resultsRef = ref(null)
const activeIndex = ref(-1)
const scrollProgress = ref(0)
const recentSearches = ref([])
const RECENT_KEY = 'youngblog-search-recent-v1'

const isDetailPage = computed(() => route.name === 'BlogDetail')

const hitNumber = computed(() => String(results.value.length).padStart(2, '0'))
const countText = computed(() =>
  i18n.currentTranslations.search_results_count.replace('{n}', String(results.value.length))
)

/** 高频标签索引：把全站标签按文章数排序，作为左栏快速检索入口 */
const tagIndex = computed(() => {
  const map = new Map()
  for (const blog of blogStore.blogs || []) {
    for (const tag of blog.tags || []) {
      map.set(tag, (map.get(tag) || 0) + 1)
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }))
})

/** 系列索引：系列本身参与站内检索，可以直接当作关键词 */
const seriesIndex = computed(() => {
  const map = new Map()
  for (const blog of blogStore.blogs || []) {
    if (!blog.series) continue
    map.set(blog.series, (map.get(blog.series) || 0) + 1)
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([series, count]) => ({ series, count }))
})

const formatIndex = (index) => String(index + 1).padStart(2, '0')

/* ==================== 最近检索 / 快捷检索 ==================== */

const loadRecentSearches = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    if (Array.isArray(parsed)) {
      recentSearches.value = parsed.filter((item) => typeof item === 'string').slice(0, 5)
    }
  } catch {
    // 本地存储不可用时静默跳过
  }
}

const rememberRecent = (term) => {
  const q = String(term || '').trim()
  if (!q) return
  const next = [q, ...recentSearches.value.filter((item) => item !== q)].slice(0, 5)
  recentSearches.value = next
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    // 忽略隐私模式或配额错误
  }
}

const applyTerm = (term) => {
  keyword.value = String(term || '')
  onSearch()
  nextTick(() => inputRef.value?.focus())
}

/* ==================== 键盘与滚动 ==================== */

const ensureActiveVisible = () => {
  nextTick(() => {
    resultsRef.value?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
}

const moveActive = (step) => {
  if (!results.value.length) return
  const total = results.value.length
  const current = activeIndex.value < 0 ? (step > 0 ? -1 : 0) : activeIndex.value
  activeIndex.value = (current + step + total) % total
  ensureActiveVisible()
}

const handleEnter = () => {
  if (activeIndex.value >= 0 && results.value[activeIndex.value]) {
    onResultClick(results.value[activeIndex.value])
    return
  }
  onSearch()
}

const selectHit = (result, index) => {
  activeIndex.value = index
  onResultClick(result)
}

const onResultsScroll = (event) => {
  const el = event.currentTarget
  const max = el.scrollHeight - el.clientHeight
  scrollProgress.value = max <= 0 ? 100 : Math.round((el.scrollTop / max) * 100)
}

watch(results, () => {
  activeIndex.value = -1
  scrollProgress.value = 0
  nextTick(() => {
    if (resultsRef.value) resultsRef.value.scrollTop = 0
  })
})

// 打开搜索
const openSearch = () => {
  isOpen.value = true
  // 详情页为「篇内搜索」页边抽屉，保留页面滚动（点击结果需要滚动定位）
  if (!isDetailPage.value) {
    document.body.classList.add('search-modal-open')
  }
  nextTick(() => {
    inputRef.value?.focus()
  })
}

// 关闭搜索
const closeSearch = () => {
  if (keyword.value.trim()) rememberRecent(keyword.value)
  isOpen.value = false
  document.body.classList.remove('search-modal-open')
  keyword.value = ''
  results.value = []
}

// 清空输入，保留面板与焦点
const clearKeyword = () => {
  keyword.value = ''
  results.value = []
  inputRef.value?.focus()
}

// 点击背景关闭
const handleBackdropClick = (e) => {
  if (e.target === e.currentTarget && !isDetailPage.value) {
    closeSearch()
  }
}

// 执行搜索
const onSearch = async () => {
  const q = keyword.value.trim()
  if (!q) {
    results.value = []
    return
  }

  // 详情页：仅搜索当前文章内容，不检索其它博客
  if (isDetailPage.value) {
    results.value = searchInArticle(q)
    return
  }

  isLoading.value = true

  try {
    const blogs = blogStore.blogs
    const matches = []

    for (const blog of blogs) {
      let score = 0
      const title = (blog.title || '').toLowerCase()
      const excerpt = (blog.excerpt || '').toLowerCase()
      const tags = (blog.tags || []).join(' ').toLowerCase()
      const series = (blog.series || '').toLowerCase()

      if (title.includes(q)) score += 10
      if (excerpt.includes(q)) score += 6
      if (tags.includes(q)) score += 8
      if (series.includes(q)) score += 12

      // 正文搜索
      if (includeBody.value && blog.contentFile) {
        try {
          const res = await fetch(resolveUrl(blog.contentFile))
          const text = await res.text()
          if (text.toLowerCase().includes(q)) score += 5
        } catch {
          // 忽略加载错误
        }
      }

      if (score > 0) {
        matches.push({ blog, score })
      }
    }

    matches.sort((a, b) => b.score - a.score)
    results.value = matches
  } catch (e) {
    console.error('[Search] 搜索失败:', e)
  } finally {
    isLoading.value = false
  }
}

/* ==================== 详情页：篇内搜索 ==================== */

/** 参与搜索的块级元素（只取最内层，避免父子重复命中） */
const ARTICLE_BLOCK_SELECTOR = 'h1, h2, h3, h4, p, li, td, th, pre'

function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  return String(value).replace(/[&<>"']/g, ch => map[ch])
}

/** 把命中的关键词包成 <mark>（用于站内搜索结果的标题、摘要与标签） */
function highlightText(text, query) {
  const raw = String(text ?? '')
  const q = String(query || '').trim()
  if (!q) return escapeHtml(raw)
  const lowerRaw = raw.toLowerCase()
  const lowerQ = q.toLowerCase()
  let out = ''
  let from = 0
  let at = lowerRaw.indexOf(lowerQ)
  while (at >= 0) {
    out += escapeHtml(raw.slice(from, at))
    out += `<mark class="match-highlight">${escapeHtml(raw.slice(at, at + q.length))}</mark>`
    from = at + q.length
    at = lowerRaw.indexOf(lowerQ, from)
  }
  return out + escapeHtml(raw.slice(from))
}

/** 生成带关键词高亮的摘要（截取命中位置前后的上下文） */
function buildSnippet(text, index, length) {
  const start = Math.max(0, index - 24)
  const end = Math.min(text.length, index + length + 56)
  const before = escapeHtml(text.slice(start, index))
  const hit = escapeHtml(text.slice(index, index + length))
  const after = escapeHtml(text.slice(index + length, end))
  return `${start > 0 ? '…' : ''}${before}<mark class="match-highlight">${hit}</mark>${after}${end < text.length ? '…' : ''}`
}

/**
 * 在当前文章内容中搜索关键词
 * @param {string} query - 关键词
 * @returns {Array<{el: HTMLElement, index: number, h1: string, h2: string, snippet: string}>}
 */
function searchInArticle(query) {
  const root = document.querySelector('.article-content')
  if (!root) return []
  const lower = query.toLowerCase()
  const all = Array.from(root.querySelectorAll(ARTICLE_BLOCK_SELECTOR))
  const blocks = all.filter(el =>
    !el.querySelector(ARTICLE_BLOCK_SELECTOR) &&
    !el.classList.contains('codeblock__gutter')   // 排除代码块行号
  )
  const out = []
  let h1 = ''
  let h2 = ''

  blocks.forEach(el => {
    const tag = el.tagName.toLowerCase()
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
    // 记录当前所在的一级、二级标题（标题自身命中时即为自身）
    if (tag === 'h1') { h1 = text; h2 = '' }
    else if (tag === 'h2') { h2 = text }
    if (!text || el.closest('[hidden]')) return
    const at = text.toLowerCase().indexOf(lower)
    if (at < 0) return
    out.push({ el, index: out.length + 1, h1, h2, snippet: buildSnippet(text, at, query.length) })
  })

  return out
}

/** 点击结果：篇内结果滚动定位，站内结果跳转文章 */
function onResultClick(result) {
  if (result?.el) {
    goToArticleMatch(result)
    return
  }
  if (result?.blog) navigateToBlog(result.blog.id, keyword.value)
}

/** 滚动到命中段落并短暂高亮 */
function goToArticleMatch(result) {
  const el = result?.el
  if (!el || !document.body.contains(el)) return
  const nav = document.querySelector('.navbar')
  const offset = (nav?.offsetHeight || 0) + 14
  const top = el.getBoundingClientRect().top + window.scrollY - offset
  window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' })

  el.classList.remove('search-target-flash')
  void el.offsetWidth
  el.classList.add('search-target-flash')
  setTimeout(() => el.classList.remove('search-target-flash'), 1800)

  // 移动端面板遮挡面积较大，点击后自动收起
  if (window.matchMedia('(max-width: 720px)').matches) closeSearch()
}

// 跳转到文章
const navigateToBlog = (id, keyword) => {
  closeSearch()
  router.push(`/blog/${id}?q=${encodeURIComponent(keyword)}`)
}

// 详情页 ↔ 其它页面切换时重置搜索，避免篇内结果与站内结果混用
watch(isDetailPage, () => {
  results.value = []
  keyword.value = ''
})

// 打开搜索时切换其它页面，自动收起，避免面板悬在另一页面上
watch(
  () => route.fullPath,
  () => {
    if (isOpen.value) closeSearch()
  }
)

// 监听键盘事件
const handleKeydown = (e) => {
  if (e.key === 'Escape' && isOpen.value) {
    closeSearch()
  }
  if (isOpen.value && results.value.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault()
    moveActive(e.key === 'ArrowDown' ? 1 : -1)
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
    e.preventDefault()
    if (isOpen.value) {
      closeSearch()
    } else {
      openSearch()
    }
  }
}

// 监听全局事件
onMounted(() => {
  loadRecentSearches()
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('toggle-search', openSearch)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('toggle-search', openSearch)
})
</script>

<style scoped>
/* ==================================================
   SEARCH · 检索图鉴 / 页边定位抽屉
   站内搜索改为挂在导航栏下方的三栏工作台，
   篇内搜索改为贴右边缘的定位抽屉；
   纸面、墨色、编号索引与马卡龙细线来自全站版式。
   ================================================== */

.search-panel {
  --sa-ink: #17222f;
  --sa-ink-soft: rgba(23, 34, 47, 0.66);
  --sa-ink-mute: rgba(23, 34, 47, 0.42);
  --sa-ink-faint: rgba(23, 34, 47, 0.2);
  --sa-paper: #fdf9f2;
  --sa-paper-deep: #f8f1e6;
  --sa-line: rgba(23, 34, 47, 0.1);
  --sa-line-strong: rgba(23, 34, 47, 0.16);
  --sa-rose: #c84070;
  --sa-rose-bright: #e85d84;
  --sa-sky: #6fc5ff;
  --sa-mint: #58d8b2;
  --sa-iris: #a08cff;
  --sa-amber: #ffd38a;
  --sa-ease: cubic-bezier(0.22, 1, 0.36, 1);
  --sa-paper-fill:
    radial-gradient(80% 60% at 8% 0%, rgba(255, 182, 201, 0.14), transparent 60%),
    radial-gradient(70% 60% at 100% 12%, rgba(154, 215, 255, 0.13), transparent 62%),
    linear-gradient(180deg, #fffdf8 0%, #fbf6ec 66%, #f8f1e6 100%);
  color: var(--sa-ink);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

kbd {
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--sa-line);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.7);
  color: var(--sa-ink-soft);
  font-family: inherit;
  font-size: 0.56rem;
  line-height: 1;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset;
}

/* ==================== 根层 ==================== */

.search-panel.atlas-root {
  position: fixed;
  top: 64px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background:
    radial-gradient(48% 42% at 50% 42%, rgba(255, 182, 201, 0.12), transparent 72%),
    radial-gradient(44% 40% at 86% 80%, rgba(154, 215, 255, 0.13), transparent 72%),
    rgba(23, 34, 47, 0.44);
  -webkit-backdrop-filter: blur(11px) saturate(1.04);
  backdrop-filter: blur(11px) saturate(1.04);
  animation: sa-veil-in 0.3s ease both;
}

.search-panel.finder-root {
  position: fixed;
  top: 64px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10000;
  display: flex;
  align-items: stretch;
  justify-content: flex-end;
  padding: 12px 0;
  pointer-events: none;
}

/* ==================== 站内检索 · 检索图鉴 ==================== */

.atlas {
  position: relative;
  width: 100%;
  max-width: 1320px;
  height: 100%;
  max-height: 840px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 28px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  background-color: var(--sa-paper);
  background-image:
    linear-gradient(rgba(23, 34, 47, 0.026) 1px, transparent 1px),
    linear-gradient(90deg, rgba(23, 34, 47, 0.026) 1px, transparent 1px),
    var(--sa-paper-fill);
  background-size: 34px 34px, 34px 34px, auto, auto, auto;
  box-shadow:
    0 48px 120px -50px rgba(23, 34, 47, 0.7),
    0 1px 0 rgba(255, 255, 255, 0.8) inset;
  animation: atlas-unfold 0.52s var(--sa-ease) both;
}

.atlas::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 4;
  pointer-events: none;
  background: linear-gradient(90deg, #ffb6c9 0%, #ffd2a6 26%, #a7f3d0 54%, #9ad7ff 78%, #c7b6ff 100%);
  opacity: 0.85;
}

/* 顶栏 */
.atlas-head {
  position: relative;
  z-index: 3;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 20px 26px 16px 28px;
  border-bottom: 1px solid var(--sa-line);
  animation: sa-rise 0.46s 0.08s var(--sa-ease) both;
}

.atlas-identity {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.atlas-mark {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.92);
  background: linear-gradient(155deg, #ffffff 0%, rgba(255, 182, 201, 0.24) 56%, rgba(154, 215, 255, 0.26) 100%);
  box-shadow: 0 16px 28px -22px rgba(23, 34, 47, 0.66), 0 1px 0 rgba(255, 255, 255, 0.94) inset;
  color: var(--sa-rose);
  font-size: 0.98rem;
}

.atlas-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.atlas-kicker {
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  line-height: 1;
  color: var(--sa-ink-mute);
  text-transform: uppercase;
  white-space: nowrap;
}

.atlas-kicker i {
  font-style: normal;
  color: var(--sa-rose);
}

.atlas-name {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.1;
}

.atlas-readout {
  margin-left: auto;
  min-width: 0;
  max-width: 260px;
  padding-right: 16px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  align-items: flex-end;
  text-align: right;
  border-right: 1px solid var(--sa-line);
}

.readout-label {
  font-size: 0.52rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: var(--sa-ink-mute);
  line-height: 1;
}

.readout-value {
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--sa-ink);
}

.atlas-hints {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.56rem;
  letter-spacing: 0.12em;
  color: var(--sa-ink-mute);
}

.atlas-hints > span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.atlas-close,
.finder-close {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid rgba(23, 34, 47, 0.12);
  background: rgba(255, 255, 255, 0.7);
  box-shadow: 0 10px 22px -18px rgba(23, 34, 47, 0.6), 0 1px 0 rgba(255, 255, 255, 0.9) inset;
  color: var(--sa-ink-soft);
  font-size: 0;
  line-height: 1;
  cursor: pointer;
  transition:
    transform 0.22s var(--sa-ease),
    color 0.2s ease,
    border-color 0.2s ease,
    background 0.2s ease;
}

.atlas-close::before,
.finder-close::before {
  content: '\00d7';
  font-size: 1.18rem;
  font-weight: 600;
}

.atlas-close:hover,
.finder-close:hover {
  transform: rotate(90deg);
  color: var(--sa-rose);
  border-color: rgba(232, 93, 132, 0.34);
  background: rgba(255, 255, 255, 0.95);
}

.atlas-close:focus-visible,
.finder-close:focus-visible {
  outline: 2px solid rgba(232, 93, 132, 0.4);
  outline-offset: 3px;
}

/* 三栏主体 */
.atlas-body {
  flex: 1 1 auto;
  min-height: 0;
  display: grid;
  grid-template-columns: 244px minmax(0, 1fr) 208px;
}

/* 左栏：检索控制台 */
.atlas-rail {
  min-height: 0;
  overflow-y: auto;
  padding: 22px 18px 18px 26px;
  display: flex;
  flex-direction: column;
  gap: 22px;
  border-right: 1px solid var(--sa-line);
  scrollbar-width: none;
  animation: sa-rise 0.46s 0.14s var(--sa-ease) both;
}

.atlas-rail::-webkit-scrollbar {
  display: none;
}

.rail-label {
  display: block;
  white-space: nowrap;
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.26em;
  line-height: 1;
  color: var(--sa-ink-mute);
  text-transform: uppercase;
}

.rail-hits {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--sa-line);
}

.rail-number {
  font-size: 3.2rem;
  font-weight: 800;
  letter-spacing: -0.05em;
  line-height: 0.95;
  color: var(--sa-ink);
  font-variant-numeric: tabular-nums;
}

.rail-sub {
  font-size: 0.74rem;
  color: var(--sa-ink-soft);
  letter-spacing: 0.02em;
}

.scope-switch {
  margin-top: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}

.scope-switch input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.scope-track {
  position: relative;
  width: 36px;
  height: 20px;
  flex: 0 0 auto;
  border-radius: 999px;
  border: 1px solid var(--sa-line-strong);
  background: rgba(255, 255, 255, 0.8);
  transition: border-color 0.22s ease, background 0.22s ease;
}

.scope-track i {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--sa-rose-bright), var(--sa-iris));
  box-shadow: 0 4px 8px -4px rgba(200, 64, 112, 0.8);
  transition: transform 0.24s var(--sa-ease);
}

.scope-switch input:checked + .scope-track {
  border-color: rgba(232, 93, 132, 0.4);
  background: rgba(232, 93, 132, 0.08);
}

.scope-switch input:checked + .scope-track i {
  transform: translateX(16px);
}

.scope-switch input:focus-visible + .scope-track {
  outline: 2px solid rgba(232, 93, 132, 0.4);
  outline-offset: 3px;
}

.scope-name {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--sa-ink-soft);
}

.rail-tags {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
}

.rail-tag-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.rail-tag {
  display: flex;
  align-items: baseline;
  gap: 6px;
  width: 100%;
  padding: 6px 0;
  border: 0;
  border-bottom: 1px dashed var(--sa-line);
  background: none;
  color: var(--sa-ink-soft);
  font-family: inherit;
  font-size: 0.8rem;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s ease, padding 0.18s ease;
}

.rail-tag > span {
  color: var(--sa-rose);
  font-weight: 700;
}

.rail-tag em {
  margin-left: auto;
  font-style: normal;
  font-size: 0.64rem;
  color: var(--sa-ink-mute);
  font-variant-numeric: tabular-nums;
}

.rail-tag:hover {
  padding-left: 4px;
  color: var(--sa-ink);
}

.rail-keys ul {
  margin: 9px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.rail-keys li {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.58rem;
  letter-spacing: 0.14em;
  color: var(--sa-ink-mute);
}

.rail-keys li > span {
  margin-left: 4px;
}

.rail-ruler {
  margin-top: auto;
  height: 54px;
  display: flex;
  align-items: flex-end;
  gap: 5px;
  opacity: 0.6;
}

.rail-ruler span {
  flex: 1;
  height: 1px;
  background: var(--sa-line-strong);
}

.rail-ruler span:nth-child(2n) {
  height: 5px;
  width: 1px;
  flex: 0 0 1px;
  background: var(--sa-line);
}

.rail-ruler span:nth-child(3n) {
  height: 9px;
  width: 1px;
  flex: 0 0 1px;
  background: var(--sa-line);
}

/* 主栏：查询与结果 */
.atlas-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 20px 26px 16px;
  animation: sa-rise 0.46s 0.2s var(--sa-ease) both;
}

.query-block {
  flex: 0 0 auto;
  padding-bottom: 14px;
}

.query-meta {
  display: flex;
  align-items: baseline;
  gap: 9px;
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: var(--sa-ink-mute);
  text-transform: uppercase;
}

.query-serial {
  font-size: 1.02rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--sa-rose);
  font-variant-numeric: tabular-nums;
}

.query-mode {
  margin-left: auto;
  font-size: 0.54rem;
  color: var(--sa-ink-mute);
}

.query-field {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 5px;
}

.query-field input {
  flex: 1 1 auto;
  min-width: 0;
  height: 56px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--sa-ink);
  font-family: inherit;
  font-size: 1.38rem;
  font-weight: 600;
  letter-spacing: -0.01em;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
}

.query-field input::placeholder {
  color: rgba(23, 34, 47, 0.3);
  font-weight: 500;
}

.query-field input::-webkit-search-cancel-button,
.query-field input::-webkit-search-decoration,
.finder-query input::-webkit-search-cancel-button,
.finder-query input::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}

.query-clear,
.finder-clear {
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid transparent;
  background: rgba(23, 34, 47, 0.05);
  color: var(--sa-ink-mute);
  font-size: 0.66rem;
  cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease, border-color 0.18s ease;
}

.query-clear:hover,
.finder-clear:hover {
  color: var(--sa-rose);
  border-color: rgba(232, 93, 132, 0.2);
  background: rgba(232, 93, 132, 0.12);
}

.query-clear:focus-visible,
.finder-clear:focus-visible {
  outline: 2px solid rgba(232, 93, 132, 0.4);
  outline-offset: 2px;
}

.query-rule,
.finder-rule {
  display: block;
  position: relative;
  height: 2px;
  margin-top: 2px;
  background: var(--sa-line);
  overflow: hidden;
}

.query-rule i,
.finder-rule i {
  position: absolute;
  inset: 0;
  display: block;
  background: linear-gradient(90deg, var(--sa-rose-bright), var(--sa-iris) 50%, var(--sa-mint));
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform 0.42s var(--sa-ease);
}

.query-block:focus-within .query-rule i,
.query-block.has-query .query-rule i,
.finder-query:focus-within .finder-rule i,
.finder-query.has-query .finder-rule i {
  transform: scaleX(1);
}

.atlas-results {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 6px 10px 0;
  scrollbar-width: thin;
  scrollbar-color: rgba(23, 34, 47, 0.18) transparent;
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 16px), transparent 100%);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 16px), transparent 100%);
}

.atlas-results::-webkit-scrollbar,
.finder-results::-webkit-scrollbar {
  width: 6px;
}

.atlas-results::-webkit-scrollbar-track,
.finder-results::-webkit-scrollbar-track {
  background: transparent;
}

.atlas-results::-webkit-scrollbar-thumb,
.finder-results::-webkit-scrollbar-thumb {
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.6);
  background: linear-gradient(180deg, rgba(232, 93, 132, 0.3), rgba(160, 140, 255, 0.28));
}

/* 空状态：编辑式海报 */
.atlas-idle {
  position: relative;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 22px 4px 30px;
  overflow: hidden;
}

.idle-serial {
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: var(--sa-ink-mute);
}

.idle-kicker {
  margin: 12px 0 14px;
  font-size: clamp(2.1rem, 5.4vw, 4.2rem);
  font-weight: 800;
  line-height: 0.94;
  letter-spacing: -0.05em;
  color: rgba(23, 34, 47, 0.17);
}

.idle-copy {
  margin: 0;
  max-width: 26ch;
  font-size: 0.95rem;
  line-height: 1.7;
  color: var(--sa-ink-soft);
}

.idle-recent {
  margin-top: 26px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.idle-recent-label {
  font-size: 0.52rem;
  font-weight: 700;
  letter-spacing: 0.26em;
  color: var(--sa-ink-mute);
}

.idle-recent-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.idle-recent-list button {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--sa-line);
  background: rgba(255, 255, 255, 0.5);
  color: var(--sa-ink-soft);
  font-family: inherit;
  font-size: 0.74rem;
  cursor: pointer;
  transition: border-color 0.18s ease, color 0.18s ease, background 0.18s ease;
}

.idle-recent-list button:hover {
  border-color: rgba(232, 93, 132, 0.3);
  background: rgba(255, 255, 255, 0.86);
  color: var(--sa-rose);
}

.idle-glyph {
  position: absolute;
  right: 4%;
  bottom: -0.4em;
  color: rgba(23, 34, 47, 0.055);
  font-size: clamp(6rem, 14vw, 12rem);
  pointer-events: none;
}

.atlas-loading,
.finder-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 13px;
  min-height: 190px;
  color: var(--sa-ink-mute);
  font-size: 0.8rem;
  letter-spacing: 0.06em;
}

.loading-bars {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 18px;
}

.loading-bars i {
  display: block;
  width: 3px;
  height: 9px;
  border-radius: 2px;
  background: linear-gradient(180deg, var(--sa-rose-bright), var(--sa-iris));
  animation: sa-loadbar 0.9s ease-in-out infinite;
}

.loading-bars i:nth-child(2) {
  animation-delay: 0.12s;
}

.loading-bars i:nth-child(3) {
  animation-delay: 0.24s;
}

.atlas-none,
.finder-none {
  min-height: 220px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
}

.none-mark {
  font-size: 3rem;
  line-height: 1;
  color: rgba(23, 34, 47, 0.16);
}

.atlas-none p,
.finder-none p {
  margin: 0;
  font-size: 0.96rem;
  color: var(--sa-ink-soft);
}

.none-sub {
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.26em;
  color: var(--sa-ink-mute);
}

/* 结果墙 */
.result-wall {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding-top: 8px;
}

.atlas-card {
  position: relative;
  min-height: 178px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 15px 16px 14px;
  overflow: hidden;
  border: 1px solid var(--sa-line);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.48);
  cursor: pointer;
  outline: none;
  animation: card-rise 0.44s calc(var(--i) * 0.045s) var(--sa-ease) backwards;
  transition:
    transform 0.24s var(--sa-ease),
    border-color 0.24s ease,
    background 0.24s ease,
    box-shadow 0.24s ease;
}

.atlas-card::before {
  content: '';
  position: absolute;
  top: 14px;
  bottom: 14px;
  left: 0;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: linear-gradient(180deg, var(--sa-rose-bright), var(--sa-iris));
  opacity: 0;
  transition: opacity 0.22s ease;
}

.atlas-card:hover,
.atlas-card.is-active {
  transform: translateY(-3px);
  border-color: rgba(232, 93, 132, 0.32);
  background: linear-gradient(150deg, rgba(255, 255, 255, 0.92), rgba(255, 182, 201, 0.1));
  box-shadow: 0 20px 36px -32px rgba(23, 34, 47, 0.7);
}

.atlas-card.is-active {
  border-color: rgba(232, 93, 132, 0.46);
  box-shadow:
    0 22px 40px -32px rgba(23, 34, 47, 0.72),
    0 0 0 3px rgba(232, 93, 132, 0.08);
}

.atlas-card:hover::before,
.atlas-card.is-active::before {
  opacity: 1;
}

.card-watermark {
  position: absolute;
  right: 14px;
  bottom: 6px;
  color: rgba(23, 34, 47, 0.045);
  font-size: 3.1rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.04em;
  pointer-events: none;
}

.card-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.card-serial {
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--sa-rose);
  font-variant-numeric: tabular-nums;
}

.card-type {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(232, 93, 132, 0.16);
  background: rgba(232, 93, 132, 0.08);
  color: var(--sa-rose);
  font-size: 0.62rem;
  font-weight: 700;
  line-height: 1.5;
}

.card-arrow {
  margin-left: auto;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 1px solid var(--sa-line);
  background: rgba(255, 255, 255, 0.6);
  color: var(--sa-ink-mute);
  font-size: 0.62rem;
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s var(--sa-ease);
}

.atlas-card:hover .card-arrow,
.atlas-card.is-active .card-arrow {
  color: #ffffff;
  border-color: transparent;
  background: linear-gradient(135deg, var(--sa-rose-bright), var(--sa-iris));
  transform: translateX(2px);
}

.card-title {
  position: relative;
  z-index: 1;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.45;
  color: var(--sa-ink);
}

.card-excerpt {
  position: relative;
  z-index: 1;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.8rem;
  line-height: 1.65;
  color: var(--sa-ink-soft);
}

.card-meta {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: auto;
  font-size: 0.62rem;
  letter-spacing: 0.02em;
  color: var(--sa-ink-mute);
}

.card-category {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid rgba(88, 216, 178, 0.2);
  background: rgba(88, 216, 178, 0.08);
  color: #1c5f50;
  font-size: 0.6rem;
  font-weight: 600;
}

.card-date {
  font-variant-numeric: tabular-nums;
}

.card-tags {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.card-tag {
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(23, 34, 47, 0.045);
  color: var(--sa-ink-soft);
  font-size: 0.6rem;
  font-weight: 500;
  line-height: 1.6;
}

/* 底栏 */
.atlas-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--sa-line);
  font-size: 0.68rem;
  letter-spacing: 0.04em;
  color: var(--sa-ink-mute);
}

.foot-count {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

.foot-track {
  flex: 1 1 auto;
  height: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--sa-line);
}

.foot-track i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--sa-rose-bright), var(--sa-iris) 52%, var(--sa-mint));
  transition: width 0.18s linear;
}

.foot-hint {
  flex: 0 0 auto;
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.24em;
}

/* 右栏：系列与模式 */
.atlas-side {
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 26px;
  padding: 22px 22px 16px;
  border-left: 1px solid var(--sa-line);
  overflow: hidden;
  animation: sa-rise 0.46s 0.26s var(--sa-ease) both;
}

.side-label {
  display: block;
  font-size: 0.54rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: var(--sa-ink-mute);
  text-transform: uppercase;
}

.side-list {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
}

.side-list button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border: 0;
  border-bottom: 1px solid var(--sa-line);
  background: none;
  color: var(--sa-ink-soft);
  font-family: inherit;
  font-size: 0.78rem;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s ease, padding 0.18s ease;
}

.side-list button > span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.side-list button em {
  font-style: normal;
  font-size: 0.64rem;
  color: var(--sa-ink-mute);
  font-variant-numeric: tabular-nums;
}

.side-list button:hover {
  padding-left: 3px;
  color: var(--sa-rose);
}

.side-mode p {
  margin: 9px 0 10px;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--sa-ink);
}

.side-meter {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 18px;
}

.side-meter i {
  width: 3px;
  height: 7px;
  border-radius: 2px;
  background: rgba(232, 93, 132, 0.35);
}

.side-meter i:nth-child(2) {
  height: 13px;
  background: rgba(160, 140, 255, 0.35);
}

.side-meter i:nth-child(3) {
  height: 18px;
  background: rgba(88, 216, 178, 0.38);
}

.side-meter i:nth-child(4) {
  height: 10px;
  background: rgba(154, 215, 255, 0.4);
}

.side-mark {
  margin-top: auto;
  align-self: flex-end;
  font-size: clamp(2rem, 3.4vw, 3rem);
  font-weight: 800;
  letter-spacing: -0.08em;
  line-height: 1;
  color: rgba(23, 34, 47, 0.06);
  white-space: nowrap;
}

/* ==================== 篇内检索 · 页边定位抽屉 ==================== */

.finder {
  position: relative;
  width: 430px;
  max-width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 24px 0 0 24px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  border-right: 0;
  background-color: var(--sa-paper);
  background-image:
    linear-gradient(rgba(23, 34, 47, 0.026) 1px, transparent 1px),
    var(--sa-paper-fill);
  background-size: 30px 30px, auto, auto, auto;
  box-shadow:
    -34px 0 90px -48px rgba(23, 34, 47, 0.58),
    0 1px 0 rgba(255, 255, 255, 0.8) inset;
  pointer-events: auto;
  animation: finder-in-right 0.4s var(--sa-ease) both;
}

.finder::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  z-index: 4;
  background: linear-gradient(90deg, #ffb6c9, #ffd2a6 30%, #a7f3d0 58%, #9ad7ff 82%, #c7b6ff);
  opacity: 0.85;
}

.finder-head {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 22px 22px 16px 26px;
  border-bottom: 1px solid var(--sa-line);
  animation: sa-rise 0.4s 0.06s var(--sa-ease) both;
}

.finder-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.finder-kicker {
  font-size: 0.5rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  line-height: 1;
  color: var(--sa-ink-mute);
}

.finder-title {
  font-size: 1.24rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.finder-count {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.finder-number {
  font-size: 1.76rem;
  font-weight: 800;
  line-height: 0.95;
  letter-spacing: -0.04em;
  color: var(--sa-ink);
  font-variant-numeric: tabular-nums;
}

.finder-unit {
  font-size: 0.48rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: var(--sa-ink-mute);
}

.finder-query {
  flex: 0 0 auto;
  padding: 16px 22px 12px 26px;
  animation: sa-rise 0.4s 0.1s var(--sa-ease) both;
}

.finder-query input {
  width: 100%;
  height: 42px;
  padding: 0 34px 0 0;
  border: 0;
  background: transparent;
  color: var(--sa-ink);
  font-family: inherit;
  font-size: 1.04rem;
  font-weight: 600;
  outline: none;
  -webkit-appearance: none;
  appearance: none;
}

.finder-query input::placeholder {
  color: rgba(23, 34, 47, 0.34);
  font-weight: 500;
}

.finder-query .finder-clear {
  position: absolute;
  top: 24px;
  right: 22px;
  width: 26px;
  height: 26px;
}

.finder-query {
  position: relative;
}

.hit-map {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 12px;
  padding: 6px 22px 12px 26px;
  border-bottom: 1px solid var(--sa-line);
  animation: sa-rise 0.4s 0.14s var(--sa-ease) both;
}

.hit-map-label {
  font-size: 0.48rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: var(--sa-ink-mute);
  padding-bottom: 2px;
}

.hit-ticks {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-end;
  gap: 2px;
  overflow-x: auto;
  scrollbar-width: none;
}

.hit-ticks::-webkit-scrollbar {
  display: none;
}

.hit-tick {
  position: relative;
  flex: 0 0 auto;
  width: 9px;
  height: 32px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.hit-tick::before {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 2px;
  height: var(--h);
  border-radius: 2px;
  background: rgba(23, 34, 47, 0.24);
  transform: translateX(-50%);
  transition: background 0.18s ease, width 0.18s ease, height 0.18s ease;
}

.hit-tick:hover::before,
.hit-tick.is-active::before {
  width: 3px;
  background: linear-gradient(180deg, var(--sa-rose-bright), var(--sa-iris));
}

.hit-tick.is-active::before {
  box-shadow: 0 0 0 3px rgba(232, 93, 132, 0.12);
}

.finder-results {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 12px 10px 18px;
  scrollbar-width: thin;
  scrollbar-color: rgba(23, 34, 47, 0.18) transparent;
  -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent 100%);
  mask-image: linear-gradient(to bottom, #000 calc(100% - 14px), transparent 100%);
}

.finder-idle {
  min-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px 10px;
  text-align: center;
}

.finder-idle-num {
  font-size: 3.4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.05em;
  color: rgba(23, 34, 47, 0.13);
}

.finder-idle p {
  margin: 0;
  max-width: 24ch;
  font-size: 0.86rem;
  line-height: 1.65;
  color: var(--sa-ink-soft);
}

.locator-list {
  position: relative;
  padding: 4px 0 10px;
}

.locator-row {
  position: relative;
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 10px;
  padding: 12px 8px 12px 0;
  border-bottom: 1px solid var(--sa-line);
  cursor: pointer;
  outline: none;
  animation: locator-in 0.36s calc(var(--i) * 0.04s) var(--sa-ease) both;
  transition: background 0.2s ease;
}

.locator-row:last-child {
  border-bottom-color: transparent;
}

.locator-row:hover,
.locator-row.is-active {
  background: linear-gradient(90deg, rgba(255, 182, 201, 0.14), rgba(154, 215, 255, 0.08) 64%, transparent);
}

.locator-serial {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  border-left: 2px solid var(--sa-line);
  color: var(--sa-ink-mute);
  font-size: 0.66rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  transition: border-color 0.2s ease, color 0.2s ease;
}

.locator-row.is-active .locator-serial {
  border-left-color: var(--sa-rose);
  color: var(--sa-rose);
}

.locator-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.locator-h1,
.locator-h2 {
  position: relative;
  padding-left: 13px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.locator-h1 {
  font-size: 0.8rem;
  font-weight: 700;
  color: #b7335f;
}

.locator-h2 {
  font-size: 0.75rem;
  font-weight: 600;
  color: #1c6a58;
}

.locator-h1::before,
.locator-h2::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 7px;
  height: 2px;
  border-radius: 2px;
  transform: translateY(-50%);
}

.locator-h1::before {
  background: linear-gradient(90deg, var(--sa-rose-bright), var(--sa-iris));
}

.locator-h2::before {
  background: linear-gradient(90deg, var(--sa-mint), var(--sa-sky));
}

.locator-text {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 0.82rem;
  line-height: 1.6;
  color: var(--sa-ink-soft);
}

.finder-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 22px 13px 26px;
  border-top: 1px solid var(--sa-line);
  font-size: 0.5rem;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: var(--sa-ink-mute);
}

.finder-foot-count {
  letter-spacing: 0.04em;
  font-weight: 600;
  color: var(--sa-ink-soft);
  font-variant-numeric: tabular-nums;
}

/* ==================== 响应式 ==================== */

@media (max-width: 1180px) {
  .atlas-body {
    grid-template-columns: 224px minmax(0, 1fr);
  }

  .atlas-side,
  .atlas-hints {
    display: none;
  }

  .atlas-readout {
    border-right: 0;
    padding-right: 0;
  }
}

@media (max-width: 900px) {
  .atlas-body {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
  }

  .atlas-rail {
    flex-direction: row;
    align-items: center;
    gap: 18px;
    padding: 10px 18px;
    border-right: 0;
    border-bottom: 1px solid var(--sa-line);
    overflow-x: auto;
    overflow-y: visible;
    scrollbar-width: none;
  }

  .rail-hits {
    flex: 0 0 auto;
    flex-direction: row;
    align-items: baseline;
    gap: 7px;
    padding: 0;
    border-bottom: 0;
  }

  .rail-number {
    font-size: 1.3rem;
    letter-spacing: -0.03em;
  }

  .rail-sub {
    display: none;
  }

  .rail-scope {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .rail-tags {
    flex: 1 1 auto;
    min-width: 0;
    flex-direction: row;
    align-items: center;
    gap: 8px;
    overflow: hidden;
  }

  .rail-tag-list {
    flex-direction: row;
    overflow-x: auto;
    padding-bottom: 1px;
    scrollbar-width: none;
  }

  .rail-tag-list::-webkit-scrollbar {
    display: none;
  }

  .rail-tag:nth-child(n + 5) {
    display: none;
  }

  .rail-tag {
    flex: 0 0 auto;
    width: auto;
    padding: 3px 8px;
    border: 1px solid var(--sa-line);
    border-radius: 999px;
    white-space: nowrap;
  }

  .rail-tag em {
    display: none;
  }

  .rail-tag:hover {
    padding-left: 8px;
  }

  .rail-keys,
  .rail-ruler {
    display: none;
  }

  .atlas-main {
    padding: 12px 16px 10px;
  }

  .query-field input {
    height: 48px;
    font-size: 1.1rem;
  }
}

@media (max-width: 720px) {
  .search-panel.atlas-root {
    top: 60px;
    padding: 8px;
  }

  .atlas {
    max-height: none;
    border-radius: 20px;
  }

  .atlas-head {
    gap: 12px;
    padding: 14px 16px;
  }

  .atlas-mark {
    width: 38px;
    height: 38px;
    border-radius: 12px;
    font-size: 0.86rem;
  }

  .atlas-kicker {
    font-size: 0.48rem;
    letter-spacing: 0.22em;
  }

  .atlas-name {
    font-size: 1.18rem;
  }

  .atlas-readout {
    display: none;
  }

  .atlas-close {
    width: 32px;
    height: 32px;
    margin-left: auto;
  }

  .atlas-rail {
    gap: 12px;
    padding: 8px 14px;
  }

  .atlas-main {
    padding: 10px 14px 8px;
  }

  .query-meta {
    gap: 7px;
    font-size: 0.5rem;
    letter-spacing: 0.18em;
  }

  .query-serial {
    font-size: 0.9rem;
  }

  .query-field input {
    height: 44px;
    font-size: 1.02rem;
  }

  .atlas-card {
    min-height: 0;
    padding: 13px 13px 12px;
    border-radius: 14px;
  }

  .result-wall {
    grid-template-columns: 1fr;
  }

  .card-title {
    font-size: 0.94rem;
  }

  .card-excerpt {
    font-size: 0.77rem;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .idle-kicker {
    font-size: clamp(1.8rem, 9vw, 3rem);
  }

  .idle-copy {
    font-size: 0.86rem;
  }

  .search-panel.finder-root {
    top: 60px;
    align-items: flex-end;
    padding: 0;
  }

  .finder {
    width: 100%;
    height: min(78vh, 680px);
    border-radius: 24px 24px 0 0;
    border-right: 1px solid rgba(255, 255, 255, 0.7);
    border-bottom: 0;
    box-shadow:
      0 -30px 80px -44px rgba(23, 34, 47, 0.58),
      0 1px 0 rgba(255, 255, 255, 0.8) inset;
    animation: finder-in-up 0.38s var(--sa-ease) both;
  }

  .finder-head {
    padding: 18px 18px 12px 20px;
  }

  .finder-query {
    padding: 12px 18px 10px 20px;
  }

  .finder-query .finder-clear {
    top: 20px;
    right: 20px;
  }

  .hit-map {
    padding: 4px 18px 10px 20px;
  }

  .finder-results {
    padding: 2px 8px 8px 14px;
  }

  .locator-row {
    grid-template-columns: 24px minmax(0, 1fr);
    gap: 8px;
    padding: 10px 6px 10px 0;
  }

  .locator-h1 {
    font-size: 0.76rem;
  }

  .locator-h2 {
    font-size: 0.7rem;
  }

  .locator-text {
    font-size: 0.78rem;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  .finder-foot {
    padding: 8px 18px calc(10px + env(safe-area-inset-bottom)) 20px;
  }
}

@media (max-width: 520px) {
  .atlas-rail {
    flex-wrap: wrap;
    align-content: center;
    gap: 8px 12px;
  }

  .rail-tags {
    flex: 1 0 100%;
  }

  .rail-tag:nth-child(n + 4) {
    display: none;
  }
}

@media (max-width: 430px) {
  .atlas-name {
    font-size: 1.08rem;
  }

  .card-meta {
    gap: 7px;
  }

  .card-tags {
    display: none;
  }

  .finder-number {
    font-size: 1.5rem;
  }

  .finder-title {
    font-size: 1.1rem;
  }
}

/* ==================== 动效 ==================== */

@keyframes sa-veil-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes atlas-unfold {
  from {
    opacity: 0.3;
    transform: translateY(-10px) scale(0.985);
    clip-path: inset(0 0 100% 0 round 28px);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
    clip-path: inset(-90px -90px -90px -90px round 28px);
  }
}

@keyframes sa-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes card-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes locator-in {
  from {
    opacity: 0;
    transform: translateX(10px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes sa-loadbar {
  0%,
  100% {
    height: 7px;
    opacity: 0.55;
  }
  50% {
    height: 18px;
    opacity: 1;
  }
}

@keyframes finder-in-right {
  from {
    opacity: 0;
    transform: translateX(38px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes finder-in-up {
  from {
    opacity: 0;
    transform: translateY(32px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* ==================== 减少动画偏好 ==================== */

@media (prefers-reduced-motion: reduce) {
  .search-panel.atlas-root,
  .atlas,
  .atlas-head,
  .atlas-rail,
  .atlas-main,
  .atlas-side,
  .atlas-card,
  .finder,
  .finder-head,
  .finder-query,
  .hit-map,
  .locator-row,
  .loading-bars i {
    animation: none;
  }

  .atlas-card,
  .hit-tick::before,
  .query-rule i,
  .finder-rule i {
    transition: none;
  }

  .atlas-close:hover,
  .finder-close:hover {
    transform: none;
  }
}
</style>

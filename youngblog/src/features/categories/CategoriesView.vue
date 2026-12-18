<template>
  <DirectoryShell
    class="categories-page"
    v-model:search="search"
    v-model:compact="compact"
    :count="store.blogs.length"
    :groups="domainCount"
    :index-label="get('label_domain')"
    :options="options"
    :active="path[0] || ''"
    :result-key="JSON.stringify([currentType, path, sort, page])"
    :heading="path.at(-1) || get('directory_all_posts')"
    :matches="results.length"
    :placeholder="get('directory_post_search')"
    :loading="store.isLoading"
    :error="store.error ? get('article_load_failed') : ''"
    :empty="keyword ? get('search_no_results') : get('categories_no_blogs')"
    @select="choose(0, $event)"
    @reset="reset"
    @retry="store.fetchBlogs"
  >
    <template #banner>
      <button ref="explore" class="explore" type="button" aria-haspopup="dialog" @click="openAtlas">
        <i class="fas fa-cloud" aria-hidden="true"></i>{{ get('directory_cloud') }}
        <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
      </button>
    </template>
    <template #indexTools>
      <div class="types">
        <button
          v-for="type in types"
          :key="type.key"
          type="button"
          :aria-pressed="currentType === type.key"
          @click="setType(type.key)"
        >
          {{ type.label }}
        </button>
      </div>
    </template>
    <template #sort>
      <label class="sort" :title="get('directory_sort')">
        <i class="fas fa-arrow-down-wide-short" aria-hidden="true"></i>
        <span>{{ get(sorts[sort]) }}</span>
        <select v-model="sort" :aria-label="get('directory_sort')">
          <option v-for="(label, key) in sorts" :key="key" :value="key">{{ get(label) }}</option>
        </select>
      </label>
    </template>
    <template #filters>
      <div v-if="path.length" class="filters">
        <nav :aria-label="get('categories_filter_title')">
          <button type="button" @click="jump(0)">{{ get('filter_all') }}</button>
          <template v-for="(tag, i) in path" :key="i">
            <i class="fas fa-angle-right" aria-hidden="true"></i>
            <button
              type="button"
              :aria-current="i === path.length - 1 || undefined"
              @click="jump(i + 1)"
            >
              {{ tag }}
            </button>
          </template>
        </nav>
        <template v-for="(row, i) in levels" :key="i">
          <div v-if="i && row.length" class="filter-row">
            <strong>{{ labels[i] }}</strong>
            <button
              v-for="entry in row"
              :key="entry.tag"
              type="button"
              :aria-pressed="path[i] === entry.tag"
              @click="choose(i, path[i] === entry.tag ? null : entry.tag)"
            >
              {{ entry.tag }} <small>{{ entry.count }}</small>
            </button>
          </div>
        </template>
      </div>
    </template>
    <div class="articles" :class="{ compact }">
      <article v-for="blog in pageItems" :key="blog.id" :style="getBlogTypeStyle(blog.type)">
        <div v-if="!compact" class="book" aria-hidden="true">
          <i :class="subjectIcons[blog.tags?.[1]] || domainIcon(blog.tags?.[0])"></i>
        </div>
        <div class="content">
          <div class="headline">
            <h3>
              <RouterLink :to="`/blog/${blog.id}`">{{ blog.title }}</RouterLink>
            </h3>
            <span v-if="blog.type" class="badge">{{ blog.type }}</span>
          </div>
          <p v-if="!compact && (blog.excerpt || blog.summary)">
            {{ blog.excerpt || blog.summary }}
          </p>
          <div class="details">
            <time :datetime="blog.date"
              ><i class="far fa-calendar" aria-hidden="true"></i>{{ blog.date }}</time
            >
            <span v-if="blog.readingTime"
              ><i class="fas fa-clock" aria-hidden="true"></i
              >{{ get('reading_time_minutes').replace('{n}', blog.readingTime) }}</span
            >
            <div v-if="blog.tags?.length" class="tags">
              <button
                v-for="(tag, i) in blog.tags.slice(0, 3)"
                :key="i"
                @click="setPath(blog.tags.slice(0, i + 1))"
              >
                #{{ tag }}
              </button>
            </div>
          </div>
        </div>
        <i class="fas fa-arrow-right open" aria-hidden="true"></i>
      </article>
    </div>
    <nav v-if="pageCount > 1" class="pages" :aria-label="get('directory_pages')">
      <button :disabled="page <= 1" :aria-label="get('directory_prev')" @click="go(page - 1)">
        <i class="fas fa-chevron-left"></i>
      </button>
      <button
        v-for="n in pageNumbers"
        :key="n"
        :aria-current="page === n ? 'page' : undefined"
        @click="go(n)"
      >
        {{ n }}
      </button>
      <button
        :disabled="page >= pageCount"
        :aria-label="get('directory_next')"
        @click="go(page + 1)"
      >
        <i class="fas fa-chevron-right"></i>
      </button>
    </nav>
  </DirectoryShell>

  <dialog
    ref="dialog"
    :aria-label="get('directory_cloud')"
    @keydown.esc.stop.prevent="closeAtlas"
    @cancel.prevent="closeAtlas"
    @close="onNativeClose"
  >
    <CloudAtlas
      v-if="atlasOpen"
      :tags="atlasTags"
      :level="level"
      :labels="labels"
      :path="path"
      :total="results.length"
      :search="search.trim()"
      :types="types"
      :current-type="currentType"
      @close="closeAtlas"
      @clear="search = ''"
      @select="pickCloud"
      @jump="jump"
      @type="setType"
    />
  </dialog>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { useBlogStore } from '@/shared/stores/blogStore'
import { getBlogTypeStyle } from '@/shared/utils/blogTypeTone'
import { prefersReducedMotion } from '@/shared/composables/useEntryLoader'
import DirectoryShell from '@/shared/layout/DirectoryShell.vue'
import CloudAtlas from './CloudAtlas.vue'

const { get } = useI18nStore()
const store = useBlogStore()
const route = useRoute()
const router = useRouter()
const labels = computed(() => ['label_domain', 'label_subject', 'label_topic'].map(get))
const types = computed(() =>
  ['all', 'learning', 'non-learning'].map((key) => ({
    key,
    label: get('archive_filter_' + key.replace('-', '_')),
  })),
)
const sorts = {
  newest: 'directory_new',
  oldest: 'directory_old',
  shortest: 'directory_short',
  updated: 'directory_updated',
}
const domainIcons = {
  三上: 'fa-graduation-cap', // i18n-ignore: 分类数据键
  二上: 'fa-book', // i18n-ignore: 分类数据键
  二下: 'fa-book-open', // i18n-ignore: 分类数据键
  语言: 'fa-language', // i18n-ignore: 分类数据键
  文学: 'fa-feather', // i18n-ignore: 分类数据键
  明日方舟: 'fa-chess-rook', // i18n-ignore: 分类数据键
  终末地: 'fa-gamepad', // i18n-ignore: 分类数据键
  音乐: 'fa-music', // i18n-ignore: 分类数据键
}
const subjectIcons = {
  编译: 'fas fa-code', // i18n-ignore: 分类数据键
  智能计算系统: 'fas fa-microchip', // i18n-ignore: 分类数据键
  计网: 'fas fa-network-wired', // i18n-ignore: 分类数据键
  形式语言与自动机: 'fas fa-diagram-project', // i18n-ignore: 分类数据键
  操作系统: 'fas fa-desktop', // i18n-ignore: 分类数据键
  算法: 'fas fa-code-branch', // i18n-ignore: 分类数据键
  人工智能: 'fas fa-brain', // i18n-ignore: 分类数据键
  数据库: 'fas fa-database', // i18n-ignore: 分类数据键
  Java: 'fas fa-mug-hot', // i18n-ignore: 分类数据键
}
const domainIcon = (tag) => 'fas ' + (domainIcons[tag] || 'fa-folder')
const compact = ref(false)
const search = ref('')
const keyword = computed(() => search.value.trim().toLowerCase())
const sort = ref('newest')
const currentType = computed(
  () => types.value.find((type) => type.key === route.query.type)?.key || 'all',
)
const base = computed(() =>
  store.blogs.filter(
    (blog) =>
      currentType.value === 'all' ||
      store.isLearningBlog(blog) === (currentType.value === 'learning'),
  ),
)

// 兼容早期链接的二次编码。单个标签也可能从详情页的第二或第三级跳入。
const path = computed(() => {
  const raw = route.query.tags
  if (typeof raw !== 'string') return []
  try {
    const tags = JSON.parse(raw.startsWith('[') ? raw : decodeURIComponent(raw))
    if (!Array.isArray(tags) || !tags.every((tag) => typeof tag === 'string' && tag)) return []
    if (tags.length === 1 && !base.value.some((blog) => blog.tags?.[0] === tags[0])) {
      const source = base.value.find((blog) => blog.tags?.includes(tags[0]))
      if (source) return source.tags.slice(0, source.tags.indexOf(tags[0]) + 1)
    }
    return tags.slice(0, 3)
  } catch {
    return []
  }
})

// 每层只基于已选的上级计数，同一份数据供常规目录与云图使用。
function matchSearch(blog) {
  return (
    !keyword.value ||
    [blog.title, blog.excerpt, blog.summary, blog.series, ...(blog.tags || []), blog.type]
      .join(' ')
      .toLowerCase()
      .includes(keyword.value)
  )
}
const branches = computed(() => {
  const rows = []
  const scopes = []
  let posts = base.value
  for (let i = 0; i < labels.value.length; i++) {
    scopes.push(posts)
    const counts = new Map()
    for (const blog of posts) {
      const tag = blog.tags?.[i]
      if (tag) counts.set(tag, (counts.get(tag) || 0) + 1)
    }
    rows.push(Array.from(counts, ([tag, count]) => ({ tag, count })))
    if (!path.value[i]) break
    posts = posts.filter((blog) => blog.tags?.[i] === path.value[i])
  }
  return { rows, posts, scopes }
})
const levels = computed(() => branches.value.rows)
const domainCount = computed(
  () => new Set(store.blogs.map((blog) => blog.tags?.[0]).filter(Boolean)).size,
)
const domains = computed(() => levels.value[0])
const options = computed(() => [
  {
    key: '',
    label: get('directory_all_posts'),
    icon: 'fas fa-layer-group',
    count: base.value.length,
  },
  ...domains.value.map(({ tag, count }) => ({
    key: tag,
    label: tag,
    icon: domainIcon(tag),
    count,
  })),
])
const filtered = computed(() => branches.value.posts)
const results = computed(() => {
  const list = filtered.value.filter(matchSearch)
  return list.sort((a, b) => {
    if (sort.value === 'shortest') return (a.readingTime || Infinity) - (b.readingTime || Infinity)
    if (sort.value === 'updated')
      return (b.updatedAt || b.date).localeCompare(a.updatedAt || a.date)
    return sort.value === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)
  })
})
const pageSize = 12
const pageCount = computed(() => Math.ceil(results.value.length / pageSize))
const page = computed(() =>
  Math.max(1, Math.min(pageCount.value, Math.floor(Number(route.query.page)) || 1)),
)
const pageItems = computed(() =>
  results.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)
const pageNumbers = computed(() => {
  const start = Math.max(1, Math.min(page.value - 2, pageCount.value - 4))
  return Array.from({ length: Math.min(5, pageCount.value) }, (_, i) => start + i)
})
function go(n) {
  router.push({ query: { ...route.query, page: n === 1 ? undefined : String(n) } })
}
watch([keyword, sort], () => {
  if (route.query.page) router.replace({ query: { ...route.query, page: undefined } })
})
function setPath(tags, type = currentType.value) {
  clearTimeout(closeTimer)
  router.replace({
    query: {
      ...route.query,
      tags: tags.length ? JSON.stringify(tags) : undefined,
      type: type === 'all' ? undefined : type,
      page: undefined,
    },
  })
}
function jump(n) {
  setPath(path.value.slice(0, n))
}
function choose(i, tag) {
  setPath([...path.value.slice(0, i), ...(tag ? [tag] : [])])
}
function setType(type) {
  if (type !== currentType.value) setPath([], type)
}
function reset() {
  search.value = ''
  setPath([], 'all')
}

const dialog = ref(null)
const explore = ref(null)
const atlasOpen = ref(false)
const level = computed(() =>
  Math.max(
    0,
    levels.value.findLastIndex((row) => row.length > 0),
  ),
)
// 在有关键词时，云图和目录的结果数保持一致。没有命中的同级标签仍可浏览。
const atlasTags = computed(() => {
  const i = level.value
  const scope = branches.value.scopes[i]
  const matches = scope.filter(matchSearch)
  const counts = new Map()
  const parents = new Set()
  for (const blog of matches) {
    const tag = blog.tags?.[i]
    counts.set(tag, (counts.get(tag) || 0) + 1)
    if (i + 1 < labels.value.length && blog.tags?.[i + 1]) parents.add(tag)
  }
  return [
    { tag: null, count: matches.length, icon: 'fas fa-layer-group' },
    ...levels.value[i].map(({ tag }) => ({
      tag,
      count: counts.get(tag) || 0,
      hasChildren: parents.has(tag),
      icon:
        i === 0
          ? domainIcon(tag)
          : subjectIcons[tag] || (i === 1 ? 'fas fa-book-open' : 'fas fa-tags'),
    })),
  ]
})
let closeTimer
let oldOverflow
let reveal

// 以触发按钮为圆心。每次关合都重新取坐标，适应旋转屏幕和工具栏高度变化。
function atlasFrames() {
  const rect = explore.value.getBoundingClientRect()
  const { width, height } = dialog.value.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  const circle = (r) => `circle(${r}px at ${x}px ${y}px)`
  return [
    { clipPath: circle(rect.height / 2), opacity: 0 },
    { opacity: 1, offset: 0.22 },
    { clipPath: circle(radius + 1), opacity: 1 },
  ]
}
function openAtlas() {
  if (atlasOpen.value) return
  oldOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  dialog.value.showModal()
  atlasOpen.value = true
  if (!prefersReducedMotion() && dialog.value.animate) {
    reveal = dialog.value.animate(atlasFrames(), {
      duration: 570,
      easing: 'cubic-bezier(.22,.76,.22,1)',
      fill: 'backwards',
    })
  }
}
function finishAtlas() {
  clearTimeout(closeTimer)
  if (!atlasOpen.value) return
  reveal?.cancel()
  reveal = null
  atlasOpen.value = false
  dialog.value.inert = false
  if (dialog.value.open) dialog.value.close()
  document.body.style.overflow = oldOverflow
}
function onNativeClose() {
  // 系统返回或连续取消可能直接关闭原生弹窗。忽略上次关闭延迟派发的事件。
  if (!dialog.value?.open) finishAtlas()
}
function closeAtlas() {
  clearTimeout(closeTimer)
  if (!atlasOpen.value || dialog.value.inert) return
  if (!reveal || prefersReducedMotion()) return finishAtlas()
  dialog.value.inert = true
  // 开启过程中按 Esc 也能从当前画面原路返回。
  if (reveal.playState === 'finished') reveal.effect.setKeyframes(atlasFrames())
  reveal.onfinish = finishAtlas
  reveal.playbackRate = -1.7
  reveal.play()
}
function pickCloud(item) {
  choose(level.value, item.tag)
  if (item.tag === null) closeAtlas()
  else if (!item.hasChildren && item.count) closeTimer = setTimeout(closeAtlas, 380)
}
onMounted(() => {
  if (!store.isLoading) store.fetchBlogs()
})
onBeforeUnmount(finishAtlas)
</script>

<style scoped>
dialog {
  border: 0;
  background: none;
  max-width: none;
  max-height: none;
  width: 100%;
  height: 100%;
  position: fixed;
  inset: 0;
}
dialog::backdrop {
  background: transparent;
}
.explore,
.types,
.sort,
.headline,
.details,
.tags,
.filters nav,
.filter-row,
.pages {
  display: flex;
  align-items: center;
  gap: 0.62rem;
}
.explore {
  position: relative;
  border: 1px solid #60538930;
  background: linear-gradient(115deg, #ffffff8a, #f3edff80);
  border-radius: 24px;
  padding: 0.58rem 1rem;
  color: #555079;
  font-weight: bold;
  transition: transform 0.2s;
}
.explore:hover {
  background: #faf8ff;
  transform: translateY(-2px);
}
.explore i:first-child {
  color: #8d84c8;
}
.explore i:last-child {
  font-size: 0.75em;
}
.types {
  gap: 0.12rem;
  padding: 3px;
  font-size: 0.84rem;
  flex-wrap: wrap;
}
.types button {
  padding: 0.16rem 0.46rem;
  min-height: 29px;
}
.types button[aria-pressed='true'] {
  color: var(--rose);
  box-shadow: inset 0 -2px #d74978;
}
.types button:hover,
.filters button:hover,
.tags button:hover {
  color: var(--rose);
}
.sort {
  position: relative;
  font-size: 0.9rem;
  gap: 0.5rem;
  height: 42px;
  justify-content: center;
  padding: 0 0.8rem;
  border-radius: 12px;
  border: 1px solid transparent;
  white-space: nowrap;
}
.sort:hover {
  background: #ffffff68;
}
.sort i {
  color: var(--muted);
}
.sort select {
  position: absolute;
  inset: 0;
  width: 100%;
  opacity: 0;
  cursor: pointer;
  font: inherit;
}
.sort:focus-within {
  outline: 2px solid var(--rose);
}
.filters {
  padding-bottom: 1rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--rule);
  font-size: 0.92rem;
}
.filters nav,
.filter-row,
.headline,
.details,
.tags {
  flex-wrap: wrap;
}
.filters nav i {
  font-size: 0.68rem;
  color: var(--muted);
}
.filters button[aria-current] {
  font-weight: bold;
  color: var(--rose);
}
.filter-row {
  margin-top: 0.65rem;
  gap: 0.42rem;
}
.filter-row strong {
  margin-right: 0.4rem;
}
.filter-row button {
  padding: 0.25rem 0.68rem;
}
.filter-row small {
  opacity: 0.75;
}
.filter-row button[aria-pressed='true'] {
  box-shadow: inset 0 -2px #d74978;
  color: var(--rose);
}
.articles {
  --row-gap: 0.85rem;
  display: grid;
  gap: var(--row-gap);
}
article {
  display: flex;
  align-items: center;
  gap: 1.4rem;
  padding: 1.14rem 1.32rem;
  border-radius: 18px;
  border: 1px solid transparent;
  position: relative;
  transition: background-color 0.22s;
}
article + article::before {
  content: '';
  position: absolute;
  inset: calc(var(--row-gap) / -2 - 1px) 0 auto;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--rule) 10% 90%, transparent);
}
article:hover,
article:focus-within {
  background-color: #ffffff73;
}
.book {
  position: relative;
  flex: none;
  width: 4rem;
  height: 5.1rem;
  border-radius: 5px 11px 10px 5px;
  background: linear-gradient(100deg, #ffffff45, transparent 65%), var(--type-bar);
  color: var(--type-ink);
  box-shadow:
    -4px 6px 9px var(--type-glow),
    inset 3px 0 #ffffff52,
    inset 6px 0 #172d480e,
    inset 0 -3px var(--type-line),
    inset 0 -7px #fffdf5;
  transform: rotate(-6deg);
  display: grid;
  place-items: center;
  transition: transform 0.24s;
}
.book::before {
  content: '';
  position: absolute;
  width: 0.58rem;
  height: 1.32rem;
  background: var(--type-ink);
  right: 0.66rem;
  top: -1px;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%);
}
.book::after {
  content: '';
  position: absolute;
  inset: 3px auto 8px 8px;
  width: 1px;
  background: #475c8136;
  box-shadow: 1px 0 #ffffff64;
}
.book i {
  font-size: 1.44rem;
  margin-left: 0.33rem;
}
article:hover .book {
  transform: rotate(0);
}
.content {
  flex: 1;
  min-width: 0;
}
.headline {
  gap: 0.4rem 0.7rem;
}
h3 {
  color: var(--ink);
  font-size: 1.2rem;
  line-height: 1.42;
  overflow-wrap: anywhere;
}
h3 a {
  color: inherit;
}
h3 a::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 18px;
}
article:hover h3 {
  color: var(--type-ink);
}
.badge {
  padding: 0.12rem 0.6rem;
  border-radius: 8px;
  background: var(--type-soft);
  color: var(--type-ink);
  font-size: 0.78rem;
  font-weight: 600;
}
p {
  font-size: 0.94rem;
  color: #37475b;
  line-height: 1.66;
  margin: 0.46rem 0 0.6rem;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}
.details {
  color: var(--muted);
  font-size: 0.82rem;
  gap: 0.16rem 1rem;
  margin-top: 0.4rem;
}
.details i {
  margin-right: 0.38rem;
}
.tags {
  gap: 0 0.62rem;
}
.tags button {
  position: relative;
  color: var(--type-ink);
  padding: 0.12rem 0;
}
.tags button:hover {
  text-decoration: underline;
}
.open {
  width: 2.16rem;
  height: 2.16rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 0.9rem;
  color: var(--type-ink);
  box-shadow: inset 0 0 0 1px var(--rule);
}
article:hover .open {
  color: white;
  background: var(--type-ink);
}
.compact {
  --row-gap: 0.44rem;
}
.compact article {
  padding: 0.8rem 1rem;
  border-radius: 13px;
}
.compact h3 {
  font-size: 1.06rem;
}
.compact .details {
  margin-top: 0.16rem;
}
.pages {
  margin-top: 1.4rem;
  justify-content: center;
  gap: 0.38rem;
}
.pages button {
  border-radius: 11px;
  width: 2.45rem;
  height: 2.45rem;
}
.pages button[aria-current],
.pages button:hover:not(:disabled) {
  color: white;
  background: var(--rose);
}
.pages button:disabled {
  opacity: 0.44;
  cursor: default;
}
@media (max-width: 1100px) {
  .types {
    font-size: 0.92rem;
    width: 100%;
  }
  .types button {
    flex: 1;
  }
  article {
    gap: 1.1rem;
    padding: 1.02rem;
  }
  .book {
    width: 3.2rem;
    height: 4.35rem;
  }
}
@media (max-width: 960px) {
  .types {
    width: auto;
  }
  .types button {
    flex: auto;
    padding: 0.2rem 0.72rem;
  }
}
@media (max-width: 720px) {
  .sort {
    width: 40px;
    flex: none;
  }
  .sort span {
    display: none;
  }
  article {
    gap: 0;
    align-items: flex-start;
    padding: 1rem;
    display: block;
  }
  .book {
    width: 2.45rem;
    height: 3.2rem;
    position: absolute;
    top: 1rem;
    left: 1rem;
  }
  .book::before {
    height: 0.85rem;
    right: 0.35rem;
    width: 0.44rem;
  }
  .book i {
    font-size: 0.95rem;
  }
  .headline {
    padding-right: 1.5rem;
  }
  .articles:not(.compact) .headline {
    padding-left: 3.4rem;
    min-height: 3.2rem;
    gap: 0.18rem 0.5rem;
    align-content: center;
  }
  .open {
    position: absolute;
    right: 0.9rem;
    top: 1.2rem;
    box-shadow: none;
    width: 1rem;
    height: 1.4rem;
  }
  p {
    font-size: 1rem;
    margin-top: 0.8rem;
  }
  .details {
    font-size: 0.9rem;
    margin-top: 0.55rem;
  }
  .tags {
    width: 100%;
  }
  .tags button,
  .filter-row button {
    min-height: 32px;
  }
  .badge {
    font-size: 0.84rem;
  }
}
@media (max-width: 480px) {
  .explore {
    position: absolute;
    right: 0.7rem;
    bottom: 0.65rem;
    background: #faf8ffdc;
    font-size: 0.94rem;
    padding: 0.48rem 0.82rem;
  }
  .pages {
    gap: 0.22rem;
  }
  .pages button {
    width: 2.25rem;
  }
}
@media (max-width: 370px) {
  .types button {
    padding: 0.2rem 0.46rem;
  }
  .explore i:last-child {
    display: none;
  }
  .explore {
    gap: 0.35rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  article,
  .book,
  .explore {
    transition: none;
  }
  .explore:hover {
    transform: none;
  }
}
</style>

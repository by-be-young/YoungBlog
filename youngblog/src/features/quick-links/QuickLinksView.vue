<template>
  <DirectoryShell
    class="quick-links-page"
    links
    v-model:search="search"
    v-model:compact="compact"
    :count="total"
    :groups="groups.length"
    :options="options"
    :index-label="get('directory_groups')"
    :active="active"
    :heading="options.find((item) => item.key === active)?.label"
    :matches="matches"
    :placeholder="get('directory_link_search')"
    :loading="loading"
    :error="failed ? get('quick_links_load_failed') : ''"
    :empty="empty"
    @select="select"
    @reset="reset"
    @retry="load"
  >
    <template #filters>
      <p v-if="localOnly" role="status">{{ get('directory_local') }}</p>
    </template>
    <div class="collections" :class="{ compact }">
      <section v-for="group in visible" :key="group.key" class="group" :class="group.key">
        <h3 v-if="!active || active === 'stars'">
          <i :class="group.icon" aria-hidden="true"></i>{{ group.label }}
          <small>{{ group.items.length }}</small>
        </h3>
        <div class="grid">
          <article
            v-for="item in group.items"
            :key="item.url"
            :class="{ pictured: item.cover && !broken.has(item.cover) }"
          >
            <div v-if="!compact && item.cover && !broken.has(item.cover)" class="cover">
              <img :src="item.cover" loading="lazy" alt="" @error="broken.add(item.cover)" />
            </div>
            <div class="card-body">
              <div class="symbol" aria-hidden="true">
                <i :class="item.icon"></i>
              </div>
              <a
                :href="item.url"
                target="_blank"
                rel="noopener noreferrer"
                :title="item.url"
                :aria-label="item.title + ' · ' + get('directory_open')"
              >
                <strong
                  >{{ item.title }}
                  <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i
                ></strong>
                <span>{{ item.host }}</span>
              </a>
              <div class="actions">
                <button
                  type="button"
                  :title="get('article_copy_link')"
                  :aria-label="get('article_copy_link') + ' · ' + item.title"
                  @click="copy(item.url)"
                >
                  <i
                    :class="copied === item.url ? 'fas fa-check' : 'far fa-copy'"
                    aria-hidden="true"
                  ></i>
                </button>
                <button
                  type="button"
                  class="star"
                  :aria-pressed="stars.has(item.url)"
                  :title="get(stars.has(item.url) ? 'directory_unstar' : 'directory_star')"
                  :aria-label="get('directory_star') + ' · ' + item.title"
                  @click="toggle(item.url)"
                >
                  <i
                    :class="stars.has(item.url) ? 'fas fa-star' : 'far fa-star'"
                    aria-hidden="true"
                  ></i>
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
    <Teleport to="body"
      ><div class="toast" v-if="notice" role="status">{{ notice }}</div></Teleport
    >
  </DirectoryShell>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { resolveUrl } from '@/shared/utils/url'
import DirectoryShell from '@/shared/layout/DirectoryShell.vue'

const { get } = useI18nStore()
const groups = ref([])
const active = ref('')
const compact = ref(false)
const search = ref('')
const loading = ref(true)
const failed = ref(false)
const broken = ref(new Set())
const stars = ref(new Set())
const localOnly = ref(false)
const storageKey = 'youngblog:favorite-links'
const copied = ref('')
const notice = ref('')
let timer
const controller = new AbortController()

const groupIcons = {
  friends: 'fas fa-user-group',
  personal: 'fas fa-user',
  Beihang: 'fas fa-graduation-cap',
  Study: 'fas fa-book-open',
  fun: 'fas fa-gamepad',
  ai: 'fas fa-wand-magic-sparkles',
  opensource: 'fas fa-code-branch',
}
const hostIcons = {
  'github.com': 'fab fa-github',
  'by-be-young.github.io': 'fas fa-dice',
  'spoc.buaa.edu.cn': 'fas fa-graduation-cap',
  'byxt.buaa.edu.cn': 'fas fa-building-columns',
  'gw.buaa.edu.cn': 'fas fa-wifi',
  'accoding.buaa.edu.cn': 'fas fa-code',
  '10.251.255.164': 'fas fa-mug-hot',
  'www.luogu.com.cn': 'fas fa-laptop-code',
  'www.bilibili.com': 'fas fa-tv',
  'prts.wiki': 'fas fa-chess-rook',
  'wiki.skland.com': 'fas fa-dice-d20',
  'chat.deepseek.com': 'fas fa-water',
  'www.kimi.com': 'fas fa-moon',
  'www.doubao.com': 'fas fa-comment-dots',
  'www.qianwen.com': 'fas fa-atom',
  'yiyan.baidu.com': 'fas fa-paw',
  'yuanbao.tencent.com': 'fas fa-gem',
  'chatglm.cn': 'fas fa-brain',
  'xinghuo.xfyun.cn': 'fas fa-fire',
  'chatgpt.com': 'fas fa-robot',
  'claude.ai': 'fas fa-feather-pointed',
  'gemini.google.com': 'fas fa-globe',
  'grok.com': 'fas fa-bolt',
  'www.perplexity.ai': 'fas fa-magnifying-glass',
  'copilot.microsoft.com': 'fas fa-wand-magic-sparkles',
  'softwhere.top': 'fas fa-box-archive',
  'staging-learn.be-young.top': 'fas fa-chalkboard-user',
}
function parseLink(item, icon) {
  if (!item?.title) return null
  let url
  try {
    url = new URL(item.url)
  } catch {
    return null
  }
  if (!['https:', 'http:'].includes(url.protocol)) return null
  const cover =
    item.image && item.image !== 'assets/images/background/bg1.webp' ? resolveUrl(item.image) : ''
  return {
    title: item.title,
    url: item.url,
    host: url.hostname.replace(/^www\./, ''),
    cover,
    icon: hostIcons[url.hostname] || icon,
  }
}

async function load() {
  loading.value = true
  failed.value = false
  try {
    const res = await fetch(resolveUrl('data/quick-links.json'), {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const data = await res.json()
    groups.value = data.categories
      .map((group) => {
        const icon = groupIcons[group.key] || 'fas fa-link'
        return {
          ...group,
          icon,
          items: group.items.map((item) => parseLink(item, icon)).filter(Boolean),
        }
      })
      .sort((a, b) => Number(b.key === 'personal') - Number(a.key === 'personal'))
  } catch (error) {
    if (error.name !== 'AbortError') failed.value = true
  } finally {
    loading.value = false
  }
}
const sections = computed(() =>
  groups.value.map((group) => {
    const key = 'quick_' + group.key.toLowerCase()
    return {
      ...group,
      label: get(key) === key ? group.label || group.key : get(key),
      count: group.items.length,
    }
  }),
)
const all = computed(() => groups.value.flatMap((group) => group.items))
const total = computed(() => all.value.length)
const favoriteCount = computed(() => all.value.filter((item) => stars.value.has(item.url)).length)
const options = computed(() => [
  { key: '', icon: 'fas fa-layer-group', label: get('directory_all_links'), count: total.value },
  { key: 'stars', icon: 'fas fa-star', label: get('directory_stars'), count: favoriteCount.value },
  ...sections.value,
])
const visible = computed(() => {
  const q = search.value.toLowerCase().trim()
  return sections.value
    .filter((group) => !active.value || active.value === 'stars' || group.key === active.value)
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (active.value !== 'stars' || stars.value.has(item.url)) &&
          [item.title, item.url, group.label].some((text) => text.toLowerCase().includes(q)),
      ),
    }))
    .filter((group) => group.items.length)
})
const matches = computed(() => visible.value.reduce((sum, group) => sum + group.items.length, 0))
const empty = computed(() => {
  if (active.value === 'stars' && !favoriteCount.value) return get('directory_no_stars')
  return get(search.value.trim() ? 'directory_no_links' : 'quick_no_links')
})

function select(key) {
  active.value = key
  if (window.scrollY > 0) window.scrollTo({ top: 0 })
}
function reset() {
  search.value = ''
  select('')
}
function toggle(url) {
  if (stars.value.has(url)) stars.value.delete(url)
  else stars.value.add(url)
  try {
    localStorage.setItem(storageKey, JSON.stringify([...stars.value]))
    localOnly.value = false
  } catch {
    localOnly.value = true
  }
}
async function copy(url) {
  try {
    await navigator.clipboard.writeText(url)
    copied.value = url
    notice.value = get('export_done_copy')
  } catch {
    copied.value = ''
    notice.value = get('export_copy_failed')
  }
  clearTimeout(timer)
  timer = setTimeout(() => {
    notice.value = ''
    copied.value = ''
  }, 1800)
}
onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
    if (Array.isArray(saved)) stars.value = new Set(saved)
  } catch {
    localOnly.value = true
  }
  load()
})
onUnmounted(() => {
  controller.abort()
  clearTimeout(timer)
})
</script>

<style scoped>
.collections {
  --tone: #5b629d;
  --tint: #e6e7fb;
}
.group + .group {
  margin-top: 1.6rem;
}
.friends {
  --tone: #ae4f7b;
  --tint: #fce1e8;
}
.Beihang {
  --tone: #3876a5;
  --tint: #dcefff;
}
.Study {
  --tone: #317964;
  --tint: #d8f3e5;
}
.fun {
  --tone: #ad6034;
  --tint: #ffebd6;
}
.ai {
  --tone: #7856b0;
  --tint: #ede2fc;
}
.opensource {
  --tone: #2b7280;
  --tint: #d8edf2;
}
h3 {
  display: flex;
  align-items: center;
  gap: 0.62rem;
  font-size: 1.06rem;
  color: var(--ink);
  margin-bottom: 0.8rem;
}
h3 i {
  color: var(--tone);
  font-size: 0.95em;
}
h3::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--tone), transparent);
  opacity: 0.36;
}
small {
  font:
    600 0.8rem 'Segoe UI',
    sans-serif;
  color: var(--muted);
}
.grid {
  display: grid;
  gap: 0.92rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.personal .grid,
.Study .grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
article {
  border-radius: 18px;
  overflow: hidden;
  position: relative;
  border: 1px solid transparent;
  transition: background-color 0.2s;
  display: flex;
  flex-direction: column;
}
article:hover,
article:focus-within {
  background-color: #ffffff70;
}
.cover {
  height: 7rem;
  background: var(--tint);
  overflow: hidden;
  border-radius: 15px;
}
img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s;
}
article:hover img {
  transform: scale(1.05);
}
.card-body {
  display: flex;
  gap: 0.65rem;
  align-items: center;
  padding: 1rem 0.9rem;
  flex: 1;
}
.symbol {
  display: grid;
  place-items: center;
  background: radial-gradient(closest-side, var(--tint), transparent);
  color: var(--tone);
  width: 2.9rem;
  height: 2.9rem;
  font-size: 1.38rem;
  flex: none;
}
a {
  color: var(--ink);
  flex: 1;
  min-width: 0;
}
a::after {
  position: absolute;
  inset: 0;
  content: '';
}
article:has(a:focus-visible) {
  outline: 3px solid var(--rose);
}
strong {
  display: flex;
  align-items: baseline;
  gap: 0.25rem;
  font-size: 1.05rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
strong i {
  font-size: 0.66em;
  color: var(--tone);
  flex: none;
}
a:hover {
  color: var(--tone);
}
a span {
  display: block;
  margin-top: 0.34rem;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font:
    0.8rem 'Segoe UI',
    sans-serif;
}
.actions {
  position: relative;
  display: flex;
  margin-right: -0.42rem;
  align-self: center;
}
.actions button {
  border-radius: 10px;
  display: grid;
  place-items: center;
  width: 34px;
  height: 36px;
  color: var(--muted);
  font-size: 0.94rem;
}
.actions button:hover {
  background: #3935560c;
  color: var(--tone);
}
.star[aria-pressed='true'],
.star:hover {
  color: #bf7807;
}
.fa-check {
  color: #217353;
}
.collections:not(.compact) .pictured .symbol {
  display: none;
}
.collections:not(.compact) .pictured .card-body {
  padding: 1rem;
  gap: 0.24rem;
}
.collections:not(.compact) .personal article {
  min-height: 9rem;
}
.collections:not(.compact) .personal article::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(#8375af50 1px, transparent 1px) 0 0/12px 12px,
    var(--tint);
  mask-image: radial-gradient(ellipse 48% 66% at 68% 50%, black, transparent);
}
.collections:not(.compact) .personal .cover {
  position: absolute;
  inset: 0 0 0 44%;
  height: auto;
  mask-image: radial-gradient(ellipse 52% 65% at 57% 50%, black 28%, transparent);
}
.collections:not(.compact) .personal .symbol {
  order: 1;
  position: absolute;
  right: 6%;
  top: 10%;
  background: none;
  font-size: 7rem;
  opacity: 0.24;
  transform: rotate(12deg);
  width: auto;
  height: auto;
  pointer-events: none;
}
.collections:not(.compact) .personal .card-body {
  isolation: isolate;
  padding: 1.2rem 1.35rem;
  display: block;
}
.collections:not(.compact) .personal strong {
  font-size: 1.2rem;
}
.collections:not(.compact) .personal .actions {
  margin: 0.9rem 0 0 -0.24rem;
  gap: 0.42rem;
  width: fit-content;
}
.toast {
  position: fixed;
  bottom: 5rem;
  left: 50%;
  transform: translateX(-50%);
  padding: 0.6rem 1.4rem;
  border-radius: 20px;
  color: white;
  background: #233149;
  z-index: 1200;
  box-shadow: 0 8px 24px #19213333;
}
p {
  color: var(--rose);
  padding: 0 0 1rem;
}
.compact .grid {
  grid-template-columns: 1fr;
  gap: 0.46rem;
}
.compact .card-body {
  padding: 0.62rem 1rem;
}
.compact .symbol {
  width: 2.36rem;
  height: 2.36rem;
  font-size: 1.1rem;
}
.compact a {
  display: flex;
  align-items: center;
  gap: 1rem;
  justify-content: space-between;
}
.compact a span {
  margin: 0;
}
@media (min-width: 1281px) {
  .collections:not(.compact) .friends .grid {
    display: flex;
    flex-wrap: wrap;
  }
  .collections:not(.compact) .friends article {
    flex: 1 1 30%;
    min-width: 0;
    max-width: calc(50% - 0.46rem);
  }
}
@media (max-width: 1280px) {
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  .grid,
  .personal .grid,
  .Study .grid {
    grid-template-columns: 1fr;
  }
  .cover {
    height: 9rem;
  }
  .actions button {
    width: 44px;
    height: 40px;
    font-size: 1.1rem;
  }
  strong {
    font-size: 1.16rem;
  }
  a span {
    font-size: 0.94rem;
  }
  .compact a {
    display: block;
  }
  .compact a span {
    margin-top: 0.24rem;
  }
  .collections:not(.compact) .personal .actions {
    margin-top: 0.65rem;
  }
}
@media (prefers-reduced-motion: reduce) {
  article,
  img {
    transition: none;
  }
  article:hover img {
    transform: none;
  }
}
</style>

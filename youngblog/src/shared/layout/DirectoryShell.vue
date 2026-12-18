<template>
  <main class="directory" :class="{ links }">
    <header class="banner" data-page-enter>
      <DirectoryLandscape class="landscape" :links="links" />
      <div class="masthead">
        <div class="eyebrow" aria-hidden="true">{{ links ? 'QUICK LINKS' : 'CATEGORIES' }}</div>
        <h1>
          <span>{{ get(links ? 'quick_title' : 'categories') }}</span>
        </h1>
        <div class="directory-stats">
          <span
            ><b>{{ count }}</b> {{ get(links ? 'quick_links_unit' : 'posts') }}</span
          >
          <span
            ><b>{{ groups }}</b> {{ get(links ? 'quick_categories' : 'directory_domains') }}</span
          >
        </div>
      </div>
      <slot name="banner" />
    </header>
    <div class="workspace">
      <nav class="index" data-page-enter :aria-label="indexLabel">
        <div class="index-heading">
          <h2>{{ indexLabel }}</h2>
          <slot name="indexTools" />
          <button
            class="expand"
            :aria-expanded="expanded"
            aria-controls="directory-options"
            :aria-label="get(expanded ? 'code_collapse' : 'code_expand') + ' ' + indexLabel"
            @click="expanded = !expanded"
          >
            <i
              class="fas"
              :class="expanded ? 'fa-chevron-up' : 'fa-chevron-down'"
              aria-hidden="true"
            ></i>
          </button>
        </div>
        <div id="directory-options" ref="row" class="options" :class="{ expanded }">
          <button
            v-for="item in options"
            :key="item.key"
            type="button"
            :aria-pressed="active === item.key"
            @click="choose(item.key)"
          >
            <i :class="item.icon" aria-hidden="true"></i>
            {{ item.label }} <span>{{ item.count }}</span>
          </button>
        </div>
      </nav>
      <section ref="results" class="results" data-page-enter>
        <div class="toolbar">
          <h2 aria-live="polite">
            {{ heading }} <span>{{ matches }}</span>
          </h2>
          <div class="tools">
            <div class="lookup">
              <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
              <input
                ref="field"
                v-model="search"
                type="search"
                :placeholder="placeholder"
                :aria-label="placeholder"
                @keydown.esc.stop="clear"
              />
              <button
                v-if="search"
                type="button"
                :aria-label="get('search_clear_label')"
                @click="clear"
              >
                <i class="fas fa-xmark" aria-hidden="true"></i>
              </button>
            </div>
            <slot name="sort" />
            <div class="view">
              <button
                v-for="mode in modes"
                :key="mode.label"
                type="button"
                :title="get(mode.label)"
                :aria-label="get(mode.label)"
                :aria-pressed="compact === mode.compact"
                @click="compact = mode.compact"
              >
                <i class="fas" :class="mode.icon" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
        <slot name="filters" />
        <div v-if="loading || error || !matches" class="feedback" role="status">
          <i
            class="fas"
            :class="loading ? 'fa-hourglass-half' : error ? 'fa-cloud-bolt' : 'fa-folder-open'"
            aria-hidden="true"
          ></i>
          {{ loading ? get('loading') : error || empty }}
          <button v-if="!loading" type="button" @click="emit(error ? 'retry' : 'reset')">
            {{ get(error ? 'article_retry' : 'directory_reset') }}
          </button>
        </div>
        <slot v-else />
      </section>
    </div>
    <button
      class="to-top"
      v-if="showTop"
      :title="get('back_to_top')"
      :aria-label="get('back_to_top')"
      @click="toTop"
    >
      <i class="fas fa-arrow-up" aria-hidden="true"></i>
    </button>
  </main>
</template>

<script setup>
import { ref, watch, watchEffect, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { prefersReducedMotion } from '@/shared/composables/useEntryLoader'
import DirectoryLandscape from '@/shared/components/DirectoryLandscape.vue'

const props = defineProps({
  links: Boolean,
  count: Number,
  groups: Number,
  indexLabel: String,
  options: Array,
  active: String,
  resultKey: String,
  heading: String,
  matches: Number,
  placeholder: String,
  loading: Boolean,
  error: String,
  empty: String,
})
const emit = defineEmits(['select', 'retry', 'reset'])
const compact = defineModel('compact', { type: Boolean, default: false })
const search = defineModel('search', { type: String, default: '' })
const { get } = useI18nStore()
const field = ref(null)
const results = ref(null)

// 只在切换分组、层级、排序、页码或视图时让结果依次浮现，输入搜索词时保持稳定。
watch(
  [() => props.active, () => props.resultKey, compact],
  (_, __, onCleanup) => {
    if (prefersReducedMotion() || !results.value?.animate || document.querySelector('dialog[open]')) {
      return
    }
    const items = [...results.value.querySelectorAll('article, .feedback')].slice(0, 9)
    const motions = items.map((item, i) =>
      item.animate(
        [
          { opacity: 0.15, translate: '0 12px' },
          { opacity: 1, translate: '0 0' },
        ],
        {
          duration: 320,
          delay: i * 24,
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'backwards',
        },
      ),
    )
    onCleanup(() => motions.forEach((motion) => motion.cancel()))
  },
  { flush: 'post' },
)
const modes = [
  { label: 'directory_cards', icon: 'fa-table-cells-large', compact: false },
  { label: 'directory_list', icon: 'fa-list', compact: true },
]

function clear() {
  search.value = ''
  field.value?.focus()
}
const row = ref(null)
const expanded = ref(false)
const showTop = ref(false)
function choose(key) {
  expanded.value = false
  emit('select', key)
}
// 从文章标签或云图跳回时，也让选中的领域进入横向滚动区。
watchEffect(() => {
  const container = row.value
  const index = props.options.findIndex((item) => item.key === props.active)
  if (!container || expanded.value || index < 0) return
  nextTick(() => {
    const button = container.children[index]
    if (button && container.scrollWidth > container.clientWidth) {
      container.scrollLeft = button.offsetLeft - (container.clientWidth - button.clientWidth) / 2
    }
  })
})
function updateTop() {
  showTop.value = window.scrollY > window.innerHeight * 0.65
}
function toTop() {
  window.scrollTo({
    top: 0,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
onMounted(() => {
  updateTop()
  window.addEventListener('scroll', updateTop, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', updateTop))
</script>

<style scoped>
@font-face {
  font-family: 'Directory Icons';
  font-weight: 900;
  font-display: block;
  src: url('../../assets/fonts/fa-directory.woff2') format('woff2');
}
.directory :deep(.fas) {
  font-family: 'YoungBlog FA Solid', 'Directory Icons', sans-serif !important;
}
.expand {
  display: none;
}
.to-top {
  position: fixed;
  bottom: 1.3rem;
  right: 1.1rem;
  z-index: 5;
  color: var(--rose);
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: #fffaf5;
  box-shadow: var(--shadow);
}
.directory {
  --ink: #18283d;
  --muted: #455368;
  --rose: #a32f5b;
  --rule: #2432482b;
  --shadow: 0 6px 20px #1a20301c;
  width: min(1200px, calc(100% - 172px));
  margin: 90px auto 4rem;
  color: var(--ink);
}
/* 整页共用一层浅色底，让题图、索引和正文之间透出连续的轮播背景。 */
.directory::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(100% 72% at 88% 0%, #ffd6e838, transparent 64%),
    radial-gradient(85% 70% at 0 8%, #c9f6e632, transparent 60%),
    linear-gradient(180deg, #ffffff94, #fffcf9b3 50%, #ffffffa3);
}
:where(.directory) :deep(:where(button)),
input {
  color: inherit;
  font: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.directory :deep(:focus-visible) {
  outline: 3px solid #a43e70;
  outline-offset: 2px;
}
.banner,
.index,
.results {
  border: 1px solid transparent;
}
.banner {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 2.2rem;
  padding: 1.55rem 2.25rem;
  border-bottom-color: var(--rule);
  min-height: 10.4rem;
}
.landscape {
  --offset: 0rem;
  --fade: transparent 0%, #0003 21%, black 46%;
  position: absolute;
  right: calc(-1 * var(--offset));
  top: 50%;
  transform: translateY(-50%);
  z-index: -1;
  height: 100%;
  width: auto;
  mask-image:
    linear-gradient(90deg, var(--fade), black calc(100% - var(--offset) - 7rem), transparent calc(100% - var(--offset))),
    radial-gradient(ellipse 52% 56% at 60% 50%, black 48%, transparent);
  mask-composite: intersect;
}
.masthead {
  position: relative;
}
.eyebrow,
.directory-stats,
.directory-stats span,
.toolbar,
.tools,
.lookup,
.view,
.index-heading,
.options button,
h2 {
  display: flex;
  align-items: center;
}
.eyebrow {
  gap: 0.7rem;
  color: var(--muted);
  font:
    700 0.72rem/1.3 'Segoe UI',
    sans-serif;
  letter-spacing: 0.24em;
}
.eyebrow::before {
  content: '';
  height: 1px;
  width: 1.9rem;
  background: linear-gradient(90deg, #d95780, #9984c95c);
}
h1 {
  font-size: 2.8rem;
  line-height: 1.14;
  margin: 0.4rem 0 0.65rem;
  color: var(--ink);
  font-weight: 900;
  letter-spacing: 0.02em;
}
@media (forced-colors: none) {
  h1 span {
    background: linear-gradient(105deg, var(--ink), #17324f 48%, #bf3868);
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }
}
.directory-stats {
  gap: 1rem;
  font-size: 0.92rem;
  color: var(--muted);
}
.directory-stats span {
  gap: 0.36rem;
}
.directory-stats span + span:before {
  content: '';
  height: 0.84rem;
  width: 1px;
  background: #28364c40;
  margin-right: 0.64rem;
}
.directory-stats b {
  font:
    700 1.04rem 'Segoe UI',
    sans-serif;
  color: var(--ink);
}
.workspace {
  display: grid;
  grid-template-columns: 15rem minmax(0, 1fr);
  align-items: start;
  gap: 1.25rem;
  margin-top: 1.25rem;
}
.index {
  position: sticky;
  border-right-color: var(--rule);
  top: 80px;
  padding: 1.1rem;
  max-height: calc(100dvh - 98px);
  overflow: auto;
  scrollbar-width: thin;
}
.index-heading {
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
  padding: 0.22rem 0.3rem 1rem;
}
h2 {
  font-size: 1.24rem;
  color: var(--ink);
  gap: 0.65rem;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.index h2 {
  font-size: 1.12rem;
}
h2:before {
  content: '';
  width: 4px;
  height: 1em;
  background: linear-gradient(#ea82a0, #b692dc);
  border-radius: 9px;
  flex: none;
}
.options {
  display: grid;
  gap: 0.28rem;
  position: relative;
}
.options button {
  position: relative;
  min-height: 44px;
  padding: 0.52rem 0.82rem;
  gap: 0.78rem;
  text-align: left;
  transition:
    background 0.18s,
    color 0.18s;
  font-weight: 600;
}
.options i {
  font-size: 0.96rem;
  width: 1.14rem;
  text-align: center;
  color: #8076ab;
}
.options button:nth-child(3n) i {
  color: #3d88a7;
}
.options button:nth-child(3n + 1) i {
  color: #478c80;
}
.options button:nth-child(4n + 1) i {
  color: #bf6789;
}
.options button span,
h2 span {
  border-radius: 9px;
  padding: 0.14rem 0.5rem;
  font:
    600 0.8rem/1.35 'Segoe UI',
    sans-serif;
  color: var(--muted);
}
.options button span {
  margin-left: auto;
}
.options button:hover {
  background: linear-gradient(90deg, #ffffff70, transparent);
}
.options button[aria-pressed='true'] {
  background: linear-gradient(90deg, #f595b441, transparent);
  color: var(--rose);
}
.options button[aria-pressed='true']::before {
  content: '';
  position: absolute;
  inset: 18% auto 18% 0;
  width: 3px;
  border-radius: 3px;
  background: #d74978;
}
.options button[aria-pressed='true'] i {
  color: var(--rose);
}
.options button[aria-pressed='true'] span,
h2 span {
  color: var(--rose);
  background: #ed669320;
}
.results {
  padding: 1.25rem 1.4rem 1.4rem;
  min-width: 0;
}
.toolbar {
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  padding-bottom: 1.1rem;
  border-bottom: 1px solid var(--rule);
  margin-bottom: 1.1rem;
}
.tools {
  gap: 0.75rem;
}
.lookup,
.view {
  border: 1px solid transparent;
  border-radius: 12px;
  height: 42px;
  color: var(--muted);
}
.lookup {
  border-color: var(--rule);
  background: #ffffff70;
  width: clamp(13rem, 19vw, 18rem);
  padding-left: 0.85rem;
  gap: 0.55rem;
  font-size: 0.9rem;
}
.lookup:focus-within {
  background: #ffffffc9;
  border-color: #c65b85;
  box-shadow: 0 0 0 3px #db719520;
}
input {
  cursor: text;
  flex: 1;
  min-width: 0;
  height: 100%;
  outline: none !important;
  color: var(--ink);
}
input::-webkit-search-cancel-button {
  display: none;
}
.lookup button {
  width: 36px;
  height: 100%;
}
.view {
  padding: 3px;
  gap: 2px;
}
.view button {
  width: 36px;
  height: 34px;
  border-radius: 9px;
  display: grid;
  place-items: center;
}
.view button:hover,
.lookup button:hover {
  color: var(--rose);
}
.view button[aria-pressed='true'] {
  background: #ef749d30;
  color: var(--rose);
}
.feedback {
  min-height: 17rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  color: var(--muted);
  text-align: center;
}
.feedback i {
  color: #ad94bc;
  font-size: 2rem;
}
.feedback button {
  color: var(--rose);
  background: #ffe4ed;
  padding: 0.6rem 1.4rem;
  border-radius: 16px;
}
@media (max-width: 1100px) {
  .directory {
    width: calc(100% - 112px);
    margin-left: 88px;
  }
  .workspace {
    grid-template-columns: 13rem minmax(0, 1fr);
    gap: 1rem;
  }
  .index {
    padding: 0.8rem;
  }
  .landscape {
    --offset: 4rem;
    --fade: transparent 22%, black 62%;
  }
  .tools {
    gap: 0.48rem;
  }
}
@media (max-width: 960px) {
  .directory {
    width: calc(100% - 40px);
    margin: 82px auto 4rem;
  }
  .workspace {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-top: 1rem;
  }
  .index,
  .results {
    width: 100%;
  }
  .index {
    position: static;
    border-right-color: transparent;
    border-bottom-color: var(--rule);
    max-height: none;
    padding: 1rem 1.1rem 0.7rem;
  }
  .index-heading {
    padding: 0 0 0.52rem;
    justify-content: flex-start;
  }
  .index-heading h2 {
    margin-right: auto;
  }
  .expand {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 11px;
    background: #ffffff54;
    color: var(--muted);
  }
  .options.expanded {
    flex-wrap: wrap;
  }
  .options.expanded button {
    flex: auto;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .options {
    display: flex;
    gap: 0.5rem;
    overflow: auto;
    scrollbar-width: thin;
    padding: 4px;
  }
  .options button {
    flex: none;
    gap: 0.52rem;
    border: 1px solid transparent;
  }
  .options button[aria-pressed='true'] {
    background: linear-gradient(0deg, #f595b439, transparent) no-repeat;
  }
  .options button[aria-pressed='true']::before {
    inset: auto 6% 0;
    width: auto;
    height: 2px;
  }
  .results {
    padding-left: 4rem;
  }
  .to-top {
    right: 1rem;
    bottom: 1rem;
  }
  .banner {
    min-height: 9.5rem;
    padding: 1.3rem 1.65rem;
  }
}
@media (max-width: 720px) {
  .directory {
    width: calc(100% - 24px);
    margin: 76px auto 5rem;
  }
  .banner {
    padding: 1.25rem;
    gap: 0.6rem;
    min-height: 9.4rem;
  }
  .landscape {
    --offset: 8rem;
    --fade: transparent 45%, black 72%;
    mask-image:
      linear-gradient(90deg, var(--fade), black calc(100% - var(--offset) - 3rem), transparent calc(100% - var(--offset))),
      linear-gradient(transparent, black 20%, black 62%, transparent);
  }
  h1 {
    font-size: 2.1rem;
  }
  .directory-stats {
    font-size: 0.86rem;
    gap: 0.65rem;
  }
  .directory-stats span + span:before {
    margin-right: 0.3rem;
  }
  .results {
    padding: 1.1rem 0.9rem;
  }
  .toolbar {
    gap: 0.85rem;
  }
  .tools {
    width: 100%;
  }
  .lookup {
    flex: 1;
    min-width: 0;
    font-size: 1rem;
  }
  .view button {
    width: 34px;
  }
  .index {
    padding: 0.82rem 0.95rem 0.45rem;
  }
  .options {
    margin: 0 -0.95rem;
    padding: 4px 0.95rem;
    scrollbar-width: none;
  }
  .options button {
    min-height: 40px;
  }
}
@media (max-width: 480px) {
  .landscape {
    --offset: 6.8rem;
    --fade: transparent 53%, black 73%;
  }
  .directory-stats {
    width: max-content;
    white-space: nowrap;
  }
  .masthead {
    min-width: 0;
  }
  .directory-stats b {
    font-size: 1rem;
  }
  .banner {
    min-height: 9.2rem;
  }
  .directory-stats {
    text-shadow: 0 1px 3px #fff;
  }
}
@media (max-width: 370px) {
  .links h1 {
    font-size: 1.78rem;
  }
  .landscape {
    --fade: transparent 58%, black 76%;
  }
  .index-heading {
    gap: 0.25rem;
  }
  .lookup {
    gap: 0.36rem;
    padding-left: 0.65rem;
  }
}
</style>

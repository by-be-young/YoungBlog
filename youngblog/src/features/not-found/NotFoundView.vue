<!-- NotFoundView.vue - 404 页面：无效文章与未知路由的落地视图 -->
<template>
  <main class="not-found-page">
    <section class="not-found-card" role="region" aria-labelledby="not-found-heading">
      <p class="not-found-kicker" aria-hidden="true">ERROR · 404</p>

      <h1 id="not-found-heading" class="not-found-title">
        {{ i18n.currentTranslations.not_found_title }}
      </h1>

      <p class="not-found-desc">{{ i18n.currentTranslations.not_found_desc }}</p>

      <p class="not-found-path">
        <span class="not-found-path-label">{{ i18n.currentTranslations.not_found_requested }}</span>
        <code class="not-found-path-value">{{ requestedPath }}</code>
      </p>

      <div class="not-found-actions">
        <router-link class="not-found-btn not-found-btn--primary" to="/">
          <i class="fas fa-house" aria-hidden="true"></i>
          <span>{{ i18n.currentTranslations.not_found_home }}</span>
        </router-link>

        <button type="button" class="not-found-btn" @click="openSearch">
          <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
          <span>{{ i18n.currentTranslations.not_found_search }}</span>
        </button>

        <button type="button" class="not-found-btn" @click="goBack">
          <i class="fas fa-arrow-left" aria-hidden="true"></i>
          <span>{{ i18n.currentTranslations.not_found_back }}</span>
        </button>
      </div>

      <div v-if="recentBlogs.length" class="not-found-recent">
        <h2 class="not-found-recent-title">{{ i18n.currentTranslations.not_found_recent }}</h2>
        <ul class="not-found-recent-list">
          <li v-for="blog in recentBlogs" :key="blog.id" class="not-found-recent-item">
            <router-link class="not-found-recent-link" :to="`/blog/${blog.id}`">
              {{ blog.title }}
            </router-link>
            <time v-if="blog.date" class="not-found-recent-date" :datetime="blog.date">
              {{ blog.date }}
            </time>
          </li>
        </ul>
      </div>
    </section>
  </main>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { useBlogStore } from '@/shared/stores/blogStore'

const route = useRoute()
const router = useRouter()
const i18n = useI18nStore()
const blogStore = useBlogStore()

const requestedPath = computed(() => {
  const from = Array.isArray(route.query.from) ? route.query.from[0] : route.query.from
  return typeof from === 'string' && from ? from : route.fullPath || '/'
})

const recentBlogs = computed(() => blogStore.latestBlogs.slice(0, 5))

const openSearch = () => {
  window.dispatchEvent(new CustomEvent('toggle-search'))
}

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
    return
  }
  router.push('/')
}

onMounted(() => {
  blogStore.fetchBlogs()
})
</script>

<style scoped>
.not-found-page {
  position: relative;
  z-index: 2;
  min-height: 72vh;
  padding: 7.5rem 1.25rem 4rem;
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.not-found-card {
  width: 100%;
  max-width: 46rem;
  padding: 2rem 2.2rem 1.8rem;
  border-radius: 1.25rem;
  border: 1px solid var(--notice-line);
  background:
    radial-gradient(110% 120% at 100% 0%, var(--notice-accent-wash), transparent 60%),
    var(--notice-paper);
  box-shadow:
    var(--notice-shadow),
    0 1px 0 var(--notice-inset) inset;
  backdrop-filter: blur(14px) saturate(1.1);
  -webkit-backdrop-filter: blur(14px) saturate(1.1);
}

.not-found-kicker {
  margin: 0 0 0.6rem;
  font-family: var(--font-ui, -apple-system, 'Segoe UI', 'PingFang SC', sans-serif);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: var(--notice-ink-faint);
}

.not-found-title {
  margin: 0 0 0.7rem;
  font-size: clamp(1.9rem, 4vw, 2.6rem);
  font-weight: 900;
  line-height: 1.12;
  background: linear-gradient(100deg, var(--notice-accent-deep) 0%, var(--notice-accent-strong) 60%, var(--notice-accent) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
}

.not-found-desc {
  margin: 0 0 1rem;
  color: var(--notice-ink-soft);
  font-size: 1.02rem;
  line-height: 1.8;
}

.not-found-path {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin: 0 0 1.35rem;
  font-size: 0.9rem;
  color: var(--notice-ink-faint);
}

.not-found-path-value {
  padding: 0.2rem 0.55rem;
  border-radius: 0.5rem;
  border: 1px solid var(--notice-line);
  background: var(--notice-paper-muted);
  color: var(--notice-accent-deep);
  font-family: 'Comic Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.86rem;
  overflow-wrap: anywhere;
}

.not-found-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-bottom: 1.6rem;
}

.not-found-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.55rem 1rem;
  border-radius: 999px;
  border: 1px solid var(--notice-line-strong);
  background: var(--notice-paper-solid);
  color: var(--notice-ink);
  font-size: 0.94rem;
  font-weight: 600;
  line-height: 1.4;
  text-decoration: none;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, color 0.18s ease;
}

.not-found-btn:hover {
  transform: translateY(-1px);
  border-color: var(--notice-accent-veil);
  background: var(--notice-accent-100);
  color: var(--notice-accent-deep);
}

.not-found-btn:focus-visible {
  outline: 2px solid var(--notice-accent-strong);
  outline-offset: 2px;
}

.not-found-btn--primary {
  border-color: transparent;
  background: linear-gradient(120deg, var(--notice-accent-300), var(--notice-accent-200));
  color: var(--notice-on-accent);
}

.not-found-btn--primary:hover {
  background: linear-gradient(120deg, var(--notice-accent-400), var(--notice-accent-300));
  color: var(--notice-on-accent);
}

.not-found-recent {
  padding-top: 1.2rem;
  border-top: 1px dashed var(--notice-line-strong);
}

.not-found-recent-title {
  margin: 0 0 0.7rem;
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--notice-ink-soft);
}

.not-found-recent-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.not-found-recent-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 0.5rem 0.65rem;
  border-radius: 0.7rem;
  transition: background 0.18s ease;
}

.not-found-recent-item:hover {
  background: var(--notice-accent-wash);
}

.not-found-recent-link {
  color: var(--notice-ink);
  font-size: 0.96rem;
  line-height: 1.55;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.not-found-recent-link:hover {
  color: var(--notice-accent-deep);
}

.not-found-recent-date {
  flex: 0 0 auto;
  font-size: 0.8rem;
  color: var(--notice-ink-faint);
  font-variant-numeric: tabular-nums;
}

@media (max-width: 600px) {
  .not-found-page {
    padding: 6.5rem 1rem 3rem;
  }

  .not-found-card {
    padding: 1.5rem 1.2rem 1.4rem;
  }

  .not-found-recent-item {
    flex-direction: column;
    gap: 0.15rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .not-found-btn,
  .not-found-recent-item {
    transition: none;
  }
}
</style>
import { createRouter, createWebHashHistory } from 'vue-router'
import { useI18nStore } from '@/shared/stores/i18nStore'
import { applySitePageMeta, currentPageUrl, toOgLocale } from '@/shared/composables/usePageMeta'

const routes = [
  {
    path: '/',
    name: 'Home',
    component: () => import('../features/home/HomeView.vue'),
    meta: { titleKey: 'home' }
  },
  {
    path: '/archive',
    name: 'Archive',
    component: () => import('../features/archive/ArchiveView.vue'),
    meta: { titleKey: 'archive' }
  },
  {
    path: '/categories',
    name: 'Categories',
    component: () => import('../features/categories/CategoriesView.vue'),
    meta: { titleKey: 'categories' }
  },
  {
    path: '/quick-links',
    name: 'QuickLinks',
    component: () => import('../features/quick-links/QuickLinksView.vue'),
    meta: { titleKey: 'quicklinks' }
  },
  {
    path: '/series',
    name: 'Series',
    component: () => import('../features/series/SeriesView.vue'),
    meta: { titleKey: 'series' }
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('../features/about/AboutView.vue'),
    meta: { titleKey: 'about' }
  },
  {
    path: '/announcements',
    name: 'Announcements',
    component: () => import('../features/announcements/AnnouncementsView.vue'),
    meta: { titleKey: 'announcements_title' }
  },
  {
    path: '/blog/:id',
    name: 'BlogDetail',
    component: () => import('../features/blog-detail/BlogDetailView.vue'),
    meta: { titleKey: 'blog_detail_fallback_title' }
  },
  // 兼容旧链接：/blog-detail.html?id=xxx → /blog/xxx
  {
    path: '/blog-detail.html',
    name: 'BlogDetailLegacy',
    redirect: to => {
      const id = to.query.id
      if (id) {
        return { path: `/blog/${id}` }
      }
      return { name: 'NotFound' }
    }
  },
  // 无效文章与未知路径：展示 404 视图，不再静默回首页
  {
    path: '/404',
    name: 'NotFound',
    component: () => import('../features/not-found/NotFoundView.vue'),
    meta: { titleKey: 'not_found_title' }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFoundCatchAll',
    component: () => import('../features/not-found/NotFoundView.vue'),
    meta: { titleKey: 'not_found_title' }
  }
]

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' }
    }
    return { top: 0 }
  }
})

// 全局前置守卫：按当前语言设置页面标题与站点级元数据
function applyRouteMeta(to) {
  if (typeof document === 'undefined') return
  const key = to?.meta?.titleKey
  let title = ''
  let siteName = 'YoungBlog'
  let description = ''
  let author = ''
  let locale = toOgLocale('zh')
  try {
    const i18n = useI18nStore()
    if (key) title = i18n.currentTranslations[key] || ''
    siteName = i18n.currentTranslations.brand || siteName
    description = i18n.get('seo_site_description')
    author = i18n.get('seo_author')
    locale = toOgLocale(i18n.getLang())
  } catch {
    title = ''
  }
  const pageTitle = title ? `${title} | YoungBlog` : 'YoungBlog'
  const noindex = to?.name === 'NotFound' || to?.name === 'NotFoundCatchAll'
  applySitePageMeta({
    title: pageTitle,
    description,
    url: currentPageUrl(to?.path || '/'),
    siteName,
    author,
    locale,
    noindex,
  })
}

router.beforeEach((to) => {
  applyRouteMeta(to)
})

if (typeof window !== 'undefined') {
  window.addEventListener('site:languageChanged', () => {
    const current = router.currentRoute.value
    // 文章详情页的标题、描述与 JSON-LD 由文章数据决定，不随界面语言重置
    if (current.name === 'BlogDetail') return
    applyRouteMeta(current)
  })
}

export default router
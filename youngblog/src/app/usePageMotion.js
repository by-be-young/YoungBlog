import { nextTick, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { prefersReducedMotion } from '@/shared/composables/useEntryLoader'

const order = ['Home', 'Archive', 'Categories', 'Series', 'QuickLinks']

export function usePageMotion(main) {
  const router = useRouter()
  let snapshot
  let entrances = []
  const pending = new Map()

  function release(to) {
    const paint = pending.get(to)
    if (!paint) return
    pending.delete(to)
    nextTick(paint)
  }
  const offAfter = router.afterEach(release)
  const offError = router.onError((_, to) => release(to))

  // 在异步页面加载完成后才抓取旧画面。只等 Vue 提交新 DOM，不等动画播完。
  const removeGuard = router.beforeResolve((to, from) => {
    if (!from.name || to.path === from.path) return
    snapshot?.skipTransition()
    if (!document.startViewTransition || document.hidden || prefersReducedMotion()) return

    return new Promise((resume) => {
      const painted = new Promise((paint) => pending.set(to, paint))
      try {
        const transition = document.startViewTransition(() => {
          resume()
          return painted
        })
        snapshot = transition
        transition.finished.finally(() => {
          if (snapshot === transition) snapshot = null
        })
      } catch {
        // 浏览器拒绝创建快照时，仍然正常导航并播放内容入场。
        release(to)
        resume()
      }
    })
  })

  function stopEntrances() {
    entrances.forEach((motion) => motion.cancel())
    entrances = []
  }

  // 同一页面的筛选、分页和锚点不触发全页过渡。首页已有独立的封面入场。
  watch(
    router.currentRoute,
    (to, from) => {
      if (!from.name || to.path === from.path) return
      stopEntrances()
      if (!main.value?.animate || prefersReducedMotion()) return
      const layers = main.value.querySelectorAll('[data-page-enter]')
      if (!layers.length) {
        if (!snapshot) {
          entrances.push(main.value.animate([{ opacity: 0.2 }, { opacity: 1 }], 260))
        }
        return
      }
      const start = order.indexOf(from.name)
      const end = order.indexOf(to.name)
      const direction = start < 0 || end < 0 ? 0 : Math.sign(end - start)
      const offset = direction * (window.innerWidth <= 960 ? 12 : window.innerWidth <= 1280 ? 20 : 36)
      layers.forEach((layer, i) => {
        const motion = layer.animate(
          [
            { opacity: 0, translate: `${offset}px ${direction ? 8 : 18}px` },
            { opacity: 1, translate: '0 0' },
          ],
          {
            duration: 460,
            delay: Math.min(i, 3) * 48,
            easing: 'cubic-bezier(.2,.8,.2,1)',
            fill: 'backwards',
          },
        )
        entrances.push(motion)
      })
    },
    { flush: 'post' },
  )

  onUnmounted(() => {
    removeGuard()
    offAfter()
    offError()
    pending.forEach((paint) => paint())
    pending.clear()
    snapshot?.skipTransition()
    stopEntrances()
  })
}

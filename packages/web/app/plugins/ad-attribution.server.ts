import { isMarketingTrackingRoute } from '~/utils/marketingTrackingRoute'

export default defineNuxtPlugin(async () => {
  const route = useRoute()
  // Nuxt 会为错误页重新执行插件。无匹配路由或已进入错误渲染时不再触发归因。
  if (useError().value || !route.matched.length || !isMarketingTrackingRoute(route.fullPath)) return
  await useAdAttribution().resolve(route)
})

export default defineNuxtPlugin(async () => {
  const router = useRouter()
  const tracking = useTracking()

  const error = useError()
  if (!error.value && router.currentRoute.value.matched.length) await tracking.trackPageView()
  router.afterEach((to, _from, failure) => {
    if (!failure && to.matched.length) void tracking.trackPageView()
  })
})

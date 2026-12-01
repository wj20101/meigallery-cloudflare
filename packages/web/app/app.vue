<script setup lang="ts">
import { buildAbsoluteSeoUrl, buildCanonicalUrl, buildJsonLdScript, buildWebSiteJsonLd, normalizeSeoSiteUrl } from '~/utils/seoMetadata'

const { fetchSettings, siteName, seoTitle, seoKeywords, siteDescription, ogTitle, ogDescription, ogImage, siteIcon } = useSiteSettings()
const { fetchUser } = useAuth()
const config = useRuntimeConfig()
const route = useRoute()
const isDevEnvironment = computed(() => config.public.appEnv !== 'production')
const siteUrl = computed(() => normalizeSeoSiteUrl(config.public.siteUrl))
const canonicalUrl = computed(() => buildCanonicalUrl(siteUrl.value, route.fullPath))
const ogImageUrl = computed(() => buildAbsoluteSeoUrl(siteUrl.value, ogImage.value) || undefined)
const webSiteJsonLd = computed(() => buildJsonLdScript(buildWebSiteJsonLd({
  siteUrl: siteUrl.value,
  siteName: siteName.value,
  description: siteDescription.value,
  logoUrl: siteIcon.value,
  keywords: seoKeywords.value,
})))

// 服务端能读取 HttpOnly 会话。水合复用本次请求的结果，纯客户端入口自行恢复登录态。
const hasSession = import.meta.client || /(?:^|;\s*)mei_session\s*=\s*[^;\s]+/.test(useRequestHeaders(['cookie']).cookie ?? '')
await Promise.all([
  fetchSettings(),
  callOnce('initial-web-session', async () => {
    if (hasSession) await fetchUser()
  }),
])

// 全局 SEO meta（子页面可覆盖）
useHead(() => ({
  title: seoTitle.value,
  meta: [
    ...(isDevEnvironment.value ? [{ name: 'robots', content: 'noindex, nofollow' }] : []),
    ...(seoKeywords.value.length ? [{ key: 'keywords', name: 'keywords', content: seoKeywords.value.join(', ') }] : []),
  ],
  link: [
    { rel: 'canonical', href: canonicalUrl.value },
    ...(siteIcon.value
      ? [
        { rel: 'icon', href: siteIcon.value },
        { rel: 'shortcut icon', href: siteIcon.value },
        { rel: 'apple-touch-icon', href: siteIcon.value },
      ] as const
      : []),
  ],
  script: route.path === '/'
    ? [webSiteJsonLd.value]
    : [],
}))

useSeoMeta({
  description: () => siteDescription.value,
  ogTitle: () => ogTitle.value,
  ogDescription: () => ogDescription.value || siteDescription.value,
  ogImage: () => ogImageUrl.value,
  ogUrl: () => canonicalUrl.value,
  ogType: 'website',
  twitterCard: 'summary_large_image',
})
</script>

<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>

<script setup lang="ts">
import type { MarketingPageSummary } from '~/composables/useMarketingLandingPages'

definePageMeta({ layout: 'admin' })
useHead({ title: '落地页草稿', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

const marketing = useMarketingLandingPages()
const { data: workspaceResult, error: workspaceError, status: workspaceStatus, refresh: refreshWorkspaces } = await useAsyncData(
  'marketing-workspaces-for-page-list',
  () => marketing.listWorkspaces(),
)

const workspaces = computed(() => workspaceResult.value?.data ?? [])
const workspaceId = ref('')
const statusFilter = ref('')
const search = ref('')
const pages = ref<MarketingPageSummary[]>([])
const loading = ref(false)
const loadError = ref('')
const nextCursor = ref<string | null>(null)
let requestNumber = 0
let appliedSearch = ''

watch(workspaces, (items) => {
  if (!workspaceId.value || !items.some(item => item.id === workspaceId.value)) {
    workspaceId.value = items.find(item => item.status === 'active')?.id ?? ''
  }
}, { immediate: true })

watch([workspaceId, statusFilter], () => loadPages(), { immediate: true })

async function loadPages(append = false): Promise<void> {
  if (append && (loading.value || !nextCursor.value)) return
  const currentRequest = ++requestNumber
  if (!append) {
    pages.value = []
    nextCursor.value = null
    appliedSearch = search.value.trim()
  }
  loadError.value = ''
  loading.value = Boolean(workspaceId.value)
  if (!workspaceId.value) return
  try {
    const result = await marketing.listPages({
      workspaceId: workspaceId.value,
      status: statusFilter.value || undefined,
      query: appliedSearch || undefined,
      cursor: nextCursor.value ?? undefined,
    })
    if (currentRequest !== requestNumber) return
    pages.value = append ? [...pages.value, ...result.data] : result.data
    nextCursor.value = result.meta?.nextCursor ?? null
  }
  catch (error) {
    if (currentRequest !== requestNumber) return
    loadError.value = resolveApiErrorMessage(error, '页面草稿加载失败')
  }
  finally {
    if (currentRequest === requestNumber) loading.value = false
  }
}

function formatDate(value: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : '—'
}

function statusLabel(value: string): string {
  const labels: Record<string, string> = {
    draft: '草稿',
    review: '复核中',
    publishing: '发布中',
    published: '已发布',
    unpublished: '已下线',
    archived: '已归档',
  }
  return labels[value] ?? value
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div><p class="text-xs font-semibold tracking-[0.18em] text-violet-600">MARKETING WORKSPACE</p><h1 class="mt-2 text-2xl font-bold text-gray-950">落地页草稿</h1><p class="mt-2 text-sm leading-6 text-gray-600">管理从模板复制出的版本化页面文档。Stage A 只开放草稿保存和校验，不开放发布。</p></div>
      <nav class="flex flex-wrap gap-2 text-sm"><NuxtLink to="/admin/marketing/templates" class="rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 hover:bg-gray-50">全部模板</NuxtLink><span class="rounded-lg bg-gray-950 px-4 py-2 font-medium text-white">页面草稿</span></nav>
    </header>

    <div class="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950"><strong>当前阶段：</strong>草稿采用乐观锁 revision，保存操作写审计日志；公开渲染开关、不可变发布版本、独立营销域名和投递队列尚未启用。</div>

    <div v-if="workspaceError" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{{ resolveApiErrorMessage(workspaceError, '工作区加载失败') }}<button class="ml-2 font-semibold underline" @click="refreshWorkspaces()">重试</button></div>

    <section class="flex min-w-0 flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 lg:flex-row lg:items-end">
      <label class="min-w-0 flex-1"><span class="mb-1 block text-xs font-medium text-gray-500">工作区</span><select v-model="workspaceId" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"><option value="">请选择工作区</option><option v-for="workspace in workspaces" :key="workspace.id" :value="workspace.id">{{ workspace.name }} · {{ workspace.permissionSet }}</option></select></label>
      <label class="min-w-0 flex-1"><span class="mb-1 block text-xs font-medium text-gray-500">状态</span><select v-model="statusFilter" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"><option value="">全部状态</option><option value="draft">草稿</option><option value="review">复核中</option><option value="published">已发布</option><option value="unpublished">已下线</option><option value="archived">已归档</option></select></label>
      <form class="flex min-w-0 flex-[1.6] gap-2" @submit.prevent="loadPages()"><label class="min-w-0 flex-1"><span class="mb-1 block text-xs font-medium text-gray-500">搜索页面</span><input v-model.trim="search" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="标题或短码" /></label><button class="mt-5 min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700">搜索</button></form>
      <button :disabled="loading" class="min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 disabled:opacity-50" @click="loadPages()">刷新</button>
    </section>

    <section class="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3"><h2 class="font-semibold text-gray-950">页面列表</h2><span class="text-xs text-gray-500">{{ pages.length }} 个结果</span></div>
      <div v-if="workspaceStatus === 'pending' || (loading && !pages.length)" class="px-5 py-16 text-center text-sm text-gray-500">正在载入页面草稿…</div>
      <div v-else-if="loadError && !pages.length" class="m-4 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{{ loadError }}</div>
      <div v-else-if="!workspaces.length" class="px-5 py-16 text-center"><h2 class="font-semibold text-gray-950">尚未创建营销工作区</h2><p class="mt-2 text-sm text-gray-500">从完整模板库复制任意模板时会创建工作区和第一个草稿。</p><NuxtLink to="/admin/marketing/templates" class="mt-4 inline-flex rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white">进入模板库</NuxtLink></div>
      <div v-else-if="!pages.length" class="px-5 py-16 text-center"><h2 class="font-semibold text-gray-950">当前工作区没有匹配页面</h2><p class="mt-2 text-sm text-gray-500">可以调整筛选，或从模板库创建新草稿。</p><NuxtLink to="/admin/marketing/templates" class="mt-4 inline-flex rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-700">浏览 63 个模板</NuxtLink></div>
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[980px] divide-y divide-gray-200 text-sm"><thead class="bg-gray-50 text-left text-xs font-medium text-gray-600"><tr><th class="px-4 py-3">页面</th><th class="px-4 py-3">状态</th><th class="px-4 py-3">来源模板</th><th class="px-4 py-3">版本</th><th class="px-4 py-3">公开标识</th><th class="px-4 py-3">更新时间</th><th class="px-4 py-3 text-right">操作</th></tr></thead><tbody class="divide-y divide-gray-100"><tr v-for="page in pages" :key="page.id" class="hover:bg-gray-50/70"><td class="px-4 py-4"><p class="font-medium text-gray-950">{{ page.title }}</p><p class="mt-1 font-mono text-xs text-gray-500">/{{ page.slug }}</p></td><td class="px-4 py-4"><span class="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-700 ring-1 ring-inset ring-amber-200">{{ statusLabel(page.status) }}</span></td><td class="px-4 py-4 font-mono text-xs text-gray-600">{{ page.sourceTemplateCatalogId ?? '空白页' }}<span v-if="page.sourceTemplateVersion"> · v{{ page.sourceTemplateVersion }}</span></td><td class="px-4 py-4 text-xs text-gray-600">revision {{ page.revision }}</td><td class="px-4 py-4 font-mono text-xs text-gray-500">{{ page.publicId }}</td><td class="whitespace-nowrap px-4 py-4 text-xs text-gray-500">{{ formatDate(page.updatedAt) }}</td><td class="px-4 py-4 text-right"><NuxtLink :to="`/admin/marketing/pages/${page.id}`" class="font-medium text-violet-600 hover:underline">打开草稿</NuxtLink></td></tr></tbody></table>
      </div>
      <div v-if="nextCursor" class="flex items-center justify-center gap-3 border-t border-gray-100 p-3">
        <span v-if="loadError" role="alert" class="text-sm text-rose-700">{{ loadError }}</span>
        <button :disabled="loading" class="min-h-10 rounded-lg border border-gray-300 px-4 text-sm disabled:opacity-50" @click="loadPages(true)">{{ loading ? '正在加载…' : '加载更多' }}</button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { MarketingTemplateManifest } from '@meigallery/shared'

definePageMeta({ layout: 'admin' })
useHead({ title: '落地页模板库', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

const route = useRoute()
const toast = useToast()
const marketing = useMarketingLandingPages()

const { data: metaResult, error: metaError, status: metaStatus, refresh: refreshMeta } = await useAsyncData(
  'marketing-catalog-meta',
  () => marketing.getCatalogMeta(),
)
const { data: templateResult, error: templateError, status: templateStatus, refresh: refreshTemplates } = await useAsyncData(
  'marketing-template-library-all',
  () => marketing.listTemplates({ pageSize: 100 }),
)
const { data: workspaceResult, error: workspaceError, refresh: refreshWorkspaces } = await useAsyncData(
  'marketing-workspaces-for-template-library',
  () => marketing.listWorkspaces(),
)

const templates = computed(() => templateResult.value?.data ?? [])
const meta = computed(() => metaResult.value?.data ?? null)
const workspaces = computed(() => workspaceResult.value?.data ?? [])
const writableWorkspaces = computed(() => workspaces.value.filter(workspace =>
  workspace.status === 'active' && (workspace.permissionSet === 'owner' || workspace.permissionSet === 'operator'),
))
const selectedWorkspaceId = ref('')
const selectedWorkspace = computed(() => writableWorkspaces.value.find(item => item.id === selectedWorkspaceId.value))
watch(writableWorkspaces, (items) => {
  if (!items.some(item => item.id === selectedWorkspaceId.value)) {
    selectedWorkspaceId.value = items[0]?.id ?? ''
  }
}, { immediate: true, flush: 'sync' })
const search = ref('')
const blueprintFilter = ref('')
const layoutFilter = ref('')
const riskFilter = ref('')
const selectedCatalogId = ref(typeof route.query.template === 'string' ? route.query.template : '')
const selectedTemplate = ref<MarketingTemplateManifest | null>(null)
const detailLoading = ref(false)
const detailError = ref('')
const deviceMode = ref<'desktop' | 'mobile'>('desktop')
const detailTab = ref<'preview' | 'source'>('preview')
const copyTitle = ref('')
const copySlug = ref('')
const copying = ref(false)
let copyAttempt: { intent: string; key: string } | undefined

const filteredTemplates = computed(() => {
  const query = search.value.trim().toLocaleLowerCase('zh-CN')
  return templates.value.filter((template) => {
    if (blueprintFilter.value && template.blueprintId !== blueprintFilter.value) return false
    if (layoutFilter.value && template.layoutProfile !== layoutFilter.value) return false
    if (riskFilter.value && template.riskLevel !== riskFilter.value) return false
    if (!query) return true
    return [
      template.catalogId,
      template.name,
      template.summary,
      template.blueprintId,
      template.blueprintName,
      template.researchTemplateId,
      template.researchPreviewId,
      template.sourceSignals,
    ].join(' ').toLocaleLowerCase('zh-CN').includes(query)
  })
})

const selectedSummary = computed(() => templates.value.find(item => item.catalogId === selectedCatalogId.value) ?? null)
const selectedSource = computed(() => selectedTemplate.value ? JSON.stringify(selectedTemplate.value, null, 2) : '')
const catalogUnavailableMessage = computed(() => {
  const error = metaError.value || templateError.value
  return error ? resolveApiErrorMessage(error, '模板目录当前不可用，请确认开发开关和 API Worker。') : ''
})

watch(templates, (items) => {
  if (!items.length) return
  if (!selectedCatalogId.value || !items.some(item => item.catalogId === selectedCatalogId.value)) {
    selectedCatalogId.value = items[0]?.catalogId ?? ''
  }
}, { immediate: true })

watch(selectedCatalogId, async (catalogId, _, onCleanup) => {
  let current = true
  onCleanup(() => { current = false })
  detailError.value = ''
  if (!catalogId || selectedTemplate.value?.catalogId === catalogId) {
    detailLoading.value = false
    return
  }
  detailLoading.value = true
  try {
    const result = await marketing.getTemplate(catalogId)
    if (!current) return
    selectedTemplate.value = result.data
    copyTitle.value = result.data.name
    copySlug.value = createMarketingSlug(result.data.slug)
  }
  catch (error) {
    if (!current) return
    selectedTemplate.value = null
    detailError.value = resolveApiErrorMessage(error, '模板详情加载失败')
  }
  finally {
    if (current) detailLoading.value = false
  }
}, { immediate: true })

function selectTemplate(catalogId: string): void {
  selectedCatalogId.value = catalogId
  detailTab.value = 'preview'
}

function clearFilters(): void {
  search.value = ''
  blueprintFilter.value = ''
  layoutFilter.value = ''
  riskFilter.value = ''
}

function riskLabel(risk: string): string {
  return risk === 'high' ? '高风险' : risk === 'medium' ? '中风险' : '低风险'
}

function riskClass(risk: string): string {
  if (risk === 'high') return 'bg-rose-50 text-rose-700 ring-rose-200'
  if (risk === 'medium') return 'bg-amber-50 text-amber-700 ring-amber-200'
  return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
}

async function ensureWorkspace() {
  if (workspaceError.value || !selectedWorkspace.value) await refreshWorkspaces()
  if (workspaceError.value || !workspaceResult.value) throw new Error('工作区读取失败，请重试')
  if (selectedWorkspace.value) return selectedWorkspace.value
  if (workspaces.value.length) throw new Error('当前没有可写的活动工作区')
  const created = await marketing.createWorkspace({
    name: '营销落地页工作区',
    timezone: 'Asia/Shanghai',
    defaultLocale: 'zh-CN',
  })
  workspaceResult.value = { data: [created.data] }
  return created.data
}

async function copySelectedTemplate(): Promise<void> {
  const catalogId = selectedTemplate.value?.catalogId
  const title = copyTitle.value.trim()
  const slug = copySlug.value.trim()
  if (copying.value || !catalogId || !title || !slug) return
  copying.value = true
  try {
    const workspace = await ensureWorkspace()
    const payload = { workspaceId: workspace.id, title, slug }
    const intent = JSON.stringify([catalogId, payload])
    if (copyAttempt?.intent !== intent) {
      copyAttempt = { intent, key: createMarketingIdempotencyKey(`template-copy:${catalogId}`) }
    }
    const result = await marketing.copyTemplate(catalogId, payload, copyAttempt.key)
    toast.add({ title: result.meta.replayed ? '已恢复相同复制请求' : '模板已复制为草稿', color: 'success' })
    await navigateTo(`/admin/marketing/pages/${result.data.id}`)
    copyAttempt = undefined
  }
  catch (error) {
    toast.add({ title: resolveApiErrorMessage(error, '复制模板失败'), color: 'error' })
  }
  finally {
    copying.value = false
  }
}

async function retryCatalog(): Promise<void> {
  await Promise.all([refreshMeta(), refreshTemplates(), refreshWorkspaces()])
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
      <div class="min-w-0">
        <p class="text-xs font-semibold tracking-[0.18em] text-violet-600">MARKETING RUNTIME · STAGE A</p>
        <h1 class="mt-2 text-2xl font-bold text-gray-950">落地页模板库</h1>
        <p class="mt-2 max-w-3xl text-sm leading-6 text-gray-600">完整载入 63 个 clean-room 原创候选，支持 Web 与移动端安全预览、组件配置源码查看和复制为 D1 草稿。</p>
      </div>
      <nav class="flex shrink-0 flex-wrap gap-2 text-sm">
        <span class="rounded-lg bg-gray-950 px-4 py-2 font-medium text-white">全部模板</span>
        <NuxtLink to="/admin/marketing/pages" class="rounded-lg border border-gray-300 bg-white px-4 py-2 font-medium text-gray-700 hover:bg-gray-50">页面草稿</NuxtLink>
      </nav>
    </header>

    <section class="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">模板覆盖</p><p class="mt-2 text-2xl font-bold text-gray-950">{{ meta?.stats.templates ?? templates.length }} / 63</p><p class="mt-1 text-xs text-gray-500">当前接口一次载入全部条目</p></article>
      <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">蓝图体系</p><p class="mt-2 text-2xl font-bold text-gray-950">{{ meta?.stats.blueprints ?? 12 }}</p><p class="mt-1 text-xs text-gray-500">37 类组件共享渲染器</p></article>
      <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">移动优先</p><p class="mt-2 text-2xl font-bold text-gray-950">{{ meta?.stats.mobileColumn ?? '—' }}</p><p class="mt-1 text-xs text-gray-500">mobile_column 条目</p></article>
      <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">响应式全宽</p><p class="mt-2 text-2xl font-bold text-gray-950">{{ meta?.stats.responsiveFull ?? '—' }}</p><p class="mt-1 text-xs text-gray-500">responsive_full 条目</p></article>
    </section>

    <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
      <strong>治理边界：</strong>全部模板当前均为 <code>draft</code> 且授权状态为 <code>pending_review</code>。预览会拦截外跳、下载、渠道联系和表单写入；BP-08、BP-09、BP-10 必须经过独立复核，当前没有发布入口。
    </div>

    <div v-if="catalogUnavailableMessage" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <p>{{ catalogUnavailableMessage }}</p>
      <button class="mt-3 font-semibold underline" @click="retryCatalog">重试载入</button>
    </div>

    <section class="grid min-w-0 gap-3 rounded-xl border border-gray-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-5">
      <label class="min-w-0 xl:col-span-2"><span class="mb-1 block text-xs font-medium text-gray-500">搜索 63 个模板</span><input v-model.trim="search" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="名称、编号、蓝图、预览 ID 或源码信号" /></label>
      <label class="min-w-0"><span class="mb-1 block text-xs font-medium text-gray-500">蓝图</span><select v-model="blueprintFilter" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"><option value="">全部 12 类</option><option v-for="blueprint in meta?.blueprints ?? []" :key="blueprint.id" :value="blueprint.id">{{ blueprint.id }} · {{ blueprint.shortName }}</option></select></label>
      <label class="min-w-0"><span class="mb-1 block text-xs font-medium text-gray-500">布局</span><select v-model="layoutFilter" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"><option value="">全部布局</option><option value="mobile_column">移动端纵向</option><option value="responsive_full">Web 响应式</option></select></label>
      <label class="min-w-0"><span class="mb-1 block text-xs font-medium text-gray-500">风险</span><div class="flex gap-2"><select v-model="riskFilter" class="min-h-10 min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"><option value="">全部风险</option><option value="low">低风险</option><option value="medium">中风险</option><option value="high">高风险</option></select><button class="rounded-lg border border-gray-300 px-3 text-xs text-gray-600" @click="clearFilters">清空</button></div></label>
    </section>

    <div class="grid min-w-0 gap-5 2xl:grid-cols-[minmax(420px,0.9fr)_minmax(620px,1.35fr)]">
      <section class="min-w-0 rounded-xl border border-gray-200 bg-white">
        <div class="flex items-center justify-between border-b border-gray-100 px-4 py-3"><h2 class="font-semibold text-gray-950">全部条目</h2><span class="text-xs text-gray-500">显示 {{ filteredTemplates.length }} / {{ templates.length || 63 }}</span></div>
        <div v-if="templateStatus === 'pending' || metaStatus === 'pending'" class="px-5 py-16 text-center text-sm text-gray-500">正在载入完整模板目录…</div>
        <div v-else-if="!filteredTemplates.length" class="px-5 py-16 text-center"><p class="font-medium text-gray-900">没有匹配模板</p><button class="mt-2 text-sm font-medium text-violet-600" @click="clearFilters">清空筛选</button></div>
        <div v-else class="grid max-h-[calc(100vh-180px)] min-w-0 gap-3 overflow-y-auto p-3 sm:grid-cols-2 2xl:grid-cols-1 3xl:grid-cols-2">
          <button
            v-for="template in filteredTemplates"
            :key="template.catalogId"
            type="button"
            class="min-w-0 overflow-hidden rounded-xl border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-md"
            :class="selectedCatalogId === template.catalogId ? 'border-violet-500 ring-2 ring-violet-100' : 'border-gray-200'"
            @click="selectTemplate(template.catalogId)"
          >
            <div class="relative aspect-[16/9] overflow-hidden bg-gray-100"><img v-if="template.previewImage" :src="template.previewImage" :alt="`${template.name} 原创预览图`" class="h-full w-full object-cover" referrerpolicy="no-referrer" /><span class="absolute left-2 top-2 rounded-md bg-gray-950/80 px-2 py-1 font-mono text-[10px] text-white">{{ template.catalogId }}</span></div>
            <div class="p-3"><div class="flex items-start justify-between gap-2"><h3 class="min-w-0 text-sm font-semibold leading-5 text-gray-950">{{ template.name }}</h3><span class="shrink-0 rounded-full px-2 py-0.5 text-[10px] ring-1 ring-inset" :class="riskClass(template.riskLevel)">{{ riskLabel(template.riskLevel) }}</span></div><p class="mt-2 line-clamp-2 text-xs leading-5 text-gray-500">{{ template.summary }}</p><div class="mt-3 flex flex-wrap gap-1.5 text-[10px] text-gray-600"><span class="rounded bg-gray-100 px-2 py-1">{{ template.blueprintId }}</span><span class="rounded bg-gray-100 px-2 py-1">{{ template.layoutProfile === 'mobile_column' ? '移动优先' : 'Web 响应式' }}</span><span class="rounded bg-gray-100 px-2 py-1">{{ template.componentCount }} 组件</span><span class="rounded bg-gray-100 px-2 py-1">研究 #{{ template.researchTemplateId }}</span></div></div>
          </button>
        </div>
      </section>

      <section class="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div class="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 py-3">
          <div class="min-w-0"><p class="font-semibold text-gray-950">{{ selectedSummary?.name ?? '选择一个模板' }}</p><p v-if="selectedSummary" class="mt-1 font-mono text-xs text-gray-500">{{ selectedSummary.catalogId }} · 研究模板 {{ selectedSummary.researchTemplateId }} · 预览 {{ selectedSummary.researchPreviewId }}</p></div>
          <div class="flex shrink-0 flex-wrap gap-2 text-xs"><button class="rounded-lg px-3 py-2" :class="detailTab === 'preview' ? 'bg-gray-950 text-white' : 'border border-gray-300 text-gray-700'" @click="detailTab = 'preview'">视觉预览</button><button class="rounded-lg px-3 py-2" :class="detailTab === 'source' ? 'bg-gray-950 text-white' : 'border border-gray-300 text-gray-700'" @click="detailTab = 'source'">配置源码</button></div>
        </div>

        <div v-if="detailLoading" class="px-5 py-20 text-center text-sm text-gray-500">正在载入模板文档…</div>
        <div v-else-if="detailError" class="m-4 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{{ detailError }}</div>
        <template v-else-if="selectedTemplate">
          <div v-if="detailTab === 'preview'" class="min-w-0 bg-[#ece9e5] p-3 sm:p-5">
            <div class="mb-4 flex flex-wrap items-center justify-between gap-3"><p class="text-xs text-gray-600">同一页面文档，共用响应式组件渲染器</p><div class="flex rounded-lg border border-gray-300 bg-white p-1 text-xs"><button class="rounded-md px-3 py-1.5" :class="deviceMode === 'desktop' ? 'bg-gray-950 text-white' : 'text-gray-600'" @click="deviceMode = 'desktop'">Web</button><button class="rounded-md px-3 py-1.5" :class="deviceMode === 'mobile' ? 'bg-gray-950 text-white' : 'text-gray-600'" @click="deviceMode = 'mobile'">移动端</button></div></div>
            <div class="mx-auto max-h-[760px] overflow-y-auto rounded-xl bg-white shadow-xl" :class="deviceMode === 'mobile' ? 'max-w-[390px]' : 'max-w-[1180px]'">
              <MarketingLandingPageRenderer :document="selectedTemplate.pageDocument" :device-mode="deviceMode" preview />
            </div>
          </div>
          <div v-else class="min-w-0 bg-gray-950 p-4">
            <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-300"><span>共享源码：packages/shared/src/constants/marketing-template-catalog.ts</span><span>schema v{{ selectedTemplate.pageDocument.schemaVersion }} · template v{{ selectedTemplate.version }}</span></div>
            <pre class="max-h-[760px] min-w-0 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-4 text-xs leading-6 text-emerald-200">{{ selectedSource }}</pre>
          </div>

          <form class="space-y-4 border-t border-gray-100 p-4 sm:p-5" @submit.prevent="copySelectedTemplate">
            <div><h3 class="font-semibold text-gray-950">复制为可编辑草稿</h3><p class="mt-1 text-xs leading-5 text-gray-500">首次复制会创建管理员专属工作区。写操作使用幂等键并写入审计日志。</p></div>
            <div class="grid gap-3 md:grid-cols-2"><label><span class="mb-1 block text-xs font-medium text-gray-600">页面标题</span><input v-model.trim="copyTitle" required maxlength="120" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label><label><span class="mb-1 block text-xs font-medium text-gray-600">页面短码</span><input v-model.trim="copySlug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" maxlength="80" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm" /></label></div>
            <div v-if="workspaceError" class="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">工作区读取失败；复制时会再次尝试：{{ resolveApiErrorMessage(workspaceError, '未知错误') }}</div>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <label v-if="writableWorkspaces.length > 1" class="text-xs text-gray-600">目标工作区
                <select v-model="selectedWorkspaceId" :disabled="copying" class="ml-2 min-h-10 rounded-lg border border-gray-300 px-2 text-sm">
                  <option v-for="workspace in writableWorkspaces" :key="workspace.id" :value="workspace.id">{{ workspace.name }}</option>
                </select>
              </label>
              <p v-else-if="!workspaceError" class="text-xs text-gray-500">{{ selectedWorkspace?.name ?? (workspaces.length ? '没有可写的活动工作区' : '首次复制时创建工作区') }}</p>
              <button :disabled="copying" class="min-h-10 rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50">{{ copying ? '正在创建草稿…' : '复制为草稿' }}</button>
            </div>
          </form>
        </template>
      </section>
    </div>
  </div>
</template>

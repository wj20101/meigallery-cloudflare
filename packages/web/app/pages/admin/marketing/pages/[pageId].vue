<script setup lang="ts">
import type { MarketingPageDocument, MarketingValidationResult } from '@meigallery/shared'
import type { MarketingPageDetail } from '~/composables/useMarketingLandingPages'

definePageMeta({ layout: 'admin' })
useHead({ title: '落地页草稿工作台', meta: [{ name: 'robots', content: 'noindex,nofollow' }] })

const route = useRoute()
const toast = useToast()
const marketing = useMarketingLandingPages()
const pageId = String(route.params.pageId ?? '')

const { data: pageResult, error, status, refresh } = await useAsyncData(
  `marketing-page-${pageId}`,
  () => marketing.getPage(pageId),
)

const page = shallowRef<MarketingPageDetail | null>(null)
const draftDocument = ref<MarketingPageDocument | null>(null)
const baselineSource = ref('')
const versionNote = ref('')
const saving = ref(false)
type DraftSave = { baseRevision: number; document: MarketingPageDocument; versionNote: string }
const unconfirmed = shallowRef<DraftSave | null>(null)
const concurrentVersion = shallowRef<MarketingPageDetail | null>(null)
const validating = ref(false)
const validationMode = ref<'draft' | 'publish'>('draft')
const validation = ref<MarketingValidationResult | null>(null)
const deviceMode = ref<'desktop' | 'mobile'>('desktop')
const activePanel = ref<'content' | 'source' | 'validation'>('content')

const sourceJson = computed(() => draftDocument.value ? JSON.stringify(draftDocument.value, null, 2) : '')
const dirty = computed(() => Boolean(draftDocument.value) && (sourceJson.value !== baselineSource.value || Boolean(versionNote.value.trim())))

watch(pageResult, (result) => {
  if (!result) return
  if (page.value?.id === result.data.id
    && (result.data.revision <= page.value.revision || dirty.value || saving.value || unconfirmed.value || concurrentVersion.value)) return
  page.value = result.data
  resetDraft()
}, { immediate: true })

watch(sourceJson, () => { validation.value = null }, { flush: 'sync' })

async function saveDraft(): Promise<void> {
  if (saving.value || concurrentVersion.value || !page.value || !draftDocument.value) return
  const document = structuredClone(toRaw(draftDocument.value))
  const note = versionNote.value.trim()
  saving.value = true
  try {
    const previous = unconfirmed.value
    if (previous) await submitDraft(previous)
    // 重试先确认上次提交，再保存本次点击时的快照。等待期间的新输入继续留在编辑器中。
    if (!previous || JSON.stringify(document) !== JSON.stringify(previous.document) || note !== previous.versionNote) {
      await submitDraft({
        baseRevision: page.value.revision,
        document,
        versionNote: previous?.versionNote === note ? '' : note,
      })
    }
    toast.add({ title: `草稿已保存为第 ${page.value.revision} 版`, color: 'success' })
  }
  catch (saveError) {
    const failure = saveError as { status?: number; statusCode?: number; data?: { code?: string } } | undefined
    const status = failure?.status ?? failure?.statusCode
    if (status && status >= 400 && status < 500 && ![408, 425, 429].includes(status)) unconfirmed.value = null
    if (failure?.data?.code === 'REVISION_CONFLICT') {
      try {
        concurrentVersion.value = (await marketing.getPage(pageId)).data
      } catch {
        toast.add({ title: '暂时无法读取服务器版本，可再次保存以核对。本地修改已保留。', color: 'error' })
      }
    } else {
      toast.add({ title: resolveApiErrorMessage(saveError, '草稿保存未确认，可重试保存。'), color: 'error' })
    }
  }
  finally {
    saving.value = false
  }
}

async function submitDraft(submission: DraftSave): Promise<void> {
  unconfirmed.value = submission
  const { data } = await marketing.saveDraft(pageId, submission)
  const document = submission.document
  page.value = {
    ...page.value!,
    title: document.settings.title,
    document,
    revision: data.revision,
    contentSha256: data.contentSha256,
    validationStatus: data.validation.valid ? 'valid' : 'invalid',
    policyStatus: data.validation.publishable ? 'passed' : 'review_required',
  }
  pageResult.value = { data: page.value }
  baselineSource.value = JSON.stringify(document, null, 2)
  if (versionNote.value.trim() === submission.versionNote) versionNote.value = ''
  validation.value = dirty.value ? null : data.validation
  unconfirmed.value = null
}

function resolveConflict(keepLocal: boolean): void {
  const latest = concurrentVersion.value
  if (!latest) return
  page.value = latest
  pageResult.value = { data: latest }
  baselineSource.value = JSON.stringify(latest.document, null, 2)
  if (!keepLocal) resetDraft()
  validation.value = null
  unconfirmed.value = null
  concurrentVersion.value = null
}

async function validateDocument(mode: 'draft' | 'publish'): Promise<void> {
  if (validating.value || !page.value || !draftDocument.value) return
  const submittedSource = sourceJson.value
  validating.value = true
  validationMode.value = mode
  activePanel.value = 'validation'
  try {
    const result = await marketing.validatePage(page.value.id, { document: draftDocument.value, mode })
    if (sourceJson.value === submittedSource) validation.value = result.data
  }
  catch (validationError) {
    toast.add({ title: resolveApiErrorMessage(validationError, '页面校验失败'), color: 'error' })
  }
  finally {
    validating.value = false
  }
}

function resetDraft(): void {
  if (!page.value) return
  const cloned = structuredClone(toRaw(page.value.document))
  draftDocument.value = cloned
  baselineSource.value = JSON.stringify(cloned, null, 2)
  versionNote.value = ''
  validation.value = null
}

function issueClass(severity: string): string {
  if (severity === 'error') return 'border-rose-200 bg-rose-50 text-rose-800'
  if (severity === 'review') return 'border-amber-200 bg-amber-50 text-amber-900'
  return 'border-blue-200 bg-blue-50 text-blue-800'
}
</script>

<template>
  <div class="min-w-0 space-y-5">
    <header class="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
      <div class="min-w-0"><div class="flex flex-wrap items-center gap-2 text-xs"><NuxtLink to="/admin/marketing/pages" class="font-medium text-violet-600 hover:underline">页面草稿</NuxtLink><span class="text-gray-400">/</span><span class="font-mono text-gray-500">{{ pageId }}</span></div><h1 class="mt-2 break-words text-2xl font-bold text-gray-950">{{ page?.title ?? '落地页草稿工作台' }}</h1><p v-if="page" class="mt-2 font-mono text-xs text-gray-500">/{{ page.slug }} · revision {{ page.revision }} · {{ page.contentSha256.slice(0, 16) }}…</p></div>
      <div class="flex shrink-0 flex-wrap gap-2"><button :disabled="!dirty || saving || !!unconfirmed || !!concurrentVersion" class="min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 disabled:cursor-not-allowed disabled:opacity-50" @click="resetDraft">撤销本地修改</button><button :disabled="(!dirty && !unconfirmed) || saving || !!concurrentVersion" class="min-h-10 rounded-lg bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50" @click="saveDraft">{{ saving ? '保存中…' : '保存草稿' }}</button></div>
    </header>

    <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><strong>Stage A 安全工作台：</strong>这里只编辑受控页面文档并安全预览。公开渲染和发布开关默认关闭；表单、联系、下载及广告事件不会从预览中产生。</div>

    <div v-if="error" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{{ resolveApiErrorMessage(error, '页面草稿加载失败') }}<button class="ml-2 font-semibold underline" @click="refresh()">重试</button></div>
    <div v-else-if="status === 'pending'" class="rounded-xl border border-gray-200 bg-white px-5 py-20 text-center text-sm text-gray-500">正在载入页面文档…</div>

    <template v-else-if="page && draftDocument">
      <p v-if="unconfirmed && !saving" role="status" class="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">上次保存的结果待确认。再次保存会先核对该次提交，再保存后续修改。</p>
      <section v-if="concurrentVersion" role="alert" class="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
        <p>服务器已有第 {{ concurrentVersion.revision }} 版。请核对内容后选择要继续编辑的草稿。</p>
        <details><summary class="cursor-pointer">查看服务器版本</summary><pre class="max-h-72 overflow-auto whitespace-pre-wrap">{{ JSON.stringify(concurrentVersion.document, null, 2) }}</pre></details>
        <div class="flex flex-wrap gap-4">
          <button class="font-semibold underline" @click="resolveConflict(true)">保留本地草稿继续编辑</button>
          <button class="font-semibold underline" @click="resolveConflict(false)">采用服务器版本</button>
        </div>
      </section>
      <section class="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">页面状态</p><p class="mt-2 font-semibold text-gray-950">{{ page.status }}</p></article>
        <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">草稿版本</p><p class="mt-2 font-semibold text-gray-950">v{{ page.versionNumber }} · r{{ page.revision }}</p></article>
        <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">结构校验</p><p class="mt-2 font-semibold" :class="page.validationStatus === 'valid' ? 'text-emerald-700' : 'text-rose-700'">{{ page.validationStatus }}</p></article>
        <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">政策状态</p><p class="mt-2 font-semibold" :class="page.policyStatus === 'passed' ? 'text-emerald-700' : 'text-amber-700'">{{ page.policyStatus }}</p></article>
        <article class="rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">来源模板</p><p class="mt-2 font-mono text-sm font-semibold text-gray-950">{{ page.sourceTemplateCatalogId ?? '空白页' }}<span v-if="page.sourceTemplateVersion"> · v{{ page.sourceTemplateVersion }}</span></p></article>
      </section>

      <div class="flex min-w-0 flex-wrap gap-2 rounded-xl border border-gray-200 bg-white p-2 text-sm"><button v-for="panel in ([['content', '内容与预览'], ['source', '页面配置源码'], ['validation', '校验结果']] as const)" :key="panel[0]" class="rounded-lg px-4 py-2 font-medium" :class="activePanel === panel[0] ? 'bg-gray-950 text-white' : 'text-gray-600 hover:bg-gray-50'" @click="activePanel = panel[0]">{{ panel[1] }}</button></div>

      <div v-if="activePanel === 'content'" class="grid min-w-0 gap-5 2xl:grid-cols-[380px_minmax(0,1fr)]">
        <aside class="min-w-0 space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
          <div><h2 class="font-semibold text-gray-950">受控页面设置</h2><p class="mt-1 text-xs leading-5 text-gray-500">组件树源码只读展示；本阶段开放标题、说明、SEO 和主题色。</p></div>
          <label class="block"><span class="mb-1 block text-xs font-medium text-gray-600">页面标题</span><input v-model.trim="draftDocument.settings.title" required maxlength="120" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
          <label class="block"><span class="mb-1 block text-xs font-medium text-gray-600">页面说明</span><textarea v-model.trim="draftDocument.settings.description" rows="4" maxlength="500" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
          <div class="grid grid-cols-[52px_minmax(0,1fr)] gap-3"><input v-model="draftDocument.settings.theme.accent" type="color" class="h-10 w-13 rounded-lg border border-gray-300 bg-white p-1" aria-label="主题色" /><label><span class="mb-1 block text-xs font-medium text-gray-600">主题色</span><input v-model.trim="draftDocument.settings.theme.accent" pattern="#[0-9A-Fa-f]{6}" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 font-mono text-sm" /></label></div>
          <label class="block"><span class="mb-1 block text-xs font-medium text-gray-600">SEO 标题</span><input v-model.trim="draftDocument.settings.seo.title" maxlength="120" class="min-h-10 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
          <label class="block"><span class="mb-1 block text-xs font-medium text-gray-600">SEO 描述</span><textarea v-model.trim="draftDocument.settings.seo.description" rows="3" maxlength="300" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" /></label>
          <label class="flex items-start gap-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700"><input v-model="draftDocument.settings.seo.noIndex" type="checkbox" class="mt-0.5 h-4 w-4" /><span><strong class="block text-gray-900">禁止搜索引擎索引</strong><small class="mt-1 block leading-5 text-gray-500">Stage A 建议始终保持开启。</small></span></label>
          <label class="block"><span class="mb-1 block text-xs font-medium text-gray-600">版本说明</span><textarea v-model.trim="versionNote" rows="3" maxlength="500" class="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm" placeholder="记录本次变更原因" /></label>
          <div class="grid grid-cols-2 gap-2"><button :disabled="validating" class="min-h-10 rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 disabled:opacity-50" @click="validateDocument('draft')">校验草稿</button><button :disabled="validating" class="min-h-10 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 disabled:opacity-50" @click="validateDocument('publish')">模拟发布校验</button></div>
        </aside>

        <section class="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-[#ece9e5] p-3 sm:p-5">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 class="font-semibold text-gray-950">安全响应式预览</h2><p class="mt-1 text-xs text-gray-600">修改设置后即时更新，所有副作用均被拦截。</p></div><div class="flex rounded-lg border border-gray-300 bg-white p-1 text-xs"><button class="rounded-md px-3 py-1.5" :class="deviceMode === 'desktop' ? 'bg-gray-950 text-white' : 'text-gray-600'" @click="deviceMode = 'desktop'">Web</button><button class="rounded-md px-3 py-1.5" :class="deviceMode === 'mobile' ? 'bg-gray-950 text-white' : 'text-gray-600'" @click="deviceMode = 'mobile'">移动端</button></div></div>
          <div class="mx-auto max-h-[820px] overflow-y-auto rounded-xl bg-white shadow-xl" :class="deviceMode === 'mobile' ? 'max-w-[390px]' : 'max-w-[1180px]'"><MarketingLandingPageRenderer :document="draftDocument" :device-mode="deviceMode" preview /></div>
        </section>
      </div>

      <section v-else-if="activePanel === 'source'" class="min-w-0 overflow-hidden rounded-xl border border-gray-800 bg-gray-950">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 text-xs text-gray-300"><span>页面文档 JSON · schema v{{ draftDocument.schemaVersion }}</span><span>渲染器源码：app/components/marketing/MarketingLandingPageRenderer.vue</span></div><pre class="max-h-[calc(100vh-220px)] min-w-0 overflow-auto whitespace-pre-wrap break-words p-4 text-xs leading-6 text-emerald-200">{{ sourceJson }}</pre>
      </section>

      <section v-else class="min-w-0 space-y-4 rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
        <div class="flex flex-wrap items-start justify-between gap-3"><div><h2 class="font-semibold text-gray-950">{{ validationMode === 'publish' ? '模拟发布校验' : '草稿校验' }}</h2><p class="mt-1 text-sm text-gray-500">发布校验只返回门禁结果，不会排队、编译或写入公开版本。</p></div><div class="flex gap-2"><button :disabled="validating" class="rounded-lg border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700" @click="validateDocument('draft')">重新校验草稿</button><button :disabled="validating" class="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800" @click="validateDocument('publish')">重新模拟发布</button></div></div>
        <div v-if="validating" class="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-500">正在执行结构与政策校验…</div>
        <div v-else-if="!validation" class="rounded-lg bg-gray-50 p-8 text-center text-sm text-gray-500">尚未执行本地文档校验。</div>
        <template v-else><div class="grid gap-3 sm:grid-cols-2"><article class="rounded-lg border p-4" :class="validation.valid ? 'border-emerald-200 bg-emerald-50' : 'border-rose-200 bg-rose-50'"><p class="text-xs text-gray-600">结构有效</p><p class="mt-2 font-semibold" :class="validation.valid ? 'text-emerald-800' : 'text-rose-800'">{{ validation.valid ? '通过' : '未通过' }}</p></article><article class="rounded-lg border p-4" :class="validation.publishable ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'"><p class="text-xs text-gray-600">允许发布</p><p class="mt-2 font-semibold" :class="validation.publishable ? 'text-emerald-800' : 'text-amber-900'">{{ validation.publishable ? '通过门禁' : '仍需处理或独立复核' }}</p></article></div><div v-if="validation.issues.length" class="space-y-2"><article v-for="(issue, index) in validation.issues" :key="`${issue.code}-${index}`" class="rounded-lg border p-3 text-sm" :class="issueClass(issue.severity)"><div class="flex flex-wrap items-center gap-2"><strong>{{ issue.code }}</strong><span class="rounded bg-white/60 px-2 py-0.5 text-[10px] uppercase">{{ issue.severity }}</span><span v-if="issue.componentId" class="font-mono text-xs">{{ issue.componentId }}</span></div><p class="mt-1 leading-6">{{ issue.message }}</p></article></div><p v-else class="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">没有发现结构、链接或政策问题。</p></template>
      </section>

      <footer class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4"><p class="text-xs text-gray-500">公开 ID：<code>{{ page.publicId }}</code> · 当前没有可访问的公开 URL</p><button disabled class="rounded-lg bg-gray-200 px-5 py-2 text-sm font-semibold text-gray-500">发布流程未启用</button></footer>
    </template>
  </div>
</template>

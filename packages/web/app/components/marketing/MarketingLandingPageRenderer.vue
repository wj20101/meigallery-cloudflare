<script setup lang="ts">
import {
  isSafeMarketingLinkTarget,
  isSafeMarketingMediaSource,
  type MarketingComponentInstance,
  type MarketingJsonObject,
  type MarketingLinkTarget,
  type MarketingPageDocument,
} from '@meigallery/shared'

const props = withDefaults(defineProps<{
  document: MarketingPageDocument
  deviceMode?: 'desktop' | 'mobile'
  preview?: boolean
}>(), {
  deviceMode: 'desktop',
  preview: true,
})

const emit = defineEmits<{
  previewAction: [payload: { componentId: string; label: string; kind: string }]
}>()

interface QuizState {
  step: number
  answers: string[]
  complete: boolean
}

const root = ref<HTMLElement | null>(null)
const notice = ref('')
const quizStates = reactive<Record<string, QuizState>>({})
const gateStates = reactive<Record<string, 'idle' | 'accepted' | 'declined'>>({})
const wheelResults = reactive<Record<string, string>>({})
const submittedForms = reactive<Record<string, boolean>>({})

const themeStyle = computed<Record<string, string>>(() => ({
  '--mkt-accent': props.document.settings.theme.accent,
  '--mkt-accent-soft': props.document.settings.theme.accentSoft,
  '--mkt-surface': props.document.settings.theme.surface,
  '--mkt-text': props.document.settings.theme.text,
  '--mkt-radius': props.document.settings.theme.radius,
  '--mkt-font': props.document.settings.theme.fontFamily,
  '--mkt-mobile-width': `${props.document.settings.mobileContentWidth ?? 500}px`,
  '--mkt-desktop-width': `${props.document.settings.desktopContentWidth ?? 1180}px`,
}))

const visibleComponents = computed(() => props.document.components.filter(component => component.visibility?.enabled !== false))

function stringProp(record: MarketingJsonObject, key: string, fallback = ''): string {
  const value = record[key]
  return typeof value === 'string' ? value : fallback
}

function booleanProp(record: MarketingJsonObject, key: string): boolean {
  return record[key] === true
}

function recordsProp(record: MarketingJsonObject, key: string): MarketingJsonObject[] {
  const value = record[key]
  if (!Array.isArray(value)) return []
  return value.filter(isJsonObject)
}

function stringsProp(record: MarketingJsonObject, key: string): string[] {
  const value = record[key]
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function linkProp(record: MarketingJsonObject, key: string): MarketingLinkTarget | null {
  const value = record[key]
  return isSafeMarketingLinkTarget(value) ? value : null
}

function mediaProp(record: MarketingJsonObject, key: string): string {
  const value = record[key]
  return isSafeMarketingMediaSource(value) ? value : ''
}

function isJsonObject(value: unknown): value is MarketingJsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function handleTarget(component: MarketingComponentInstance, target: MarketingLinkTarget | null, label: string): void {
  if (!target) {
    showNotice(component, label, 'invalid', '该动作缺少安全目标，预览已阻止。')
    return
  }
  if (target.kind === 'anchor') {
    const targetElement = root.value?.querySelector<HTMLElement>(`#${target.componentId}`)
    targetElement?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    showNotice(component, label, target.kind, `已定位到“${label}”对应区块。`)
    return
  }
  if (target.kind === 'none') {
    showNotice(component, label, target.kind, `“${label}”已在安全预览中触发。`)
    return
  }
  const actionLabel = target.kind === 'external'
    ? '外部跳转'
    : target.kind === 'download'
      ? '文件下载'
      : '渠道联系'
  showNotice(component, label, target.kind, `${actionLabel}在预览中已被拦截，正式发布时仍需服务端复核。`)
}

function showNotice(component: MarketingComponentInstance, label: string, kind: string, message: string): void {
  notice.value = message
  emit('previewAction', { componentId: component.id, label, kind })
}

function quizState(componentId: string): QuizState {
  quizStates[componentId] ??= { step: 0, answers: [], complete: false }
  return quizStates[componentId]
}

function currentQuestion(component: MarketingComponentInstance): MarketingJsonObject | null {
  const questions = recordsProp(component.props, 'questions')
  return questions[quizState(component.id).step] ?? null
}

function currentQuestionTitle(component: MarketingComponentInstance): string {
  return stringProp(currentQuestion(component) ?? {}, 'title')
}

function currentQuestionOptions(component: MarketingComponentInstance): string[] {
  return stringsProp(currentQuestion(component) ?? {}, 'options')
}

function chooseQuizOption(component: MarketingComponentInstance, answer: string): void {
  const state = quizState(component.id)
  const questions = recordsProp(component.props, 'questions')
  state.answers[state.step] = answer
  if (state.step >= questions.length - 1) state.complete = true
  else state.step += 1
}

function resetQuiz(componentId: string): void {
  quizStates[componentId] = { step: 0, answers: [], complete: false }
}

function submitPreviewForm(component: MarketingComponentInstance): void {
  submittedForms[component.id] = true
  showNotice(component, stringProp(component.props, 'submitLabel', '提交'), 'form', '演示表单已在本地完成，不会保存、发送或产生广告转化事实。')
}

function setGate(component: MarketingComponentInstance, value: 'accepted' | 'declined'): void {
  gateStates[component.id] = value
  showNotice(
    component,
    value === 'accepted' ? '接受声明' : '拒绝声明',
    'gate',
    value === 'accepted'
      ? '已记录本地声明状态；它不会授予任何服务端权限。'
      : '已进入拒绝状态，预览不会自动跳转。',
  )
}

function spinWheel(component: MarketingComponentInstance): void {
  const entries = recordsProp(component.props, 'entries')
  const current = wheelResults[component.id]
  const currentIndex = entries.findIndex(entry => stringProp(entry, 'label') === current)
  const next = entries[(currentIndex + 1 + entries.length) % Math.max(entries.length, 1)]
  wheelResults[component.id] = next ? stringProp(next, 'label') : '暂无结果'
  showNotice(component, '透明概率体验', 'gamification', `本地演示结果：${wheelResults[component.id]}`)
}
</script>

<template>
  <article
    ref="root"
    class="marketing-page"
    :class="[
      `layout-${document.settings.layoutProfile}`,
      `device-${deviceMode}`,
      { 'is-preview': preview },
    ]"
    :style="themeStyle"
  >
    <div v-if="preview" class="preview-ribbon">安全预览 · 外跳、下载、联系和表单写入已拦截</div>
    <p v-if="notice" class="preview-notice" role="status">{{ notice }}</p>

    <section
      v-for="component in visibleComponents"
      :id="component.id"
      :key="component.id"
      class="marketing-component"
      :class="[`component-${component.type.replace('.', '-')}`, { 'is-hero-copy': component.id === 'hero-copy' }]"
      :aria-label="component.accessibility?.label"
    >
      <template v-if="component.type === 'layout.header'">
        <header class="page-header">
          <a href="#hero-copy" class="brand" @click.prevent="handleTarget(component, { kind: 'anchor', componentId: 'hero-copy' }, '页首')">
            <span class="brand-mark" aria-hidden="true">L</span>
            <span>{{ stringProp(component.props, 'brand') }}</span>
          </a>
          <nav aria-label="页面区块导航">
            <button
              v-for="item in recordsProp(component.props, 'nav')"
              :key="stringProp(item, 'label')"
              type="button"
              @click="handleTarget(component, linkProp(item, 'target'), stringProp(item, 'label'))"
            >{{ stringProp(item, 'label') }}</button>
          </nav>
          <span class="header-badge">{{ stringProp(component.props, 'badge') }}</span>
        </header>
      </template>

      <template v-else-if="component.type === 'content.rich_text'">
        <div class="rich-text">
          <span class="eyebrow">{{ stringProp(component.props, 'eyebrow') }}</span>
          <h1 v-if="stringProp(component.props, 'size') === 'hero'">{{ stringProp(component.props, 'title') }}</h1>
          <h2 v-else>{{ stringProp(component.props, 'title') }}</h2>
          <p>{{ stringProp(component.props, 'body') }}</p>
        </div>
      </template>

      <template v-else-if="component.type === 'action.group'">
        <div class="action-row">
          <button
            v-for="action in recordsProp(component.props, 'actions')"
            :key="stringProp(action, 'label')"
            type="button"
            class="action-button"
            :class="stringProp(action, 'tone') === 'secondary' ? 'secondary' : 'primary'"
            @click="handleTarget(component, linkProp(action, 'target'), stringProp(action, 'label'))"
          >{{ stringProp(action, 'label') }}</button>
        </div>
      </template>

      <template v-else-if="component.type === 'action.button'">
        <button
          type="button"
          class="action-button primary"
          @click="handleTarget(component, linkProp(component.props, 'target'), stringProp(component.props, 'label'))"
        >{{ stringProp(component.props, 'label') }}</button>
      </template>

      <template v-else-if="component.type === 'media.image'">
        <figure class="hero-image">
          <img
            :src="mediaProp(component.props, 'src')"
            :alt="stringProp(component.props, 'alt')"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
          />
        </figure>
      </template>

      <template v-else-if="component.type === 'media.video'">
        <figure class="video-card">
          <img :src="mediaProp(component.props, 'poster')" :alt="`${stringProp(component.props, 'title')}视频封面`" loading="lazy" referrerpolicy="no-referrer" />
          <button type="button" aria-label="播放预览视频" @click="handleTarget(component, { kind: 'none' }, '视频播放')">▶</button>
          <figcaption><strong>{{ stringProp(component.props, 'title') }}</strong>{{ stringProp(component.props, 'caption') }}</figcaption>
        </figure>
      </template>

      <template v-else-if="component.type === 'social.profile'">
        <div class="profile-grid">
          <article v-for="profile in recordsProp(component.props, 'profiles')" :key="stringProp(profile, 'name')" class="profile-card">
            <img :src="mediaProp(profile, 'image')" :alt="`${stringProp(profile, 'name')}的原创示例图`" loading="lazy" referrerpolicy="no-referrer" />
            <div><span>{{ stringProp(profile, 'role') }}</span><h2>{{ stringProp(profile, 'name') }}</h2><p>{{ stringProp(profile, 'summary') }}</p></div>
          </article>
        </div>
      </template>

      <template v-else-if="component.type === 'social.contact'">
        <div class="content-card contact-card">
          <span class="section-kicker">受控联系</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <div class="contact-list">
            <button
              v-for="channel in stringsProp(component.props, 'channels')"
              :key="channel"
              type="button"
              @click="handleTarget(component, { kind: 'none' }, channel)"
            >{{ channel }}<span aria-hidden="true">↗</span></button>
          </div>
        </div>
      </template>

      <template v-else-if="component.type === 'content.info_card'">
        <div class="content-card info-card" :class="`tone-${stringProp(component.props, 'tone', 'plain')}`">
          <span class="section-kicker">{{ stringProp(component.props, 'tone') === 'notice' ? '治理门禁' : '关键信息' }}</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <ul><li v-for="item in stringsProp(component.props, 'items')" :key="item">{{ item }}</li></ul>
        </div>
      </template>

      <template v-else-if="component.type === 'content.faq'">
        <div class="content-card faq-card">
          <span class="section-kicker">FAQ</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <details v-for="item in recordsProp(component.props, 'items')" :key="stringProp(item, 'question')">
            <summary>{{ stringProp(item, 'question') }}<span aria-hidden="true">＋</span></summary>
            <p>{{ stringProp(item, 'answer') }}</p>
          </details>
        </div>
      </template>

      <template v-else-if="component.type === 'commerce.product'">
        <div class="content-card">
          <span class="section-kicker">服务目录</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <div class="product-grid">
            <article v-for="product in recordsProp(component.props, 'products')" :key="stringProp(product, 'name')">
              <span>{{ stringProp(product, 'note') }}</span><h3>{{ stringProp(product, 'name') }}</h3><strong>{{ stringProp(product, 'price') }}</strong>
            </article>
          </div>
        </div>
      </template>

      <template v-else-if="component.type === 'content.steps'">
        <div class="content-card">
          <span class="section-kicker">流程</span><h2>{{ stringProp(component.props, 'title') }}</h2>
          <ol class="steps-list"><li v-for="(step, index) in stringsProp(component.props, 'steps')" :key="step"><span>{{ index + 1 }}</span>{{ step }}</li></ol>
        </div>
      </template>

      <template v-else-if="component.type === 'form.lead'">
        <form class="content-card lead-form" @submit.prevent="submitPreviewForm(component)">
          <span class="section-kicker">最少必要字段</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <p>{{ stringProp(component.props, 'description') }}</p>
          <template v-if="!submittedForms[component.id]">
            <label
              v-for="field in recordsProp(component.props, 'fields')"
              :key="stringProp(field, 'id')"
              :class="{ 'checkbox-field': stringProp(field, 'type') === 'checkbox' }"
            >
              <input
                v-if="stringProp(field, 'type') === 'checkbox'"
                type="checkbox"
                :required="booleanProp(field, 'required')"
              />
              <span>{{ stringProp(field, 'label') }}</span>
              <textarea
                v-if="stringProp(field, 'type') === 'textarea'"
                rows="4"
                :required="booleanProp(field, 'required')"
              />
              <select v-else-if="stringProp(field, 'type') === 'select'" :required="booleanProp(field, 'required')">
                <option value="">请选择</option><option v-for="option in stringsProp(field, 'options')" :key="option">{{ option }}</option>
              </select>
              <input
                v-else-if="stringProp(field, 'type') !== 'checkbox'"
                :type="stringProp(field, 'type', 'text')"
                :required="booleanProp(field, 'required')"
              />
            </label>
            <button type="submit" class="action-button primary">{{ stringProp(component.props, 'submitLabel') }}</button>
          </template>
          <div v-else class="success-state" role="status"><strong>演示提交已完成</strong><p>内容未保存，也未发送到 Webhook 或广告平台。</p><button type="button" @click="submittedForms[component.id] = false">重新填写</button></div>
        </form>
      </template>

      <template v-else-if="component.type === 'content.tags'">
        <div class="content-card"><span class="section-kicker">公开标签</span><h2>{{ stringProp(component.props, 'title') }}</h2><div class="tag-list"><span v-for="tag in stringsProp(component.props, 'tags')" :key="tag">{{ tag }}</span></div></div>
      </template>

      <template v-else-if="component.type === 'flow.quiz'">
        <div class="content-card quiz-card">
          <span class="section-kicker">交互问卷 · {{ Math.min(quizState(component.id).step + 1, recordsProp(component.props, 'questions').length) }}/{{ recordsProp(component.props, 'questions').length }}</span>
          <h2>{{ stringProp(component.props, 'title') }}</h2>
          <template v-if="!quizState(component.id).complete && currentQuestion(component)">
            <h3>{{ currentQuestionTitle(component) }}</h3>
            <div class="option-list"><button v-for="option in currentQuestionOptions(component)" :key="option" type="button" @click="chooseQuizOption(component, option)">{{ option }}</button></div>
          </template>
          <div v-else class="success-state"><strong>解释性建议</strong><p>{{ stringProp(component.props, 'result') }}</p><button type="button" @click="resetQuiz(component.id)">重新开始</button></div>
        </div>
      </template>

      <template v-else-if="component.type === 'content.release_info'">
        <div class="content-card release-card"><span class="section-kicker">已验证来源要求</span><h2>{{ stringProp(component.props, 'name') }}</h2><strong>{{ stringProp(component.props, 'version') }}</strong><p>{{ stringProp(component.props, 'source') }}</p><div class="tag-list"><span v-for="platform in stringsProp(component.props, 'platforms')" :key="platform">{{ platform }}</span></div><ul><li v-for="item in stringsProp(component.props, 'changelog')" :key="item">{{ item }}</li></ul></div>
      </template>

      <template v-else-if="component.type === 'data.metrics'">
        <div class="content-card"><span class="section-kicker">{{ stringProp(component.props, 'source') }}</span><h2>{{ stringProp(component.props, 'title') }}</h2><div class="metric-grid"><article v-for="metric in recordsProp(component.props, 'metrics')" :key="stringProp(metric, 'label')"><span>{{ stringProp(metric, 'label') }}</span><strong>{{ stringProp(metric, 'value') }}</strong><small>{{ stringProp(metric, 'trend') === 'up' ? '示例上行' : stringProp(metric, 'trend') === 'down' ? '示例下行' : '中性样本' }}</small></article></div></div>
      </template>

      <template v-else-if="component.type === 'flow.analysis'">
        <div class="content-card"><span class="section-kicker">模拟，不构成建议</span><h2>{{ stringProp(component.props, 'title') }}</h2><p>{{ stringProp(component.props, 'method') }}</p><ul><li v-for="item in stringsProp(component.props, 'findings')" :key="item">{{ item }}</li></ul></div>
      </template>

      <template v-else-if="component.type === 'gamification.wheel'">
        <div class="content-card wheel-card"><span class="section-kicker">概率公开</span><h2>{{ stringProp(component.props, 'title') }}</h2><div class="wheel-visual" aria-hidden="true"><span v-for="entry in recordsProp(component.props, 'entries')" :key="stringProp(entry, 'label')">{{ stringProp(entry, 'probability') }}</span></div><ul><li v-for="entry in recordsProp(component.props, 'entries')" :key="stringProp(entry, 'label')"><span>{{ stringProp(entry, 'label') }}</span><strong>{{ stringProp(entry, 'probability') }}</strong></li></ul><p>{{ stringProp(component.props, 'cost') }}</p><button type="button" class="action-button primary" @click="spinWheel(component)">运行确定性演示</button><strong v-if="wheelResults[component.id]" class="wheel-result">结果：{{ wheelResults[component.id] }}</strong></div>
      </template>

      <template v-else-if="component.type === 'content.media_card'">
        <div class="content-card"><span class="section-kicker">能力</span><h2>{{ stringProp(component.props, 'title') }}</h2><div class="media-card-grid"><article v-for="item in recordsProp(component.props, 'items')" :key="stringProp(item, 'title')"><h3>{{ stringProp(item, 'title') }}</h3><p>{{ stringProp(item, 'body') }}</p></article></div></div>
      </template>

      <template v-else-if="component.type === 'social.post'">
        <article class="content-card article-card"><span class="section-kicker">{{ stringProp(component.props, 'author') }} · {{ stringProp(component.props, 'date') }}</span><h2>{{ stringProp(component.props, 'title') }}</h2><p v-for="paragraph in stringsProp(component.props, 'paragraphs')" :key="paragraph">{{ paragraph }}</p><div class="tag-list"><span v-for="source in stringsProp(component.props, 'sources')" :key="source">来源：{{ source }}</span></div></article>
      </template>

      <template v-else-if="component.type === 'social.testimonials'">
        <div class="content-card"><span class="section-kicker">证据化反馈</span><h2>{{ stringProp(component.props, 'title') }}</h2><blockquote v-for="item in recordsProp(component.props, 'items')" :key="stringProp(item, 'quote')"><p>“{{ stringProp(item, 'quote') }}”</p><cite>{{ stringProp(item, 'attribution') }}</cite></blockquote></div>
      </template>

      <template v-else-if="component.type === 'access.gate'">
        <div class="content-card gate-card"><span class="gate-icon" aria-hidden="true">✓</span><h2>{{ stringProp(component.props, 'title') }}</h2><p>{{ stringProp(component.props, 'description') }}</p><div v-if="!gateStates[component.id] || gateStates[component.id] === 'idle'" class="action-row"><button type="button" class="action-button primary" @click="setGate(component, 'accepted')">{{ stringProp(component.props, 'acceptLabel') }}</button><button type="button" class="action-button secondary" @click="setGate(component, 'declined')">{{ stringProp(component.props, 'declineLabel') }}</button></div><div v-else class="success-state"><strong>{{ gateStates[component.id] === 'accepted' ? '已接受本地声明' : '已拒绝访问' }}</strong><p>该状态不代表服务端权限变化。</p><button type="button" @click="gateStates[component.id] = 'idle'">重置</button></div></div>
      </template>

      <template v-else-if="component.type === 'content.footer'">
        <footer class="page-footer"><strong>{{ stringProp(component.props, 'brand') }}</strong><div><a v-for="link in stringsProp(component.props, 'links')" :key="link" href="#policy" @click.prevent="handleTarget(component, { kind: 'anchor', componentId: 'policy' }, link)">{{ link }}</a></div><p>{{ stringProp(component.props, 'disclosure') }}</p></footer>
      </template>

      <template v-else>
        <div class="content-card generic-card"><span class="section-kicker">{{ component.type }}</span><p>该组件已进入共享注册表，当前模板预览使用安全通用占位。</p></div>
      </template>
    </section>
  </article>
</template>

<style scoped>
.marketing-page {
  --mkt-border: color-mix(in srgb, var(--mkt-text) 12%, transparent);
  width: 100%;
  min-height: 100%;
  margin: 0 auto;
  color: var(--mkt-text);
  background: var(--mkt-surface);
  font-family: var(--mkt-font);
  container-type: inline-size;
  overflow: clip;
}

.layout-mobile_column { max-width: var(--mkt-mobile-width); box-shadow: 0 28px 90px rgb(41 31 27 / 14%); }
.layout-responsive_full { max-width: var(--mkt-desktop-width); }
.device-mobile { max-width: 390px; }
.preview-ribbon { position: sticky; top: 0; z-index: 20; padding: 8px 18px; color: #fff; background: #151318; font-size: 11px; font-weight: 700; letter-spacing: .04em; text-align: center; }
.preview-notice { position: sticky; top: 31px; z-index: 19; margin: 0; padding: 10px 18px; color: var(--mkt-text); background: color-mix(in srgb, var(--mkt-accent-soft) 92%, white); border-bottom: 1px solid var(--mkt-border); font-size: 12px; text-align: center; }
.marketing-component { padding-inline: clamp(22px, 5.4cqi, 72px); }
.component-layout-header { padding-block: 18px; }
.page-header { display: flex; min-height: 48px; align-items: center; gap: 20px; }
.brand { display: inline-flex; align-items: center; gap: 10px; color: inherit; font-weight: 800; text-decoration: none; }
.brand-mark { display: grid; width: 36px; height: 36px; place-items: center; border-radius: 12px; color: white; background: var(--mkt-accent); }
.page-header nav { display: flex; gap: 5px; margin-left: auto; }
.page-header nav button, .page-header .header-badge { min-height: 40px; padding: 0 12px; border: 0; color: inherit; background: transparent; font: inherit; font-size: 12px; }
.page-header nav button { cursor: pointer; }
.header-badge { display: inline-flex; align-items: center; border-radius: 999px; background: var(--mkt-accent-soft) !important; font-weight: 700 !important; }
.component-content-rich_text { padding-top: clamp(54px, 10cqi, 120px); }
.rich-text { max-width: 760px; }
.eyebrow, .section-kicker { display: block; margin-bottom: 14px; color: var(--mkt-accent); font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
h1, h2, h3, p { margin-top: 0; }
h1 { max-width: 820px; margin-bottom: 24px; font-size: clamp(40px, 7.2cqi, 86px); line-height: .99; letter-spacing: -.055em; }
h2 { margin-bottom: 18px; font-size: clamp(25px, 4cqi, 44px); line-height: 1.08; letter-spacing: -.035em; }
h3 { margin-bottom: 10px; font-size: 18px; }
.rich-text p { max-width: 690px; margin-bottom: 0; color: color-mix(in srgb, var(--mkt-text) 72%, transparent); font-size: clamp(15px, 2cqi, 19px); line-height: 1.75; }
.component-action-group, .component-action-button { padding-top: 28px; }
.action-row { display: flex; flex-wrap: wrap; gap: 12px; }
.action-button { min-height: 48px; padding: 0 22px; border: 1px solid transparent; border-radius: 999px; font: inherit; font-weight: 800; cursor: pointer; }
.action-button.primary { color: white; background: var(--mkt-accent); box-shadow: 0 12px 30px color-mix(in srgb, var(--mkt-accent) 26%, transparent); }
.action-button.secondary { color: var(--mkt-text); border-color: var(--mkt-border); background: transparent; }
.component-media-image { padding-top: clamp(36px, 6cqi, 72px); }
.hero-image { margin: 0; border-radius: var(--mkt-radius); overflow: hidden; box-shadow: 0 24px 70px rgb(36 23 17 / 13%); }
.hero-image img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; }
.content-card, .profile-card, .video-card { margin-top: clamp(32px, 6cqi, 76px); padding: clamp(22px, 4.6cqi, 52px); border: 1px solid var(--mkt-border); border-radius: var(--mkt-radius); background: color-mix(in srgb, white 76%, var(--mkt-surface)); box-shadow: 0 20px 70px rgb(34 24 19 / 6%); }
.content-card p, .profile-card p, .video-card figcaption { color: color-mix(in srgb, var(--mkt-text) 68%, transparent); line-height: 1.7; }
.content-card ul { display: grid; gap: 11px; margin: 22px 0 0; padding: 0; list-style: none; }
.content-card li { position: relative; padding-left: 24px; line-height: 1.55; }
.content-card li::before { position: absolute; left: 0; color: var(--mkt-accent); content: '✓'; font-weight: 900; }
.tone-notice { background: var(--mkt-accent-soft); }
.profile-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.profile-card { display: grid; grid-template-columns: minmax(120px, .8fr) 1.2fr; gap: 24px; align-items: center; }
.profile-card img { width: 100%; aspect-ratio: 1; border-radius: var(--mkt-radius); object-fit: cover; }
.profile-card span { color: var(--mkt-accent); font-size: 12px; font-weight: 800; }
.profile-card h2 { margin: 5px 0 10px; }
.contact-list, .option-list { display: grid; gap: 10px; }
.contact-list button, .option-list button { display: flex; min-height: 48px; align-items: center; justify-content: space-between; padding: 0 16px; border: 1px solid var(--mkt-border); border-radius: 14px; color: inherit; background: white; font: inherit; font-weight: 700; cursor: pointer; }
.faq-card details { border-top: 1px solid var(--mkt-border); }
.faq-card summary { display: flex; min-height: 58px; align-items: center; justify-content: space-between; gap: 18px; cursor: pointer; font-weight: 750; }
.faq-card details p { padding: 0 8px 18px 0; }
.product-grid, .metric-grid, .media-card-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.product-grid article, .metric-grid article, .media-card-grid article { padding: 20px; border-radius: var(--mkt-radius); background: var(--mkt-accent-soft); }
.product-grid span, .metric-grid span { color: color-mix(in srgb, var(--mkt-text) 58%, transparent); font-size: 12px; }
.product-grid strong, .metric-grid strong { display: block; margin-top: 16px; color: var(--mkt-accent); font-size: 22px; }
.metric-grid small { display: block; margin-top: 8px; }
.steps-list { display: grid; gap: 12px; padding: 0; counter-reset: item; list-style: none; }
.steps-list li { display: flex; min-height: 56px; align-items: center; gap: 14px; padding: 10px 14px; border-radius: 16px; background: var(--mkt-accent-soft); }
.steps-list li::before { display: none; }
.steps-list span { display: grid; width: 34px; height: 34px; flex: 0 0 auto; place-items: center; border-radius: 50%; color: white; background: var(--mkt-accent); font-weight: 800; }
.lead-form label { display: grid; gap: 8px; margin-top: 16px; font-size: 13px; font-weight: 750; }
.lead-form input:not([type='checkbox']), .lead-form textarea, .lead-form select { width: 100%; min-height: 48px; padding: 12px 14px; border: 1px solid var(--mkt-border); border-radius: 13px; color: inherit; background: white; font: inherit; box-sizing: border-box; }
.lead-form textarea { resize: vertical; }
.lead-form .checkbox-field { grid-template-columns: 24px 1fr; align-items: start; }
.lead-form .checkbox-field input { width: 20px; height: 20px; margin: 1px 0 0; accent-color: var(--mkt-accent); }
.lead-form > .action-button { margin-top: 20px; }
.success-state { margin-top: 20px; padding: 20px; border-radius: 16px; background: var(--mkt-accent-soft); }
.success-state strong { display: block; margin-bottom: 6px; }
.success-state button { min-height: 44px; padding: 0; border: 0; color: var(--mkt-accent); background: transparent; font: inherit; font-weight: 800; cursor: pointer; }
.tag-list { display: flex; flex-wrap: wrap; gap: 8px; }
.tag-list span { padding: 8px 12px; border-radius: 999px; color: var(--mkt-accent); background: var(--mkt-accent-soft); font-size: 12px; font-weight: 750; }
.video-card { position: relative; padding: 0; overflow: hidden; }
.video-card img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.video-card button { position: absolute; top: 42%; left: 50%; display: grid; width: 62px; height: 62px; translate: -50% -50%; place-items: center; border: 0; border-radius: 50%; color: white; background: var(--mkt-accent); font-size: 20px; cursor: pointer; }
.video-card figcaption { display: grid; gap: 5px; padding: 20px 24px; }
.release-card > strong { display: inline-flex; padding: 8px 12px; border-radius: 999px; color: var(--mkt-accent); background: var(--mkt-accent-soft); }
.wheel-visual { display: grid; width: min(240px, 70%); margin: 24px auto; aspect-ratio: 1; place-items: center; border: 18px solid var(--mkt-accent-soft); border-radius: 50%; background: conic-gradient(var(--mkt-accent) 0 50%, #ffc463 50% 85%, #73cbbf 85% 100%); box-shadow: inset 0 0 0 6px white; }
.wheel-visual span { grid-area: 1/1; padding: 7px 10px; border-radius: 999px; background: white; font-size: 11px; font-weight: 800; }
.wheel-visual span:nth-child(1) { translate: 0 -62px; }.wheel-visual span:nth-child(2) { translate: 55px 34px; }.wheel-visual span:nth-child(3) { translate: -55px 34px; }
.wheel-card ul li { display: flex; justify-content: space-between; }.wheel-result { display: block; margin-top: 18px; color: var(--mkt-accent); }
.article-card > p { max-width: 760px; font-size: 16px; }
blockquote { margin: 20px 0 0; padding: 22px; border-left: 4px solid var(--mkt-accent); border-radius: 0 16px 16px 0; background: var(--mkt-accent-soft); }
blockquote cite { font-size: 12px; font-style: normal; font-weight: 750; }
.gate-card { text-align: center; }.gate-card .action-row { justify-content: center; }.gate-icon { display: grid; width: 56px; height: 56px; margin: 0 auto 18px; place-items: center; border-radius: 50%; color: white; background: var(--mkt-accent); font-size: 24px; font-weight: 900; }
.component-content-footer { padding-top: 64px; }
.page-footer { display: grid; gap: 16px; padding-block: 34px; border-top: 1px solid var(--mkt-border); }
.page-footer div { display: flex; flex-wrap: wrap; gap: 16px; }.page-footer a { color: inherit; font-size: 12px; }.page-footer p { margin: 0; color: color-mix(in srgb, var(--mkt-text) 55%, transparent); font-size: 11px; line-height: 1.6; }
.generic-card { border-style: dashed; }

@container (max-width: 620px) {
  .page-header nav, .header-badge { display: none; }
  .component-content-rich_text { padding-top: 48px; }
  h1 { font-size: clamp(38px, 12cqi, 54px); }
  .action-row { display: grid; grid-template-columns: 1fr; }
  .action-button { width: 100%; }
  .profile-grid, .profile-card, .product-grid, .metric-grid, .media-card-grid { grid-template-columns: 1fr; }
  .profile-card { gap: 16px; }
  .profile-card img { aspect-ratio: 16 / 10; }
  .content-card, .profile-card, .video-card { margin-top: 28px; }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; animation-duration: .01ms !important; }
}
</style>

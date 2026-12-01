/**
 * 营销落地页共享合同。
 *
 * 页面只允许由版本化组件、结构化链接和 JSON 属性组成；普通组件属性中
 * 不接受任意 HTML、脚本、事件处理器或可执行代码。
 */

export const MARKETING_DOCUMENT_SCHEMA_VERSION = 1 as const

export const MARKETING_LAYOUT_PROFILES = ['mobile_column', 'responsive_full'] as const
export type MarketingLayoutProfile = typeof MARKETING_LAYOUT_PROFILES[number]

export const MARKETING_LINK_KINDS = ['none', 'anchor', 'external', 'channel', 'download'] as const
export type MarketingLinkKind = typeof MARKETING_LINK_KINDS[number]

export const MARKETING_CHANNEL_PROVIDERS = ['whatsapp', 'line', 'telegram', 'kakao', 'email'] as const
export type MarketingChannelProvider = typeof MARKETING_CHANNEL_PROVIDERS[number]

export const MARKETING_COMPONENT_TYPES = [
  'action.button',
  'action.sticky',
  'action.copy',
  'action.group',
  'media.image',
  'media.video',
  'media.carousel',
  'content.rich_text',
  'content.ticker',
  'content.media_card',
  'content.tags',
  'commerce.product',
  'commerce.offer',
  'data.timer',
  'social.post',
  'social.profile',
  'social.location',
  'social.testimonials',
  'content.faq',
  'content.footer',
  'data.metrics',
  'layout.section_style',
  'flow.quiz',
  'overlay.dialog',
  'form.lead',
  'gamification.scratch',
  'flow.analysis',
  'social.contact',
  'content.info_card',
  'flow.redirect',
  'access.gate',
  'gamification.wheel',
  'commerce.payment_methods',
  'layout.header',
  'content.steps',
  'content.release_info',
  'commerce.budget',
] as const

export type MarketingComponentType = typeof MARKETING_COMPONENT_TYPES[number]
export type MarketingComponentPriority = 'P0' | 'P1' | 'P2'
export type MarketingComponentGroup = '行动' | '媒体' | '内容' | '商业' | '数据' | '社交' | '布局' | '流程' | '叠层' | '表单' | '互动' | '访问'

export interface MarketingComponentDefinition {
  type: MarketingComponentType
  label: string
  group: MarketingComponentGroup
  priority: MarketingComponentPriority
  requiredProps: readonly string[]
}

export const MARKETING_COMPONENT_DEFINITIONS = [
  { type: 'action.button', label: '按钮', group: '行动', priority: 'P0', requiredProps: ['label', 'target'] },
  { type: 'action.sticky', label: '固定行动条', group: '行动', priority: 'P0', requiredProps: ['label'] },
  { type: 'action.copy', label: '复制动作', group: '行动', priority: 'P1', requiredProps: ['value'] },
  { type: 'action.group', label: '行动组', group: '行动', priority: 'P0', requiredProps: ['actions'] },
  { type: 'media.image', label: '图片', group: '媒体', priority: 'P0', requiredProps: ['src', 'alt'] },
  { type: 'media.video', label: '视频', group: '媒体', priority: 'P1', requiredProps: ['poster', 'caption'] },
  { type: 'media.carousel', label: '轮播', group: '媒体', priority: 'P1', requiredProps: ['items'] },
  { type: 'content.rich_text', label: '受控富文本', group: '内容', priority: 'P0', requiredProps: ['title', 'body'] },
  { type: 'content.ticker', label: '公告条', group: '内容', priority: 'P1', requiredProps: ['items'] },
  { type: 'content.media_card', label: '图文卡', group: '内容', priority: 'P0', requiredProps: ['items'] },
  { type: 'content.tags', label: '标签', group: '内容', priority: 'P0', requiredProps: ['tags'] },
  { type: 'commerce.product', label: '商品目录', group: '商业', priority: 'P1', requiredProps: ['products'] },
  { type: 'commerce.offer', label: '报价配置', group: '商业', priority: 'P1', requiredProps: ['items'] },
  { type: 'data.timer', label: '计时器', group: '数据', priority: 'P1', requiredProps: ['endsAt'] },
  { type: 'social.post', label: '文章', group: '社交', priority: 'P1', requiredProps: ['title', 'author'] },
  { type: 'social.profile', label: '人物资料', group: '社交', priority: 'P1', requiredProps: ['profiles'] },
  { type: 'social.location', label: '区域说明', group: '社交', priority: 'P2', requiredProps: ['region'] },
  { type: 'social.testimonials', label: '证据化评价', group: '社交', priority: 'P1', requiredProps: ['items'] },
  { type: 'content.faq', label: '问答', group: '内容', priority: 'P0', requiredProps: ['items'] },
  { type: 'content.footer', label: '页脚', group: '内容', priority: 'P0', requiredProps: ['brand', 'disclosure'] },
  { type: 'data.metrics', label: '指标', group: '数据', priority: 'P1', requiredProps: ['metrics', 'source'] },
  { type: 'layout.section_style', label: '区块样式', group: '布局', priority: 'P0', requiredProps: [] },
  { type: 'flow.quiz', label: '问卷', group: '流程', priority: 'P1', requiredProps: ['questions', 'result'] },
  { type: 'overlay.dialog', label: '对话框', group: '叠层', priority: 'P0', requiredProps: ['title'] },
  { type: 'form.lead', label: '线索表单', group: '表单', priority: 'P0', requiredProps: ['fields', 'submitLabel'] },
  { type: 'gamification.scratch', label: '刮卡', group: '互动', priority: 'P2', requiredProps: ['probabilities'] },
  { type: 'flow.analysis', label: '模拟分析', group: '流程', priority: 'P2', requiredProps: ['method', 'findings'] },
  { type: 'social.contact', label: '联系渠道', group: '社交', priority: 'P0', requiredProps: ['channels'] },
  { type: 'content.info_card', label: '信息卡', group: '内容', priority: 'P0', requiredProps: ['title', 'items'] },
  { type: 'flow.redirect', label: '安全跳转', group: '流程', priority: 'P1', requiredProps: ['target'] },
  { type: 'access.gate', label: '访问声明', group: '访问', priority: 'P1', requiredProps: ['title', 'description'] },
  { type: 'gamification.wheel', label: '透明转盘', group: '互动', priority: 'P2', requiredProps: ['entries', 'cost'] },
  { type: 'commerce.payment_methods', label: '付款方式展示', group: '商业', priority: 'P2', requiredProps: ['methods'] },
  { type: 'layout.header', label: '页头', group: '布局', priority: 'P0', requiredProps: ['brand'] },
  { type: 'content.steps', label: '步骤', group: '内容', priority: 'P0', requiredProps: ['steps'] },
  { type: 'content.release_info', label: '发布信息', group: '内容', priority: 'P1', requiredProps: ['name', 'version'] },
  { type: 'commerce.budget', label: '预算估算', group: '商业', priority: 'P2', requiredProps: ['ranges'] },
] as const satisfies readonly MarketingComponentDefinition[]

export type MarketingJsonPrimitive = string | number | boolean | null
export type MarketingJsonValue = MarketingJsonPrimitive | MarketingJsonObject | MarketingJsonValue[]
export interface MarketingJsonObject { [key: string]: MarketingJsonValue }

export type MarketingLinkTarget =
  | { kind: 'none' }
  | { kind: 'anchor'; componentId: string }
  | { kind: 'external'; url: string; openInNewTab?: boolean }
  | { kind: 'channel'; provider: MarketingChannelProvider; targetId: string }
  | { kind: 'download'; assetId: string }

export interface MarketingComponentInstance {
  id: string
  type: MarketingComponentType
  schemaVersion: 1
  props: MarketingJsonObject
  style?: Record<string, string | number | boolean>
  visibility?: {
    enabled: boolean
    startAt?: string
    endAt?: string
  }
  analytics?: {
    componentKey: string
    defaultEvent?: string
  }
  accessibility?: {
    label?: string
    description?: string
  }
}

export interface MarketingPageTheme {
  accent: string
  accentSoft: string
  surface: string
  text: string
  radius: string
  fontFamily: string
}

export interface MarketingPageDocument {
  schemaVersion: 1
  pageId: string
  locale: string
  settings: {
    title: string
    description?: string
    layoutProfile: MarketingLayoutProfile
    mobileContentWidth?: number
    desktopContentWidth?: number
    theme: MarketingPageTheme
    seo: {
      title: string
      description: string
      noIndex: boolean
    }
  }
  source?: {
    kind: 'blank' | 'template' | 'duplicate'
    catalogId?: string
    version?: number
  }
  policy: {
    riskLevel: 'low' | 'medium' | 'high'
    disclosure: string
    publishChecks: string[]
    independentReviewRequired: boolean
  }
  components: MarketingComponentInstance[]
  forms: Array<{ formId: string; versionId: string }>
}

export interface MarketingBlueprintDefinition {
  id: `BP-${string}`
  name: string
  shortName: string
  priority: MarketingComponentPriority
  direction: string
  publishChecks: readonly string[]
}

export interface MarketingTemplateManifest {
  schemaVersion: 1
  catalogId: string
  slug: string
  name: string
  summary: string
  version: number
  locale: string
  industry: string
  categories: readonly string[]
  blueprintId: string
  layoutProfile: MarketingLayoutProfile
  supportedDevices: readonly ['mobile', 'desktop']
  componentSchemaVersion: 1
  status: 'draft' | 'review' | 'approved' | 'rejected' | 'deprecated'
  source: {
    type: 'original' | 'licensed'
    reference: string
  }
  license: {
    status: 'pending_review' | 'verified'
    evidenceReference: string
  }
  policy: MarketingPageDocument['policy']
  research: {
    sequence: number
    templateId: number
    previewId: number
    sourceSignals: string
    sourceHtmlSha256Prefix: string
    capturedAt: string
    cleanRoom: true
  }
  pageDocument: MarketingPageDocument
}

export type MarketingValidationSeverity = 'error' | 'warning' | 'review'

export interface MarketingValidationIssue {
  code: string
  severity: MarketingValidationSeverity
  message: string
  componentId?: string
  path?: string
}

export interface MarketingValidationResult {
  valid: boolean
  publishable: boolean
  issues: MarketingValidationIssue[]
}

export function createMarketingComponent(
  type: MarketingComponentType,
  id: string,
  props: MarketingJsonObject,
  options: {
    defaultEvent?: string
    accessibility?: MarketingComponentInstance['accessibility']
    style?: MarketingComponentInstance['style']
  } = {},
): MarketingComponentInstance {
  return {
    id,
    type,
    schemaVersion: 1,
    props,
    visibility: { enabled: true },
    analytics: {
      componentKey: id,
      ...(options.defaultEvent ? { defaultEvent: options.defaultEvent } : {}),
    },
    ...(options.accessibility ? { accessibility: options.accessibility } : {}),
    ...(options.style ? { style: options.style } : {}),
  }
}

export function isSafeMarketingLinkTarget(value: unknown): value is MarketingLinkTarget {
  if (!isRecord(value) || typeof value.kind !== 'string') return false
  if (value.kind === 'none') return true
  if (value.kind === 'anchor') return typeof value.componentId === 'string' && SAFE_RESOURCE_ID.test(value.componentId)
  if (value.kind === 'download') return typeof value.assetId === 'string' && SAFE_RESOURCE_ID.test(value.assetId)
  if (value.kind === 'channel') {
    return typeof value.provider === 'string'
      && MARKETING_CHANNEL_PROVIDERS.some(provider => provider === value.provider)
      && typeof value.targetId === 'string'
      && value.targetId.trim().length > 0
      && value.targetId.length <= 200
  }
  if (value.kind !== 'external' || typeof value.url !== 'string') return false
  try {
    const parsed = new URL(value.url)
    return parsed.protocol === 'https:'
      && parsed.hostname.length > 0
      && !parsed.username
      && !parsed.password
  } catch {
    return false
  }
}

export function isSafeMarketingMediaSource(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 240 || value.includes('..') || value.includes('\\')) return false
  if (!value.startsWith('/marketing-assets/') && !value.startsWith('/api/media/')) return false
  return /^\/[A-Za-z0-9][A-Za-z0-9/_-]*(?:\.[A-Za-z0-9]{1,8})?$/u.test(value)
}

export function validateMarketingPageDocument(
  value: unknown,
  options: { mode?: 'draft' | 'publish' } = {},
): MarketingValidationResult {
  const issues: MarketingValidationIssue[] = []
  if (!isRecord(value)) {
    return validationResult([{ code: 'DOCUMENT_INVALID', severity: 'error', message: '页面文档必须是对象' }])
  }

  if (value.schemaVersion !== MARKETING_DOCUMENT_SCHEMA_VERSION) {
    issues.push({ code: 'SCHEMA_VERSION_UNSUPPORTED', severity: 'error', message: '页面文档版本不受支持', path: 'schemaVersion' })
  }
  if (typeof value.pageId !== 'string' || !SAFE_RESOURCE_ID.test(value.pageId)) {
    issues.push({ code: 'PAGE_ID_INVALID', severity: 'error', message: '页面标识格式无效', path: 'pageId' })
  }
  if (typeof value.locale !== 'string' || value.locale.length < 2 || value.locale.length > 20) {
    issues.push({ code: 'LOCALE_INVALID', severity: 'error', message: '页面语言格式无效', path: 'locale' })
  }
  if (!isRecord(value.settings)) {
    issues.push({ code: 'SETTINGS_INVALID', severity: 'error', message: '页面设置缺失', path: 'settings' })
  } else {
    validateSettings(value.settings, issues)
  }
  if (!isRecord(value.policy)) {
    issues.push({ code: 'POLICY_INVALID', severity: 'error', message: '页面政策信息缺失', path: 'policy' })
  } else {
    validatePolicy(value.policy, issues, options.mode ?? 'draft')
  }

  if (!Array.isArray(value.components) || value.components.length === 0) {
    issues.push({ code: 'COMPONENTS_EMPTY', severity: 'error', message: '页面至少需要一个组件', path: 'components' })
  } else if (value.components.length > 100) {
    issues.push({ code: 'COMPONENTS_LIMIT_EXCEEDED', severity: 'error', message: '单页组件不能超过 100 个', path: 'components' })
  } else {
    validateComponents(value.components, issues)
  }

  if (!Array.isArray(value.forms)) {
    issues.push({ code: 'FORMS_INVALID', severity: 'error', message: '表单引用必须是数组', path: 'forms' })
  }
  scanForExecutableContent(value, '', issues)
  return validationResult(issues)
}

export function isMarketingPageDocument(value: unknown): value is MarketingPageDocument {
  return validateMarketingPageDocument(value).valid
}

const SAFE_RESOURCE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u
const SAFE_COMPONENT_TYPE = new Set<string>(MARKETING_COMPONENT_TYPES)
const COMPONENT_DEFINITION_BY_TYPE = new Map<string, MarketingComponentDefinition>(
  MARKETING_COMPONENT_DEFINITIONS.map(definition => [definition.type, definition]),
)
const EXECUTABLE_KEYS = new Set(['html', 'rawHtml', 'script', 'javascript', 'eventHandler', 'onClick', 'onLoad', 'srcdoc'])
const MEDIA_SOURCE_KEYS = new Set(['src', 'poster', 'image'])
const MAX_DOCUMENT_DEPTH = 20
const SAFE_THEME_COLOR = /^#[0-9A-Fa-f]{6}$/u
const SAFE_THEME_RADIUS = /^(?:0|[1-9][0-9]?)px$/u
const SAFE_FONT_FAMILY = /^[\p{L}\p{N}\s,.-]{1,120}$/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validationResult(issues: MarketingValidationIssue[]): MarketingValidationResult {
  return {
    valid: !issues.some(issue => issue.severity === 'error'),
    publishable: !issues.some(issue => issue.severity === 'error' || issue.severity === 'review'),
    issues,
  }
}

function validateSettings(settings: Record<string, unknown>, issues: MarketingValidationIssue[]): void {
  if (typeof settings.title !== 'string' || settings.title.trim().length === 0 || settings.title.length > 120) {
    issues.push({ code: 'TITLE_INVALID', severity: 'error', message: '页面标题必须为 1–120 个字符', path: 'settings.title' })
  }
  if (typeof settings.layoutProfile !== 'string'
    || !MARKETING_LAYOUT_PROFILES.some(profile => profile === settings.layoutProfile)) {
    issues.push({ code: 'LAYOUT_PROFILE_INVALID', severity: 'error', message: '页面布局配置无效', path: 'settings.layoutProfile' })
  }
  if (!isRecord(settings.theme)) {
    issues.push({ code: 'THEME_INVALID', severity: 'error', message: '页面主题缺失', path: 'settings.theme' })
  } else {
    for (const key of ['accent', 'accentSoft', 'surface', 'text'] as const) {
      if (typeof settings.theme[key] !== 'string' || !SAFE_THEME_COLOR.test(settings.theme[key])) {
        issues.push({ code: 'THEME_COLOR_INVALID', severity: 'error', message: `主题颜色 ${key} 必须是六位十六进制色值`, path: `settings.theme.${key}` })
      }
    }
    if (typeof settings.theme.radius !== 'string' || !SAFE_THEME_RADIUS.test(settings.theme.radius)) {
      issues.push({ code: 'THEME_RADIUS_INVALID', severity: 'error', message: '主题圆角必须是 0–99px', path: 'settings.theme.radius' })
    }
    if (typeof settings.theme.fontFamily !== 'string' || !SAFE_FONT_FAMILY.test(settings.theme.fontFamily)) {
      issues.push({ code: 'THEME_FONT_INVALID', severity: 'error', message: '主题字体格式无效', path: 'settings.theme.fontFamily' })
    }
  }
  if (!isRecord(settings.seo)
    || typeof settings.seo.title !== 'string'
    || typeof settings.seo.description !== 'string'
    || typeof settings.seo.noIndex !== 'boolean') {
    issues.push({ code: 'SEO_INVALID', severity: 'error', message: 'SEO 设置格式无效', path: 'settings.seo' })
  }
}

function validatePolicy(
  policy: Record<string, unknown>,
  issues: MarketingValidationIssue[],
  mode: 'draft' | 'publish',
): void {
  if (policy.riskLevel !== 'low' && policy.riskLevel !== 'medium' && policy.riskLevel !== 'high') {
    issues.push({ code: 'RISK_LEVEL_INVALID', severity: 'error', message: '风险等级无效', path: 'policy.riskLevel' })
  }
  if (!Array.isArray(policy.publishChecks) || policy.publishChecks.length === 0) {
    issues.push({ code: 'PUBLISH_CHECKS_EMPTY', severity: 'error', message: '发布检查清单不能为空', path: 'policy.publishChecks' })
  }
  if (mode === 'publish' && policy.independentReviewRequired === true) {
    issues.push({ code: 'INDEPENDENT_REVIEW_REQUIRED', severity: 'review', message: '该页面必须完成独立复核后才能发布', path: 'policy' })
  }
}

function validateComponents(components: unknown[], issues: MarketingValidationIssue[]): void {
  const ids = new Set<string>()
  for (const [index, component] of components.entries()) {
    if (!isRecord(component)) {
      issues.push({ code: 'COMPONENT_INVALID', severity: 'error', message: '组件实例必须是对象', path: `components.${index}` })
      continue
    }
    const id = typeof component.id === 'string' ? component.id : ''
    if (!SAFE_RESOURCE_ID.test(id)) {
      issues.push({ code: 'COMPONENT_ID_INVALID', severity: 'error', message: '组件标识格式无效', path: `components.${index}.id` })
    } else if (ids.has(id)) {
      issues.push({ code: 'COMPONENT_ID_DUPLICATE', severity: 'error', message: `组件标识重复：${id}`, componentId: id })
    }
    ids.add(id)

    const type = typeof component.type === 'string' ? component.type : ''
    if (!SAFE_COMPONENT_TYPE.has(type)) {
      issues.push({ code: 'COMPONENT_TYPE_UNKNOWN', severity: 'error', message: `组件类型未注册：${type || '空'}`, componentId: id })
      continue
    }
    if (component.schemaVersion !== 1) {
      issues.push({ code: 'COMPONENT_SCHEMA_UNSUPPORTED', severity: 'error', message: '组件版本不受支持', componentId: id })
    }
    if (!isRecord(component.props)) {
      issues.push({ code: 'COMPONENT_PROPS_INVALID', severity: 'error', message: '组件属性必须是对象', componentId: id })
      continue
    }
    const definition = COMPONENT_DEFINITION_BY_TYPE.get(type)
    for (const requiredProp of definition?.requiredProps ?? []) {
      if (!(requiredProp in component.props) || component.props[requiredProp] === null || component.props[requiredProp] === '') {
        issues.push({
          code: 'COMPONENT_PROP_REQUIRED',
          severity: 'error',
          message: `缺少必填属性：${requiredProp}`,
          componentId: id,
          path: `components.${index}.props.${requiredProp}`,
        })
      }
    }
    validateLinkTargets(component.props, `components.${index}.props`, id, issues)
  }
}

function validateLinkTargets(
  value: unknown,
  path: string,
  componentId: string,
  issues: MarketingValidationIssue[],
  depth = 0,
): void {
  if (depth > MAX_DOCUMENT_DEPTH) {
    pushDepthIssue(issues, path)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateLinkTargets(item, `${path}.${index}`, componentId, issues, depth + 1))
    return
  }
  if (!isRecord(value)) return
  if (typeof value.kind === 'string' && MARKETING_LINK_KINDS.some(kind => kind === value.kind)) {
    if (!isSafeMarketingLinkTarget(value)) {
      issues.push({ code: 'LINK_TARGET_UNSAFE', severity: 'error', message: '链接目标不安全或格式无效', componentId, path })
    }
    return
  }
  for (const [key, nested] of Object.entries(value)) validateLinkTargets(nested, `${path}.${key}`, componentId, issues, depth + 1)
}

function scanForExecutableContent(value: unknown, path: string, issues: MarketingValidationIssue[], depth = 0): void {
  if (depth > MAX_DOCUMENT_DEPTH) {
    pushDepthIssue(issues, path)
    return
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanForExecutableContent(item, `${path}.${index}`, issues, depth + 1))
    return
  }
  if (!isRecord(value)) return
  for (const [key, nested] of Object.entries(value)) {
    const nextPath = path ? `${path}.${key}` : key
    if (EXECUTABLE_KEYS.has(key)) {
      issues.push({ code: 'EXECUTABLE_CONTENT_FORBIDDEN', severity: 'error', message: `普通页面文档不允许可执行字段：${key}`, path: nextPath })
    }
    if (MEDIA_SOURCE_KEYS.has(key) && !isSafeMarketingMediaSource(nested)) {
      issues.push({ code: 'MEDIA_SOURCE_UNSAFE', severity: 'error', message: `媒体字段 ${key} 必须引用受控同源资源`, path: nextPath })
    }
    scanForExecutableContent(nested, nextPath, issues, depth + 1)
  }
}

function pushDepthIssue(issues: MarketingValidationIssue[], path: string): void {
  if (issues.some(issue => issue.code === 'DOCUMENT_DEPTH_EXCEEDED')) return
  issues.push({ code: 'DOCUMENT_DEPTH_EXCEEDED', severity: 'error', message: `页面文档嵌套不能超过 ${MAX_DOCUMENT_DEPTH} 层`, path })
}

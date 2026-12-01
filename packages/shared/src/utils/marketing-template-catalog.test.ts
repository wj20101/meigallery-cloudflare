import { describe, expect, it } from 'vitest'
import {
  MARKETING_COMPONENT_DEFINITIONS,
  isSafeMarketingLinkTarget,
  isSafeMarketingMediaSource,
  validateMarketingPageDocument,
} from '../types/marketing-landing-page'
import {
  MARKETING_BLUEPRINTS,
  MARKETING_TEMPLATE_CATALOG,
  MARKETING_TEMPLATE_CATALOG_STATS,
} from '../constants/marketing-template-catalog'

const EXPECTED_BLUEPRINT_COUNTS: Record<string, number> = {
  'BP-01': 6,
  'BP-02': 14,
  'BP-03': 14,
  'BP-04': 4,
  'BP-05': 4,
  'BP-06': 3,
  'BP-07': 2,
  'BP-08': 3,
  'BP-09': 6,
  'BP-10': 4,
  'BP-11': 2,
  'BP-12': 1,
}

describe('营销落地页共享合同与模板目录', () => {
  it('完整包含 63 个唯一研究条目、12 个蓝图和 37 个组件定义', () => {
    expect(MARKETING_TEMPLATE_CATALOG).toHaveLength(63)
    expect(MARKETING_BLUEPRINTS).toHaveLength(12)
    expect(MARKETING_COMPONENT_DEFINITIONS).toHaveLength(37)
    expect(MARKETING_TEMPLATE_CATALOG_STATS.templates).toBe(63)
    expect(new Set(MARKETING_TEMPLATE_CATALOG.map(item => item.catalogId))).toHaveProperty('size', 63)
    expect(new Set(MARKETING_TEMPLATE_CATALOG.map(item => item.research.templateId))).toHaveProperty('size', 63)
    expect(new Set(MARKETING_TEMPLATE_CATALOG.map(item => item.research.previewId))).toHaveProperty('size', 63)
  })

  it('12 类蓝图覆盖数与实施规范一致', () => {
    for (const [blueprintId, expected] of Object.entries(EXPECTED_BLUEPRINT_COUNTS)) {
      expect(MARKETING_TEMPLATE_CATALOG.filter(item => item.blueprintId === blueprintId)).toHaveLength(expected)
    }
  })

  it('63 个页面文档都通过草稿校验且保持待治理状态', () => {
    for (const template of MARKETING_TEMPLATE_CATALOG) {
      const result = validateMarketingPageDocument(template.pageDocument)
      expect(result.valid, `${template.catalogId}: ${JSON.stringify(result.issues)}`).toBe(true)
      expect(template.status).toBe('draft')
      expect(template.license.status).toBe('pending_review')
      expect(template.research.cleanRoom).toBe(true)
      expect(template.research.sourceHtmlSha256Prefix).toMatch(/^[a-f0-9]{12}$/u)
      expect(template.pageDocument.components.length).toBeGreaterThanOrEqual(7)
    }
  })

  it('高风险蓝图不能直接通过发布检查', () => {
    for (const template of MARKETING_TEMPLATE_CATALOG.filter(item => item.policy.riskLevel === 'high')) {
      const result = validateMarketingPageDocument(template.pageDocument, { mode: 'publish' })
      expect(result.valid).toBe(true)
      expect(result.publishable).toBe(false)
      expect(result.issues.some(issue => issue.code === 'INDEPENDENT_REVIEW_REQUIRED')).toBe(true)
    }
  })

  it('结构化链接拒绝危险协议、凭证和无效标识', () => {
    expect(isSafeMarketingLinkTarget({ kind: 'external', url: 'https://example.com/path' })).toBe(true)
    expect(isSafeMarketingLinkTarget({ kind: 'external', url: 'javascript:alert(1)' })).toBe(false)
    expect(isSafeMarketingLinkTarget({ kind: 'external', url: 'data:text/html,test' })).toBe(false)
    expect(isSafeMarketingLinkTarget({ kind: 'external', url: 'https://user:pass@example.com' })).toBe(false)
    expect(isSafeMarketingLinkTarget({ kind: 'anchor', componentId: 'details' })).toBe(true)
    expect(isSafeMarketingLinkTarget({ kind: 'anchor', componentId: 'bad id' })).toBe(false)
  })

  it('媒体只允许受控同源路径', () => {
    expect(isSafeMarketingMediaSource('/marketing-assets/hero-gallery.svg')).toBe(true)
    expect(isSafeMarketingMediaSource('/api/media/asset_1/thumbnail')).toBe(true)
    expect(isSafeMarketingMediaSource('https://tracker.example/pixel.png')).toBe(false)
    expect(isSafeMarketingMediaSource('data:image/svg+xml,<svg/>')).toBe(false)
    expect(isSafeMarketingMediaSource('/marketing-assets/../secret.svg')).toBe(false)
  })

  it('普通页面文档拒绝任意 HTML 和事件处理器字段', () => {
    const source = MARKETING_TEMPLATE_CATALOG[0]
    expect(source).toBeDefined()
    if (!source) return
    const document = structuredClone(source.pageDocument)
    document.pageId = 'unsafe-page'
    Object.assign(document.components[0]?.props ?? {}, {
      rawHtml: '<script>alert(1)</script>',
      onClick: 'stealCookie()',
    })

    const result = validateMarketingPageDocument(document)
    expect(result.valid).toBe(false)
    expect(result.issues.filter(issue => issue.code === 'EXECUTABLE_CONTENT_FORBIDDEN')).toHaveLength(2)
  })

  it('页面文档拒绝外部媒体、CSS token 注入和超深嵌套', () => {
    const source = MARKETING_TEMPLATE_CATALOG[0]
    expect(source).toBeDefined()
    if (!source) return
    const document = structuredClone(source.pageDocument)
    document.settings.theme.surface = 'url(https://tracker.example/pixel)'
    const media = document.components.find(component => component.type === 'media.image')
    if (media) media.props.src = 'https://tracker.example/pixel.png'
    let nested: Record<string, unknown> = document.components[0]?.props ?? {}
    for (let index = 0; index < 24; index += 1) {
      const child: Record<string, unknown> = {}
      nested.child = child
      nested = child
    }

    const result = validateMarketingPageDocument(document)
    expect(result.valid).toBe(false)
    expect(result.issues.some(issue => issue.code === 'THEME_COLOR_INVALID')).toBe(true)
    expect(result.issues.some(issue => issue.code === 'MEDIA_SOURCE_UNSAFE')).toBe(true)
    expect(result.issues.some(issue => issue.code === 'DOCUMENT_DEPTH_EXCEEDED')).toBe(true)
  })
})

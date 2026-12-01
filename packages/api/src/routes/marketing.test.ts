import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import type { Bindings, Variables } from '../index'
import { adminMarketingRoutes, publicMarketingRoutes } from './marketing'

function createAdminApp() {
  const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()
  app.use('*', async (c, next) => {
    c.set('userId', 1)
    c.set('userRole', 'owner')
    await next()
  })
  app.route('/api/v1/admin/marketing', adminMarketingRoutes)
  return app
}

describe('营销落地页 API', () => {
  it('模板目录通过正式 API 返回全部 63 个 clean-room 条目', async () => {
    const app = createAdminApp()
    const response = await app.request(
      '/api/v1/admin/marketing/templates?pageSize=100',
      {},
      { APP_ENV: 'dev', MARKETING_ADMIN_ENABLED: 'true' } as Bindings,
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.data).toHaveLength(63)
    expect(body.meta.total).toBe(63)
    expect(new Set(body.data.map((item: { catalogId: string }) => item.catalogId)).size).toBe(63)
    expect(body.data.every((item: { status: string }) => item.status === 'draft')).toBe(true)
  })

  it('模板筛选覆盖蓝图、布局和风险等级', async () => {
    const app = createAdminApp()
    const response = await app.request(
      '/api/v1/admin/marketing/templates?blueprintId=BP-09&layoutProfile=mobile_column&riskLevel=high&pageSize=100',
      {},
      { APP_ENV: 'dev', MARKETING_ADMIN_ENABLED: 'true' } as Bindings,
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.data).toHaveLength(5)
    expect(body.data.every((item: { blueprintId: string; riskLevel: string }) => item.blueprintId === 'BP-09' && item.riskLevel === 'high')).toBe(true)
  })

  it('模板详情使用我方 catalogId，同时保留研究追踪编号', async () => {
    const app = createAdminApp()
    const response = await app.request(
      '/api/v1/admin/marketing/templates/mkt_tpl_01',
      {},
      { APP_ENV: 'dev', MARKETING_ADMIN_ENABLED: 'true' } as Bindings,
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.data.catalogId).toBe('mkt_tpl_01')
    expect(body.data.research.templateId).toBe(57)
    expect(body.data.pageDocument.components.length).toBeGreaterThanOrEqual(7)
    expect(JSON.stringify(body)).not.toContain('<script')
  })

  it('production 默认关闭营销管理和公开渲染', async () => {
    const adminApp = createAdminApp()
    const adminResponse = await adminApp.request(
      '/api/v1/admin/marketing/templates',
      {},
      { APP_ENV: 'production', MARKETING_ADMIN_ENABLED: 'false' } as Bindings,
    )
    expect(adminResponse.status).toBe(503)

    const publicApp = new Hono<{ Bindings: Bindings; Variables: Variables }>()
    publicApp.route('/api/v1/marketing/public', publicMarketingRoutes)
    const publicResponse = await publicApp.request(
      '/api/v1/marketing/public/pages/mktp_missing',
      {},
      { MARKETING_PUBLIC_RENDERING_ENABLED: 'false' } as Bindings,
    )
    const body = await publicResponse.json()
    expect(publicResponse.status).toBe(404)
    expect(body.code).toBe('MARKETING_PAGE_NOT_FOUND')
  })
})

import { expect, test } from '@playwright/test'
import { MARKETING_BLUEPRINTS, MARKETING_TEMPLATE_CATALOG, MARKETING_TEMPLATE_CATALOG_STATS } from '@meigallery/shared/constants'

test('模板复制失败后重试复用幂等键，修改表单后发起新操作', async ({ page, request }) => {
  const apiURL = process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:8788'
  await request.post(`${apiURL}/api/test/reset`)
  const template = MARKETING_TEMPLATE_CATALOG[0]!
  const keys: string[] = []
  page.on('dialog', dialog => dialog.accept())
  await page.route('**/api/v1/admin/marketing/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/copy')) {
      keys.push(route.request().headers()['idempotency-key'] ?? '')
      return route.fulfill({ status: 503, json: { message: '模拟复制响应中断' } })
    }
    if (path.endsWith('/catalog-meta')) return route.fulfill({ json: { data: { stats: MARKETING_TEMPLATE_CATALOG_STATS, blueprints: MARKETING_BLUEPRINTS } } })
    if (path.endsWith('/workspaces')) return route.fulfill({ json: { data: [{ id: 'workspace', name: '测试工作区', status: 'active', permissionSet: 'owner' }] } })
    if (path.endsWith('/templates')) return route.fulfill({ json: { data: [{ ...template, sourceSignals: [] }] } })
    return route.fulfill({ json: { data: template } })
  })

  await page.goto('/admin/marketing/templates')
  const copy = page.getByRole('button', { name: '复制为草稿' })
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt === 3) await page.getByLabel('页面标题').fill('修改后的标题')
    await copy.click()
    await expect.poll(() => keys.length).toBe(attempt)
    await expect(copy).toBeEnabled()
  }
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0])
  expect(keys[2]).not.toBe(keys[0])
})

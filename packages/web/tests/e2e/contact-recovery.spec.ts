import { expect, test, type Page } from '@playwright/test'

const api = process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:8788'

test.beforeEach(async ({ request }) => { await request.post(`${api}/api/test/reset`) })

async function openInteractiveLogin(page: Page) {
  await page.goto('/login')
  await page.waitForFunction(() => {
    const root = document.querySelector<HTMLElement & { __vue_app__?: { $nuxt?: { isHydrating: boolean } } }>('#__nuxt')
    return root?.__vue_app__?.$nuxt?.isHydrating === false
  })
}

test('服务端首次读取失败，接口恢复后站内导航可重新显示联系入口', async ({ page, request }) => {
  await request.post(`${api}/api/test/contact-methods?mode=offline`)
  await openInteractiveLogin(page)
  await expect(page.getByRole('button', { name: '重试加载联系方式' })).toBeVisible()
  const timeOrigin = await page.evaluate(() => performance.timeOrigin)
  await request.post(`${api}/api/test/contact-methods?mode=available`)
  await page.getByRole('link', { name: '发现', exact: true }).first().click()
  await expect(page.getByRole('button', { name: '打开联系方式' })).toBeVisible()
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin)
})

test('成功返回空联系方式时，导航和恢复联网沿用空结果', async ({ page, request }) => {
  await request.post(`${api}/api/test/contact-methods?mode=empty`)
  await openInteractiveLogin(page)
  const timeOrigin = await page.evaluate(() => performance.timeOrigin)
  await page.getByRole('link', { name: '发现', exact: true }).first().click()
  await expect(page).toHaveURL(/\/discover$/)
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin)
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.getByRole('button', { name: '打开联系方式' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '重试加载联系方式' })).toHaveCount(0)
  expect((await (await request.get(`${api}/api/test/contact-methods`)).json()).reads).toBe(1)
})

import { expect, test } from '@playwright/test'
import { MARKETING_BLUEPRINTS, MARKETING_TEMPLATE_CATALOG, MARKETING_TEMPLATE_CATALOG_STATS } from '@meigallery/shared/constants'

const template = MARKETING_TEMPLATE_CATALOG[0]!
const owner = { id: 'ws-owner', name: '可写工作区', status: 'active', permissionSet: 'owner' }
const analyst = { id: 'ws-analyst', name: '只读工作区', status: 'active', permissionSet: 'analyst' }
const operator = { id: 'ws-operator', name: '运营工作区', status: 'active', permissionSet: 'operator' }

test.beforeEach(async ({ request }) => {
  await request.post(`${process.env.PLAYWRIGHT_API_URL || 'http://127.0.0.1:8788'}/api/test/reset`)
})

test('读取失败时不建区，重试后复制到可写工作区', async ({ page }) => {
  let listAvailable = false
  let created = 0
  const targets: string[] = []
  await page.route('**/api/v1/admin/marketing/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/workspaces')) {
      if (request.method() === 'POST') created++
      if (!listAvailable) return route.fulfill({ status: 503, json: { message: '读取失败' } })
      return route.fulfill({ json: { data: [analyst, owner, operator] } })
    }
    if (path.endsWith('/copy')) {
      targets.push(request.postDataJSON().workspaceId)
      return route.fulfill({ status: 503, json: { message: '模拟中断' } })
    }
    if (path.endsWith('/catalog-meta')) return route.fulfill({ json: { data: { stats: MARKETING_TEMPLATE_CATALOG_STATS, blueprints: MARKETING_BLUEPRINTS } } })
    if (path.endsWith('/templates')) return route.fulfill({ json: { data: [{ ...template, sourceSignals: [] }] } })
    return route.fulfill({ json: { data: template } })
  })
  await page.goto('/admin/marketing/templates')
  const copy = page.getByRole('button', { name: '复制为草稿' })
  await copy.click()
  await expect(copy).toBeEnabled()
  expect(created).toBe(0)
  expect(targets).toEqual([])
  listAvailable = true
  await copy.click()
  await expect.poll(() => targets).toEqual([owner.id])
  await page.getByRole('combobox', { name: '目标工作区' }).selectOption(operator.id)
  await copy.click()
  await expect.poll(() => targets).toEqual([owner.id, operator.id])
  expect(created).toBe(0)
})

test('保存响应只确认已提交的标题，后续输入可用新版本再次保存', async ({ page }) => {
  const document = structuredClone(template.pageDocument)
  const submissions: Array<{ title: string; revision: number }> = []
  let releaseSave!: () => void
  const firstResponse = new Promise<void>(resolve => { releaseSave = resolve })
  await page.route('**/api/v1/admin/marketing/pages/**', async (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      const body = request.postDataJSON()
      submissions.push({ title: body.document.settings.title, revision: body.baseRevision })
      if (submissions.length === 1) await firstResponse
      return route.fulfill({ json: { data: {
        revision: body.baseRevision + 1, contentSha256: 'b'.repeat(64),
        validation: { valid: true, publishable: true, issues: [] },
      } } })
    }
    return route.fulfill({ json: { data: {
      id: 'page-test', publicId: document.pageId, slug: 'sample', title: document.settings.title,
      status: 'draft', revision: 1, versionNumber: 1, contentSha256: 'a'.repeat(64), document,
      validationStatus: 'valid', policyStatus: 'passed',
    } } })
  })
  await page.goto('/admin/marketing/pages/page-test')
  const title = page.getByLabel('页面标题', { exact: true })
  const save = page.getByRole('button', { name: '保存草稿' })
  await title.fill('首次提交')
  await save.click()
  try {
    await expect.poll(() => submissions.length).toBe(1)
    await title.fill('等待期间的新标题')
  } finally { releaseSave() }
  await expect(save).toBeEnabled()
  await expect(title).toHaveValue('等待期间的新标题')
  await save.click()
  await expect.poll(() => submissions).toEqual([
    { title: '首次提交', revision: 1 }, { title: '等待期间的新标题', revision: 2 },
  ])
  await expect(save).toBeDisabled()
})

test('回包丢失后接续输入，遇到其他编辑者的修改时保留双方版本供选择', async ({ page }) => {
  let stored = structuredClone(template.pageDocument)
  let revision = 1
  const attempts: Array<[number, string]> = []
  await page.route('**/api/v1/admin/marketing/pages/**', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: { data: {
      id: 'page-retry', publicId: stored.pageId, slug: 'sample', title: stored.settings.title,
      status: 'draft', revision, versionNumber: 1, contentSha256: 'a'.repeat(64), document: stored,
      validationStatus: 'valid', policyStatus: 'passed',
    } } })
    const body = request.postDataJSON()
    attempts.push([body.baseRevision, body.document.settings.title])
    if (body.baseRevision === revision) {
      revision++
      stored = body.document
      if (attempts.length === 1) return route.abort('connectionreset')
    } else if (attempts.length !== 2 || body.document.settings.title !== stored.settings.title) {
      return route.fulfill({ status: 409, json: { code: 'REVISION_CONFLICT', detail: { currentRevision: revision } } })
    }
    return route.fulfill({ json: { data: { revision, contentSha256: 'b'.repeat(64), validation: { valid: true, publishable: true, issues: [] } } } })
  })
  await page.goto('/admin/marketing/pages/page-retry')
  const title = page.getByLabel('页面标题', { exact: true })
  const save = page.getByRole('button', { name: '保存草稿' })
  await title.fill('已提交')
  const note = page.getByLabel('版本说明')
  await note.fill('  初次编辑  ')
  await save.click()
  await expect(save).toBeEnabled()
  await title.fill('断线后继续输入')
  await save.click()
  await expect(save).toBeDisabled()
  await expect.poll(() => attempts).toEqual([[1, '已提交'], [1, '已提交'], [2, '断线后继续输入']])
  await expect(note).toHaveValue('')
  stored = structuredClone(stored)
  stored.settings.title = '另一位编辑的标题'
  revision++
  await title.fill('我的后续修改')
  await save.click()
  await expect(page.getByText('服务器已有第 4 版。', { exact: false })).toBeVisible()
  await expect(title).toHaveValue('我的后续修改')
  await page.getByText('查看服务器版本', { exact: true }).click()
  await expect(page.getByRole('alert').locator('pre')).toContainText('另一位编辑的标题')
  await page.getByRole('button', { name: '保留本地草稿继续编辑' }).click()
  expect(revision).toBe(4)
  await save.click()
  await expect.poll(() => revision).toBe(5)
  expect(stored.settings.title).toBe('我的后续修改')
  stored.settings.title = '团队定稿'
  revision++
  await note.fill('仅修改版本说明')
  await save.click()
  await page.getByRole('button', { name: '采用服务器版本' }).click()
  await expect(title).toHaveValue('团队定稿')
  await expect(note).toHaveValue('')
  await expect(save).toBeDisabled()
  expect(revision).toBe(6)
})

test('忽略旧工作区的慢响应并加载当前筛选的下一页', async ({ page }) => {
  let releaseFirst!: () => void
  const firstResponse = new Promise<void>(resolve => { releaseFirst = resolve })
  const cursors: Array<string | null> = []
  await page.route('**/api/v1/admin/marketing/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/workspaces')) return route.fulfill({ json: { data: [owner, analyst] } })
    const workspace = url.searchParams.get('workspaceId')
    const cursor = url.searchParams.get('cursor')
    if (workspace === owner.id) await firstResponse
    else cursors.push(cursor)
    const title = workspace === owner.id ? '旧工作区草稿' : cursor ? '第二份草稿' : '第一份草稿'
    return route.fulfill({ json: { data: [{ id: title, title, slug: 'sample', status: 'draft', revision: 1 }],
      meta: { nextCursor: workspace === analyst.id && !cursor ? '第二页' : null } } })
  })
  const firstRequest = page.waitForRequest(req => req.url().includes('workspaceId=' + owner.id))
  await page.goto('/admin/marketing/pages')
  await firstRequest
  const oldResponse = page.waitForResponse(res => res.url().includes('workspaceId=' + owner.id))
  await page.getByRole('combobox', { name: '工作区' }).selectOption(analyst.id)
  try {
    await expect(page.getByText('第一份草稿', { exact: true })).toBeVisible()
  } finally { releaseFirst() }
  await (await oldResponse).finished()
  await page.getByRole('button', { name: '加载更多' }).click()
  await expect(page.getByText('第二份草稿', { exact: true })).toBeVisible()
  await expect(page.getByText('第一份草稿', { exact: true })).toBeVisible()
  await expect(page.getByText('旧工作区草稿', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '加载更多' })).toHaveCount(0)
  expect(cursors).toEqual([null, '第二页'])
})

test('等待其他模板时返回原模板保留表单，首次复制在重试后沿用同一工作区', async ({ page }) => {
  const other = MARKETING_TEMPLATE_CATALOG[1]!
  let created = 0
  const targets: string[] = []
  let releaseOther!: () => void
  const otherResponse = new Promise<void>(resolve => { releaseOther = resolve })
  await page.route('**/api/v1/admin/marketing/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/workspaces')) {
      if (request.method() === 'GET') return route.fulfill({ json: { data: created ? [owner] : [] } })
      created++
      return route.fulfill({ json: { data: owner } })
    }
    if (path.endsWith('/copy')) {
      targets.push(request.postDataJSON().workspaceId)
      return route.fulfill({ status: 503, json: { message: '复制响应中断' } })
    }
    if (path.endsWith('/catalog-meta')) return route.fulfill({ json: { data: { stats: MARKETING_TEMPLATE_CATALOG_STATS, blueprints: MARKETING_BLUEPRINTS } } })
    if (path.endsWith('/templates')) return route.fulfill({ json: { data: [template, other].map(item => ({ ...item, sourceSignals: [] })) } })
    if (path.endsWith(other.catalogId)) {
      await otherResponse
      return route.fulfill({ json: { data: other } })
    }
    return route.fulfill({ json: { data: template } })
  })
  await page.goto('/admin/marketing/templates')
  const title = page.getByLabel('页面标题')
  await title.fill('保留原有编辑')
  const otherRequest = page.waitForRequest(req => new URL(req.url()).pathname.endsWith(other.catalogId))
  await page.getByRole('button').filter({ has: page.getByRole('heading', { name: other.name, exact: true }) }).click()
  await otherRequest
  const finished = page.waitForResponse(res => new URL(res.url()).pathname.endsWith(other.catalogId))
  try {
    await page.getByRole('button').filter({ has: page.getByRole('heading', { name: template.name, exact: true }) }).click()
    await expect(title).toHaveValue('保留原有编辑')
  } finally { releaseOther() }
  await (await finished).finished()
  await expect(title).toHaveValue('保留原有编辑')
  const copy = page.getByRole('button', { name: '复制为草稿' })
  await copy.click()
  await expect.poll(() => targets.length).toBe(1)
  await copy.click()
  await expect.poll(() => targets).toEqual([owner.id, owner.id])
  expect(created).toBe(1)
})

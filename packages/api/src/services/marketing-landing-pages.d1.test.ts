import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Miniflare } from 'miniflare'
import {
  MarketingServiceError,
  copyMarketingTemplateToDraft,
  createMarketingWorkspace,
  getMarketingPage,
  getPublishedMarketingPage,
  listMarketingPages,
  listMarketingWorkspaces,
  saveMarketingPageDraft,
} from './marketing-landing-pages'

const MARKETING_MIGRATION = readFileSync(
  new URL('../../migrations/0120_marketing_landing_page_stage_a.sql', import.meta.url),
  'utf8',
)

let miniflare: Miniflare
let db: D1Database

beforeAll(async () => {
  miniflare = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok") } }',
    compatibilityDate: '2026-07-12',
    d1Databases: { DB: 'marketing-landing-pages' },
  })
  db = (await miniflare.getBindings<{ DB: D1Database }>()).DB
  await db.exec(executableSql(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE
    );
    CREATE TABLE admin_audit_logs (
      id TEXT PRIMARY KEY,
      admin_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      before_value TEXT,
      after_value TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `))
  await db.exec(executableSql(MARKETING_MIGRATION))
  await db.prepare("INSERT INTO users (id, email) VALUES (1, 'owner@example.com'), (2, 'other@example.com')").run()
})

beforeEach(async () => {
  await db.exec(executableSql(`
    DELETE FROM marketing_write_requests;
    DELETE FROM marketing_publish_jobs;
    DELETE FROM marketing_landing_page_versions;
    DELETE FROM marketing_landing_pages;
    DELETE FROM marketing_template_versions;
    DELETE FROM marketing_templates;
    DELETE FROM marketing_template_categories;
    DELETE FROM marketing_workspace_members;
    DELETE FROM marketing_workspaces;
    DELETE FROM admin_audit_logs;
  `))
})

afterAll(async () => {
  await miniflare.dispose()
})

describe('营销落地页 D1 控制面', () => {
  it('创建工作区、复制模板和重放幂等请求保持同一草稿', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '品牌出海工作区' })
    const first = await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id,
      catalogId: 'mkt_tpl_01',
      title: '原创商品咨询页',
      slug: 'original-commerce-page',
      idempotencyKey: 'copy-template-request-0001',
    })
    const replay = await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id,
      catalogId: 'mkt_tpl_01',
      title: '原创商品咨询页',
      slug: 'original-commerce-page',
      idempotencyKey: 'copy-template-request-0001',
    })

    expect(first.replayed).toBe(false)
    expect(replay.replayed).toBe(true)
    expect(replay.page.id).toBe(first.page.id)
    expect(first.page.document.source).toEqual({ kind: 'template', catalogId: 'mkt_tpl_01', version: 1 })
    await expect(listMarketingWorkspaces(db, 1)).resolves.toEqual([expect.objectContaining({ id: workspace.id, permissionSet: 'owner' })])
    await expect(getMarketingPage(db, 2, first.page.id)).rejects.toMatchObject<MarketingServiceError>({
      status: 404,
      code: 'MARKETING_PAGE_NOT_FOUND',
    })
    const audit = await db.prepare('SELECT action FROM admin_audit_logs ORDER BY created_at, id').all<{ action: string }>()
    expect(audit.results.map(row => row.action).sort()).toEqual([
      'marketing.page.create_from_template',
      'marketing.workspace.create',
    ])
  })

  it('相同幂等键不能复制不同 payload', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '幂等冲突工作区' })
    await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id,
      catalogId: 'mkt_tpl_02',
      title: '第一个标题',
      slug: 'first-title',
      idempotencyKey: 'copy-template-request-0002',
    })

    await expect(copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id,
      catalogId: 'mkt_tpl_02',
      title: '不同标题',
      slug: 'first-title',
      idempotencyKey: 'copy-template-request-0002',
    })).rejects.toMatchObject<MarketingServiceError>({ status: 409, code: 'IDEMPOTENCY_CONFLICT' })
  })

  it('草稿保存使用 revision 乐观锁并写入审计', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '版本工作区' })
    const created = await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id,
      catalogId: 'mkt_tpl_10',
      title: '合作申请页',
      slug: 'collaboration-request',
      idempotencyKey: 'copy-template-request-0003',
    })
    const document = structuredClone(created.page.document)
    document.settings.title = '合作申请页第二版'
    document.settings.seo.title = '合作申请页第二版'

    const saved = await saveMarketingPageDraft(db, 1, created.page.id, {
      baseRevision: 1,
      document,
      versionNote: '调整标题与 SEO',
    })

    expect(saved.revision).toBe(2)
    const detail = await getMarketingPage(db, 1, created.page.id)
    expect(detail.revision).toBe(2)
    expect(detail.title).toBe('合作申请页第二版')
    expect(detail.document.settings.title).toBe('合作申请页第二版')
    await expect(listMarketingPages(db, 1, { workspaceId: workspace.id, query: '第二版' }))
      .resolves.toEqual([expect.objectContaining({ id: created.page.id, revision: 2 })])
    await expect(saveMarketingPageDraft(db, 1, created.page.id, {
      baseRevision: 1,
      document,
    })).rejects.toMatchObject<MarketingServiceError>({ status: 409, code: 'REVISION_CONFLICT' })
    await expect(getPublishedMarketingPage(db, created.page.publicId))
      .rejects.toMatchObject<MarketingServiceError>({ status: 404, code: 'MARKETING_PAGE_NOT_FOUND' })
    const saveAudits = await db.prepare(`
      SELECT COUNT(*) AS count FROM admin_audit_logs
      WHERE action = 'marketing.page.draft.save' AND target_id = ?
    `).bind(created.page.id).first<{ count: number }>()
    expect(saveAudits?.count).toBe(1)
  })
})

function executableSql(sql: string): string {
  return sql
    .split(/\r?\n/u)
    .filter(line => !line.trimStart().startsWith('--'))
    .join(' ')
}

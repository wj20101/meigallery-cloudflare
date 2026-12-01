import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Miniflare } from 'miniflare'
import { publicMarketingRoutes } from '../routes/marketing'
import type { Bindings } from '../index'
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
const PAGINATION_INDEX = readFileSync(new URL('../../migrations/0122_marketing_page_pagination_index.sql', import.meta.url), 'utf8')

let miniflare: Miniflare
let db: D1Database

beforeEach(async () => {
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
  await db.prepare(PAGINATION_INDEX).run()
  await db.prepare("INSERT INTO users (id, email) VALUES (1, 'owner@example.com'), (2, 'other@example.com')").run()
})

afterEach(async () => { await miniflare?.dispose() })

describe('营销落地页 D1 控制面', () => {
  it('已执行旧 0120 的库补上分页索引，已有索引的库可重复应用', async () => {
    const plan = async () => (await db.prepare(`
      EXPLAIN QUERY PLAN SELECT page.id, version.revision
      FROM marketing_landing_pages page JOIN marketing_landing_page_versions version ON version.id = page.draft_version_id
      WHERE page.workspace_id = ? ORDER BY page.updated_at DESC, page.id LIMIT ?
    `).bind('workspace', 26).all<{ detail: string }>()).results.map(row => row.detail).join('\n')
    await db.exec('DROP INDEX idx_marketing_landing_pages_workspace_updated')
    expect(await plan()).toContain('TEMP B-TREE')
    await db.prepare(PAGINATION_INDEX).run()
    await db.prepare(PAGINATION_INDEX).run()
    const indexed = await plan()
    expect(indexed).toContain('idx_marketing_landing_pages_workspace_updated')
    expect(indexed).not.toContain('TEMP B-TREE')
  })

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

  it('并发保存与丢失回执的重试共用一次写入，后续版本可独立提交', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '草稿重试' })
    const { page } = await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id, catalogId: 'mkt_tpl_10', title: '初稿', slug: 'save-retry', idempotencyKey: 'retry-copy-0001',
    })
    const first = { baseRevision: 1, document: page.document, versionNote: '初次确认' }
    const saves = await Promise.all([saveMarketingPageDraft(db, 1, page.id, first), saveMarketingPageDraft(db, 1, page.id, first)])
    expect(saves[0]).toEqual(saves[1])
    expect(saves[0].revision).toBe(2)
    const document = structuredClone(page.document)
    document.settings.title = '后续修改'
    expect((await saveMarketingPageDraft(db, 1, page.id, { baseRevision: 2, document })).revision).toBe(3)
    await expect(saveMarketingPageDraft(db, 1, page.id, first)).resolves.toEqual(saves[0])
    await expect(saveMarketingPageDraft(db, 1, page.id, { ...first, versionNote: '另一笔提交' }))
      .rejects.toMatchObject({ status: 409, code: 'REVISION_CONFLICT' })
    await db.prepare(`INSERT INTO marketing_workspace_members (workspace_id, user_id, permission_set, added_by)
      VALUES (?, 2, 'operator', 1)`).bind(workspace.id).run()
    await expect(saveMarketingPageDraft(db, 2, page.id, first))
      .rejects.toMatchObject({ status: 409, code: 'REVISION_CONFLICT' })
    await db.prepare("UPDATE marketing_write_requests SET expires_at=datetime('now','-1 day') WHERE operation='draft.save'").run()
    await expect(saveMarketingPageDraft(db, 1, page.id, first))
      .rejects.toMatchObject({ status: 409, code: 'REVISION_CONFLICT' })
    expect((await getMarketingPage(db, 1, page.id)).title).toBe('后续修改')
    expect(await db.prepare("SELECT COUNT(*) AS n FROM admin_audit_logs WHERE action = 'marketing.page.draft.save'").first('n')).toBe(2)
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
      .resolves.toEqual({ data: [expect.objectContaining({ id: created.page.id, revision: 2 })], meta: { nextCursor: null } })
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
  it('跨同一更新时间分页时保留顺序、筛选和最后一页', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '分页工作区' })
    const ids: string[] = []
    for (const slug of ['page-one', 'page-two', 'page-three', 'other']) {
      const { page } = await copyMarketingTemplateToDraft(db, 1, {
        workspaceId: workspace.id, catalogId: 'mkt_tpl_01', title: slug, slug, idempotencyKey: 'test-copy-' + slug,
      })
      if (slug !== 'other') ids.push(page.id)
    }
    await db.prepare("UPDATE marketing_landing_pages SET updated_at = '2026-12-01 12:00:00'").run()
    const filter = { workspaceId: workspace.id, query: 'page-', pageSize: '2' }
    const first = await listMarketingPages(db, 1, filter)
    expect(first.data).toHaveLength(2)
    expect(first.meta.nextCursor).toBeTruthy()
    const second = await listMarketingPages(db, 1, { ...filter, cursor: first.meta.nextCursor! })
    expect(second.meta.nextCursor).toBeNull()
    expect([...first.data, ...second.data].map(page => page.id)).toEqual(ids.sort())
    await expect(listMarketingPages(db, 1, { ...filter, cursor: '损坏' }))
      .rejects.toMatchObject({ status: 400, code: 'PAGE_CURSOR_INVALID' })
  })

  it('并发重试只创建一份草稿和审计，到期的键可用于新的短码', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '复制重试测试' })
    const input = { workspaceId: workspace.id, catalogId: 'mkt_tpl_01', title: '测试页', slug: 'sample', idempotencyKey: 'same-intent-key' }
    const copies = await Promise.all([copyMarketingTemplateToDraft(db, 1, input), copyMarketingTemplateToDraft(db, 1, input)])
    expect(copies.map(copy => copy.replayed).sort()).toEqual([false, true])
    expect(new Set(copies.map(copy => copy.page.id)).size).toBe(1)
    await expect(copyMarketingTemplateToDraft(db, 1, { ...input, idempotencyKey: 'different-intent-key' }))
      .rejects.toMatchObject({ status: 409, code: 'MARKETING_PAGE_SLUG_CONFLICT' })
    expect(await db.prepare("SELECT COUNT(*) AS n FROM admin_audit_logs WHERE action='marketing.page.create_from_template'").first('n')).toBe(1)
    await db.prepare("UPDATE marketing_write_requests SET expires_at=datetime('now','-1 day')").run()
    const next = await copyMarketingTemplateToDraft(db, 1, { ...input, slug: 'second' })
    expect(next.replayed).toBe(false)
    expect(next.page.id).not.toBe(copies[0]?.page.id)
    expect(await db.prepare('SELECT COUNT(*) AS n FROM marketing_write_requests').first('n')).toBe(1)
  })

  it('保存新草稿不会变更已发布响应，条件请求返回同一组验证头', async () => {
    const workspace = await createMarketingWorkspace(db, 1, { name: '版本隔离测试' })
    const { page } = await copyMarketingTemplateToDraft(db, 1, {
      workspaceId: workspace.id, catalogId: 'mkt_tpl_01', title: '已发布标题', slug: 'stable', idempotencyKey: 'frozen-version-key',
    })
    await db.prepare(`
      INSERT INTO marketing_landing_page_versions (id, page_id, version_number, schema_version, lifecycle,
        content_json, settings_json, seo_json, content_sha256, created_by, updated_by, last_mutation_id, immutable_at)
      SELECT 'frozen', page_id, 2, schema_version, 'frozen', content_json, settings_json, seo_json, content_sha256,
        created_by, updated_by, last_mutation_id, '2026-07-01 14:00:00' FROM marketing_landing_page_versions WHERE id = ?
    `).bind(page.draftVersionId).run()
    await db.prepare("UPDATE marketing_landing_pages SET active_version_id='frozen', status='published' WHERE id=?").bind(page.id).run()
    const read = (headers?: Record<string, string>) => publicMarketingRoutes.request(
      '/pages/' + page.publicId, { headers }, { DB: db, MARKETING_PUBLIC_RENDERING_ENABLED: 'true' } as Bindings,
    )
    const first = await read()
    const publicBody = await first.text()
    expect(JSON.parse(publicBody).data).toMatchObject({ title: '已发布标题', updatedAt: '2026-07-01 14:00:00' })
    const document = structuredClone(page.document)
    document.settings.title = '尚未发布的草稿'
    await saveMarketingPageDraft(db, 1, page.id, { baseRevision: page.revision, document })
    expect((await getMarketingPage(db, 1, page.id)).title).toBe(document.settings.title)
    expect(await (await read()).text()).toBe(publicBody)
    const etag = first.headers.get('etag')!
    for (const validator of [etag, `"other", W/${etag}`, '*']) {
      const cached = await read({ 'If-None-Match': validator })
      expect(cached.status).toBe(304)
      expect(await cached.text()).toBe('')
      for (const name of ['etag', 'cache-control', 'x-marketing-version']) {
        expect(cached.headers.get(name)).toBe(first.headers.get(name))
      }
    }
    expect((await read({ 'If-None-Match': '"older"' })).status).toBe(200)
  })
})

function executableSql(sql: string): string {
  return sql
    .split(/\r?\n/u)
    .filter(line => !line.trimStart().startsWith('--'))
    .join(' ')
}

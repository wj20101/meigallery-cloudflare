import { readdirSync, readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, it } from 'vitest'
import type { Miniflare } from 'miniflare'
import { createStorageRuntime } from '../../test/storage-runtime'
import { unstable_splitSqlQuery } from 'wrangler'
import { anonymizeAccountAnalytics } from './app-data-rights-deletions'
import { REGISTRATION_RECOVERY_WINDOW_SQL, recoverRegistrationConversionFacts } from './registration-conversion-recovery'

const migrations = new URL('../../migrations/', import.meta.url)
let emulator: Miniflare
let db: D1Database

beforeAll(async () => {
  emulator = createStorageRuntime('DB')
  db = (await emulator.getBindings<{ DB: D1Database }>()).DB
  for (const file of readdirSync(migrations).filter(file => /^\d{4}_.*\.sql$/.test(file)).sort()) {
    const statements = unstable_splitSqlQuery(readFileSync(new URL(file, migrations), 'utf8'))
      .filter(sql => sql.replace(/--[^\n]*/g, '').replace(/[;\s]/g, '').length > 0)
    try {
      if (statements.length) await db.batch(statements.map(sql => db.prepare(sql)))
    } catch (cause) {
      throw new Error(`迁移 ${file} 失败`, { cause })
    }
  }
}, 60_000)

afterAll(async () => { await emulator?.dispose() })

it('注销保留汇总事实，解除账号关联，并阻止延迟写入及补偿重新绑定账号', async () => {
  const account = 9701
  await db.prepare("INSERT INTO users (id, email, password_hash) VALUES (?, 'privacy-test@example.invalid', 'x')").bind(account).run()
  const insert = db.prepare(`
    INSERT INTO attribution_conversion_facts
      (id, canonical_event, fact_origin, attribution_source, occurred_at, dedupe_key, analytics_dimensions_json)
    VALUES (?, ?, 'historical_backfill', 'none', '2026-01-01', ?, ?)
  `)
  const regKey = 'complete_registration:user:' + account
  const named = JSON.stringify({ userId: String(account), visitorId: 'v', sessionId: 's', actionTarget: 'contact-id', sourceChannel: 'ad' })
  await db.batch([
    insert.bind('test-old', 'CompleteRegistration', regKey, JSON.stringify({ actionTarget: 'user_' + account })),
    insert.bind('test-contact', 'Contact', 'contact:s:link', named),
    insert.bind('test-other', 'Contact', 'other', '{"userId":9702}'),
    insert.bind('test-suffix', 'CompleteRegistration', regKey + '-import', '{}'),
    db.prepare("INSERT INTO app_account_security (account_id, account_public_id, status) VALUES (?, 'acc_privacy', 'deletion_pending')").bind(account),
  ])
  await anonymizeAccountAnalytics(db, account)
  await anonymizeAccountAnalytics(db, account)
  const rows = await db.prepare("SELECT id, dedupe_key, analytics_dimensions_json FROM attribution_conversion_facts WHERE id LIKE 'test-%' ORDER BY id").all<{
    id: string; dedupe_key: string; analytics_dimensions_json: string
  }>()
  expect(rows.results.map(row => [row.id, row.dedupe_key, JSON.parse(row.analytics_dimensions_json)])).toEqual([
    ['test-contact', 'anonymized:test-contact', { actionTarget: 'contact-id', sourceChannel: 'ad' }],
    ['test-old', 'anonymized:test-old', {}],
    ['test-other', 'other', { userId: 9702 }],
    ['test-suffix', regKey + '-import', {}],
  ])
  await expect(insert.bind('late', 'Contact', 'late', named).run()).rejects.toThrow(/ATTRIBUTION_ACCOUNT_DELETION_PENDING/)
  await expect(insert.bind('late-key', 'CompleteRegistration', regKey, '{}').run()).rejects.toThrow(/ATTRIBUTION_ACCOUNT_DELETION_PENDING/)
  const rebound = await db.prepare("UPDATE attribution_conversion_facts SET analytics_dimensions_json = ? WHERE id = 'test-contact'").bind(named).run()
  expect(rebound.meta.changes).toBe(0)
  await recoverRegistrationConversionFacts(db, new Date('2100-01-01'))
  expect(await db.prepare('SELECT id FROM attribution_conversion_facts WHERE dedupe_key = ?').bind(regKey).first()).toBeNull()
  expect((await db.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
})

it('注册补偿使用索引，并兼容旧去重键、旧维度和缺失事实', async () => {
  for (const id of [9811, 9812, 9813]) {
    await db.prepare("INSERT INTO users (id, email, password_hash) VALUES (?, ?, 'x')")
      .bind(id, `recovery-${id}@example.invalid`).run()
  }
  const fact = db.prepare(`
    INSERT INTO attribution_conversion_facts
      (id, canonical_event, fact_origin, attribution_source, occurred_at, dedupe_key, analytics_dimensions_json)
    VALUES (?, 'CompleteRegistration', 'historical_backfill', 'none', '2026-01-01', ?, ?)
  `)
  await db.batch([
    fact.bind('legacy-dim', 'imported/registration-9811', '{"userId":"9811"}'),
    fact.bind('legacy-key', 'complete_registration:user:9812', 'legacy'),
  ])
  const args = [9810, '2100-01-01', '2100-01-01']
  const missing = await db.prepare(REGISTRATION_RECOVERY_WINDOW_SQL).bind(...args).all<{ id: number; missing: number }>()
  expect(missing.results.filter(row => row.missing).map(row => row.id)).toEqual([9813])
  const plan = await db.prepare(`EXPLAIN QUERY PLAN ${REGISTRATION_RECOVERY_WINDOW_SQL}`).bind(...args).all<{ detail: string }>()
  expect(plan.results.some(row => row.detail.includes('SEARCH fact USING INDEX idx_attribution_registration_user'))).toBe(true)
  expect(plan.results.some(row => /SCAN (?:fact|attribution_conversion_facts)\b/.test(row.detail))).toBe(false)
})

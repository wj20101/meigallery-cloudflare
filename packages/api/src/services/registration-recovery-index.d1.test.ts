import { readFileSync } from 'node:fs'
import { Miniflare } from 'miniflare'
import { expect, it } from 'vitest'
import { REGISTRATION_RECOVERY_WINDOW_SQL } from './registration-conversion-recovery'

it('历史索引只检查当前账号窗口，且可在已有索引的数据库重放', async () => {
  const runtime = new Miniflare({ modules: true, script: 'export default {}', d1Databases: ['DB'] })
  try {
    const db = await runtime.getD1Database('DB')
    await db.exec([
      'CREATE TABLE users (id INTEGER PRIMARY KEY, created_at TEXT, status TEXT)',
      'CREATE TABLE attribution_conversion_facts (dedupe_key TEXT UNIQUE, canonical_event TEXT, analytics_dimensions_json TEXT)',
      'CREATE TABLE app_account_security (account_id INTEGER PRIMARY KEY, status TEXT)',
    ].join('; '))
    await db.prepare(`
      WITH RECURSIVE ids(id) AS (VALUES(1) UNION ALL SELECT id+1 FROM ids WHERE id < 100)
      INSERT INTO users SELECT id, '2026-01-01', 'active' FROM ids
    `).run()
    const addFacts = (start: number, end: number) => db.prepare(`
      WITH RECURSIVE ids(id) AS (SELECT ? UNION ALL SELECT id+1 FROM ids WHERE id < ?)
      INSERT INTO attribution_conversion_facts
      SELECT 'legacy-'||id, 'CompleteRegistration', json_object('userId', id) FROM ids
    `).bind(start, end).run()
    const window = () => db.prepare(REGISTRATION_RECOVERY_WINDOW_SQL).bind(0, '2026-12-01', '2026-12-01').all<{ id: number; missing: number }>()
    await addFacts(1, 99)
    const before = await window()
    expect(before.results.filter(row => row.missing).map(row => row.id)).toEqual([100])

    const indexSql = readFileSync(new URL('../../migrations/0121_registration_recovery_user_index.sql', import.meta.url), 'utf8')
    await db.prepare(indexSql).run()
    await db.prepare(indexSql).run()
    const indexed = await window()
    await addFacts(101, 5100)
    const grown = await window()
    expect(grown.results).toEqual(before.results)
    expect(grown.meta.rows_read).toBeLessThanOrEqual(indexed.meta.rows_read + 5)
    const plan = await db.prepare('EXPLAIN QUERY PLAN ' + REGISTRATION_RECOVERY_WINDOW_SQL)
      .bind(0, '2026-12-01', '2026-12-01').all<{ detail: string }>()
    expect(plan.results.some(row => row.detail.includes('SEARCH') && row.detail.includes('idx_attribution_registration_user'))).toBe(true)
  } finally {
    await runtime.dispose()
  }
})

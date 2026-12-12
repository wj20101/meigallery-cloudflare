import type { Miniflare } from 'miniflare'
import { createStorageRuntime } from '../../test/storage-runtime'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { recordRegistrationFactOnly } from './conversions'
import { REGISTRATION_RECOVERY_WINDOW_SQL, recoverRegistrationConversionFacts } from './registration-conversion-recovery'

vi.mock('./conversions', () => ({ recordRegistrationFactOnly: vi.fn() }))
const record = vi.mocked(recordRegistrationFactOnly)
const clock = new Date('2026-07-10T09:00:00Z')
const tomorrow = new Date('2026-07-11T09:00:00Z')
const cursorKey = 'registration_conversion_recovery_cursor'
let runtime: Miniflare
let db: D1Database

beforeAll(async () => {
  runtime = createStorageRuntime('DB')
  db = (await runtime.getBindings<{ DB: D1Database }>()).DB
  await db.exec([
    'CREATE TABLE users (id INTEGER PRIMARY KEY, created_at TEXT, status TEXT DEFAULT \'active\')',
    'CREATE TABLE attribution_conversion_facts (dedupe_key TEXT UNIQUE, canonical_event TEXT, analytics_dimensions_json TEXT)',
    'CREATE TABLE app_account_security (account_id INTEGER PRIMARY KEY, status TEXT)',
    'CREATE TABLE site_settings (key TEXT PRIMARY KEY, value TEXT, updated_at TEXT)',
  ].join('; '))
})
afterAll(async () => { await runtime?.dispose() })
beforeEach(async () => {
  await db.exec('DELETE FROM users; DELETE FROM attribution_conversion_facts; DELETE FROM site_settings; DELETE FROM app_account_security')
  record.mockReset()
  record.mockImplementation(async (_db, { userId }) => {
    await db.prepare("INSERT INTO attribution_conversion_facts VALUES (?, 'CompleteRegistration', '{}')")
      .bind('complete_registration:user:' + userId).run()
    return { id: 'fact_' + userId, actionType: 'complete_registration', created: true, duplicateOf: '', trackingInstructions: [] }
  })
})

function seed(count: number) {
  return db.prepare(`
    WITH RECURSIVE ids(id) AS (VALUES(1) UNION ALL SELECT id+1 FROM ids WHERE id < ?)
    INSERT INTO users(id, created_at) SELECT id, '2020-01-01' FROM ids
  `).bind(count).run()
}

function cursor() {
  return db.prepare('SELECT value FROM site_settings WHERE key = ?').bind(cursorKey).first<string>('value')
}

it('按已检查的账号翻页，全部已有事实时同日到尾后不再扫描旧账号', async () => {
  await seed(205)
  await db.prepare(`INSERT INTO attribution_conversion_facts
    SELECT CASE WHEN id % 2 = 0 THEN 'complete_registration:user:'||id ELSE 'legacy-'||id END,
      'CompleteRegistration', CASE WHEN id % 2 = 0 THEN '旧数据' ELSE json_object('userId',id) END FROM users`).run()
  for (const id of [100, 200, 205, 205]) {
    expect((await recoverRegistrationConversionFacts(db, clock)).scanned).toBe(0)
    expect(await cursor()).toBe(id + '/2026-07-10')
  }
  const idle = await db.prepare(REGISTRATION_RECOVERY_WINDOW_SQL).bind(205, clock.toISOString(), clock.toISOString()).all()
  expect(idle.results).toHaveLength(0)
  expect(idle.meta.rows_read).toBeLessThan(5)
  expect(record).not.toHaveBeenCalled()
})

it('连续失败不阻塞下一窗口，跨日回扫能修复遗留账号', async () => {
  await seed(105)
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    for (let i = 0; i < 100; i++) record.mockRejectedValueOnce(new Error('模拟内部故障'))
    expect(await recoverRegistrationConversionFacts(db, clock)).toMatchObject({ scanned: 100, failed: 100 })
    expect(await recoverRegistrationConversionFacts(db, clock)).toMatchObject({ scanned: 5, created: 5 })
    await recoverRegistrationConversionFacts(db, tomorrow)
    expect(await cursor()).toBe('0/2026-07-11')
    expect(await recoverRegistrationConversionFacts(db, tomorrow)).toMatchObject({ created: 100 })
    expect(JSON.stringify(error.mock.calls)).not.toContain('模拟内部故障')
  } finally { error.mockRestore() }
})

it('兼容纯数字游标，宽限期结束后准确补偿，稀疏编号和未来时间不产生虚假事实', async () => {
  await db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?)').bind(cursorKey, '40').run()
  await db.exec("INSERT INTO users(id,created_at) VALUES (41,'2026-07-10T08:58:00Z'),(5101,'2999-01-01')")
  expect((await recoverRegistrationConversionFacts(db, clock)).scanned).toBe(0)
  expect(await cursor()).toBe('40')
  expect((await recoverRegistrationConversionFacts(db, new Date('2026-07-10T10:00:00Z'))).created).toBe(1)
  expect(record).toHaveBeenCalledTimes(1)
  expect(record.mock.calls[0]?.[1]).toEqual({
    userId: 41, occurredAt: '2026-07-10T08:58:00Z', visitorId: 'registration_user_41', sessionId: 'registration_user_41',
    sourceChannel: 'unknown', metadata: { method: 'email', recovery: true },
  })
})

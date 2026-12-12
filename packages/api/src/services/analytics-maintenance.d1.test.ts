import { readFileSync } from 'node:fs'
import { createStorageRuntime } from '../../test/storage-runtime'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { cleanupAnalyticsRetention, rebuildAnalyticsDay } from './analytics-aggregate'

function migration(name: string) {
  return readFileSync(new URL('../../migrations/' + name + '.sql', import.meta.url), 'utf8')
}

let runtime: ReturnType<typeof createStorageRuntime>
let db: D1Database

beforeEach(async () => {
  runtime = createStorageRuntime('DB')
  db = await runtime.getD1Database('DB')
  // 使用正式迁移中的表与索引定义，跳过历史数据复制。
  const slim = migration('0064_attribution_runtime_slimdown')
  const schema = [
    'CREATE TABLE users (id INTEGER PRIMARY KEY)',
    'CREATE TABLE invite_codes (id TEXT PRIMARY KEY, channel TEXT)',
    'CREATE TABLE attribution_conversion_facts (analytics_dimensions_json TEXT, occurred_at TEXT, canonical_event TEXT)',
    ...slim.match(/CREATE TABLE \w+_next \([^;]+;/g)!.map(sql => sql.replaceAll('_next', '')),
    ...slim.match(/CREATE (?:UNIQUE )?INDEX [^;]+;/g)!,
    migration('0023_analytics_core').match(/CREATE TABLE IF NOT EXISTS analytics_ingest_health_daily [^;]+;/)![0],
    ...['0025_analytics_aggregates', '0026_analytics_exports', '0028_analytics_source_dimensions']
      .flatMap(name => migration(name).match(/CREATE (?:UNIQUE )?(?:TABLE|INDEX) [^;]+;/g)!),
  ]
  await db.batch(schema.map(sql => db.prepare(sql)))
  await db.exec(`
    INSERT INTO users VALUES (1);
    INSERT INTO analytics_visitors (id,first_seen_at,last_seen_at,user_id) VALUES ('member','2025-01-01','2025-01-01',1),('recent','2026-12-01','2026-12-01',NULL);
    WITH RECURSIVE ids(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM ids WHERE n<200) INSERT INTO analytics_visitors(id,first_seen_at,last_seen_at) SELECT n,'2025-01-01','2025-01-01' FROM ids;
    INSERT INTO analytics_sessions(id, visitor_id, started_at) SELECT id,id,CASE WHEN id='1' THEN '2025-01-01' ELSE '2026-12-11' END FROM analytics_visitors WHERE user_id IS NULL AND id!='recent';
    INSERT INTO analytics_page_summaries(id,date,visitor_id,session_id,route_name,path,first_viewed_at) SELECT id,'2026-12-11',visitor_id,id,'home','/','2026-12-11' FROM analytics_sessions;
    INSERT INTO analytics_session_summaries(session_id,date,visitor_id,started_at) SELECT id,'2026-12-11',visitor_id,'2026-12-11' FROM analytics_sessions;
    INSERT INTO analytics_events(id,event_name,occurred_at,visitor_id,session_id,route_name,path) SELECT id,'page','2026-12-11',visitor_id,id,'home','/' FROM analytics_sessions;
  `.trim())
})

afterEach(async () => {
  await runtime.dispose()
})

it('日报重建遇到中途错误时整日回滚，重试后恢复新报表', async () => {
  const day = '2026-12-11'
  const readTotal = () => db.prepare('SELECT SUM(visitor_count) AS total FROM analytics_daily_sources').first('total')
  await rebuildAnalyticsDay(db, day)
  expect(await readTotal()).toBe(200)
  await db.exec("UPDATE analytics_daily_sources SET visitor_count=123; DROP TABLE analytics_path_edges;")
  await expect(rebuildAnalyticsDay(db, day)).rejects.toThrow()
  expect(await readTotal()).toBe(123)
  await db.prepare(migration('0025_analytics_aggregates').match(/CREATE TABLE IF NOT EXISTS analytics_path_edges [^;]+;/)![0]).run()
  await rebuildAnalyticsDay(db, day)
  expect(await readTotal()).toBe(200)
})

it('访客清理按索引查找关联，保留会员、有效会话与事件，并核对索引写入代价', async () => {
  async function measure() {
    await db.prepare(`
      WITH RECURSIVE ids(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM ids WHERE n<30)
      INSERT INTO analytics_visitors(id,first_seen_at,last_seen_at) SELECT 'expired-' || n,'2025-01-01','2025-01-01' FROM ids
    `).run()
    let reads = 0
    const result = await cleanupAnalyticsRetention({
      prepare: sql => db.prepare(sql),
      async batch(statements) {
        const results = await db.batch(statements)
        reads = results.reduce((sum, r) => sum + r.meta.rows_read, 0)
        return results
      },
    }, new Date('2026-12-12T00:00:00Z'))
    expect(result.changes.visitors).toBe(30)
    expect(result.changes.sessions).toBe(0)
    expect(await db.prepare('SELECT COUNT(*) AS total FROM analytics_visitors').first('total')).toBe(202)
    expect((await db.prepare('PRAGMA foreign_key_check').all()).results).toEqual([])
    return reads
  }
  // 同一会话下给四张子表各写一行，记录维护索引的额外写量。级联删除样本后再测清理读量。
  await db.prepare("INSERT INTO invite_codes VALUES ('sample', 'invite')").run()
  async function measureWrites() {
    const results = await db.batch([
      "INSERT INTO analytics_sessions(id, visitor_id, started_at) VALUES ('sample','recent','2026-12-11')",
      "INSERT INTO analytics_page_summaries(id,date,visitor_id,session_id,route_name,path,first_viewed_at) VALUES ('sample','2026-12-11','recent','sample','home','/','2026-12-11')",
      "INSERT INTO analytics_session_summaries(session_id,date,visitor_id,started_at) VALUES ('sample','2026-12-11','recent','2026-12-11')",
      "INSERT INTO analytics_events(id,event_name,occurred_at,visitor_id,session_id,route_name,path) VALUES ('sample','page','2026-12-11','recent','sample','home','/')",
      "INSERT INTO invite_registrations(id,invite_code_id,visitor_id,session_id,invited_user_id,registered_at) VALUES ('sample','sample','recent','sample',1,'2026-12-11')",
      "DELETE FROM analytics_sessions WHERE id = 'sample'",
    ].map(sql => db.prepare(sql)))
    return results.slice(1, 5).map(result => result.meta.rows_written)
  }
  const writesBefore = await measureWrites()
  const before = await measure()
  const indexes = [
    '0124_analytics_page_visitor_index', '0125_analytics_session_visitor_index',
    '0126_analytics_events_visitor_index', '0127_invite_registrations_visitor_index',
  ].map(name => db.prepare(migration(name)))
  const sizeBefore = (await db.prepare('SELECT 1').run()).meta.size_after
  await db.batch(indexes)
  await db.batch(indexes)
  const sizeAfter = (await db.prepare('SELECT 1').run()).meta.size_after
  const after = await measure()
  const writesAfter = await measureWrites()
  console.log('访客清理的本地 D1 读行、子表写行和索引空间', {
    before, after, writesBefore, writesAfter, indexBytes: sizeAfter - sizeBefore,
  })
  expect(after).toBeLessThan(before / 3)
  expect(writesAfter).toEqual(writesBefore.map(rows => rows + 1))
})

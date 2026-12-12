import { DatabaseSync } from 'node:sqlite'
import { readFile } from 'node:fs/promises'
import { it } from 'node:test'
import assert from 'node:assert/strict'
import { verifyIndependentMigrations } from './d1-migration-history.mjs'

it('维护表和关联索引独立发布后必须逐项核对账本与真实定义', async () => {
  const db = new DatabaseSync(':memory:')
  try {
    db.exec('CREATE TABLE d1_migrations(name TEXT PRIMARY KEY)')
    const objects = ['analytics_page_summaries', 'analytics_session_summaries', 'analytics_events', 'invite_registrations']
    for (const name of objects) db.exec(`CREATE TABLE ${name}(visitor_id TEXT, other TEXT)`)
    const names = [
      '0123_daily_maintenance_steps.sql',
      '0124_analytics_page_visitor_index.sql',
      '0125_analytics_session_visitor_index.sql',
      '0126_analytics_events_visitor_index.sql',
      '0127_invite_registrations_visitor_index.sql',
    ]
    for (const name of names) {
      db.exec(await readFile(new URL('../packages/api/migrations/' + name, import.meta.url), 'utf8'))
      db.prepare('INSERT INTO d1_migrations VALUES (?)').run(name)
    }
    const verify = () => verifyIndependentMigrations(names, sql => db.prepare(sql).all())
    assert.equal(await verify(), true)
    db.exec('DROP INDEX idx_analytics_events_visitor; CREATE INDEX idx_analytics_events_visitor ON analytics_events(other)')
    assert.equal(await verify(), false)
    db.exec('DROP INDEX idx_analytics_events_visitor; CREATE INDEX idx_analytics_events_visitor ON analytics_events(visitor_id)')
    db.exec('DROP TABLE daily_maintenance_steps; CREATE TABLE daily_maintenance_steps (task TEXT)')
    assert.equal(await verify(), false)
  } finally {
    db.close()
  }
})

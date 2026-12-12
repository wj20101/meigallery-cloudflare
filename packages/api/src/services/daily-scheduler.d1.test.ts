import { readFileSync } from 'node:fs'
import type { Miniflare } from 'miniflare'
import { createStorageRuntime } from '../../test/storage-runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runDailySteps, type DailyStep } from './daily-scheduler'
import { sendDueReminders } from './membership-reminders'
import { sendMembershipExpiryReminder } from './email'

vi.mock('./email', () => ({ sendMembershipExpiryReminder: vi.fn() }))
const send = vi.mocked(sendMembershipExpiryReminder)
let runtime: Miniflare
let db: D1Database
const tick = (time: string, steps: DailyStep[]) => runDailySteps(db, new Date(time + ':00Z'), steps)

beforeEach(async () => {
  runtime = createStorageRuntime('DB')
  db = await runtime.getD1Database('DB')
  const schema = readFileSync(new URL('../../migrations/0123_daily_maintenance_steps.sql', import.meta.url), 'utf8')
  await db.prepare(schema).run()
  send.mockReset().mockResolvedValue(undefined)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await runtime.dispose()
})

describe('每日维护调度', () => {
  it('单步失败保留原日期，下一轮只补未完成任务，跨日逐天补齐', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const reports = vi.fn().mockRejectedValueOnce(new Error('D1_ERROR: 模拟')).mockResolvedValue(undefined)
    const cleanup = vi.fn().mockResolvedValue(undefined)
    const steps = [{ task: 'reports', run: reports }, { task: 'cleanup', run: cleanup }]
    await tick('2026-12-11T00:00', steps)
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ task: 'reports', errorCode: 'database_error' }))
    expect(cleanup).toHaveBeenCalledOnce()
    await tick('2026-12-11T00:00', steps)
    expect(reports).toHaveBeenCalledOnce()
    await tick('2026-12-11T00:15', steps)
    await tick('2026-12-11T16:00', steps)
    expect(cleanup).toHaveBeenCalledOnce()
    expect(reports.mock.calls).toEqual([['2026-12-11'], ['2026-12-11']])
    expect(await db.prepare("SELECT status, attempts, error_code FROM daily_maintenance_steps WHERE task='reports'").first())
      .toEqual({ status: 'done', attempts: 2, error_code: null })
    await tick('2026-12-13T00:00', steps)
    await tick('2026-12-13T00:15', steps)
    await tick('2026-12-12T10:00', steps)
    expect(cleanup.mock.calls).toEqual([['2026-12-11'], ['2026-12-12'], ['2026-12-13']])
  })

  it('同一时刻只能领取一次，未过期执行不被抢占，中断后可恢复', async () => {
    const run = vi.fn().mockResolvedValueOnce('pending').mockResolvedValue(undefined)
    const steps = [{ task: 'cleanup', run }]
    await Promise.all([tick('2026-12-11T00:00', steps), tick('2026-12-11T00:00', steps)])
    expect(run).toHaveBeenCalledOnce()
    await tick('2026-12-11T00:15', steps)
    expect(run).toHaveBeenCalledTimes(2)
    await db.prepare("UPDATE daily_maintenance_steps SET status = 'running'").run()
    await tick('2026-12-11T00:30', steps)
    expect(run).toHaveBeenCalledTimes(2)
    await db.prepare('UPDATE daily_maintenance_steps SET started_at = unixepoch() - 901').run()
    await tick('2026-12-12T00:00', steps)
    expect(run.mock.calls.at(-1)).toEqual(['2026-12-11'])
    await tick('2026-12-12T00:15', steps)
    expect(run.mock.calls.at(-1)).toEqual(['2026-12-12'])
    expect(run).toHaveBeenCalledTimes(4)
  })

  it('会员提醒领取后不重复，发送明确失败后允许补发，过期或取消订阅跳过', async () => {
    await db.exec(`
      CREATE TABLE users(id INTEGER PRIMARY KEY, email TEXT, email_verified INTEGER, notification_enabled INTEGER);
      CREATE TABLE membership_levels(id TEXT PRIMARY KEY, name TEXT, rank INTEGER);
      CREATE TABLE user_memberships(id TEXT PRIMARY KEY, user_id INTEGER, level_id TEXT, expires_at TEXT, expiry_notified INTEGER DEFAULT 0);
      INSERT INTO users VALUES (1, 'member@example.invalid', 1, 1), (2, 'disabled@example.invalid', 1, 0);
      INSERT INTO membership_levels VALUES ('paid', '会员', 10);
      INSERT INTO user_memberships(id, user_id, level_id, expires_at) VALUES ('one', 1, 'paid', datetime('now','+1 day')), ('two', 1, 'paid', datetime('now','+2 days')), ('old', 1, 'paid', datetime('now','-1 day')), ('off', 2, 'paid', datetime('now','+1 day'));
    `.trim())
    const env = { DB: db, EMAIL_FROM: 'local@example.invalid', EMAIL: {} as SendEmail }
    send.mockRejectedValueOnce(new Error('模拟失败'))
    await expect(sendDueReminders(env)).rejects.toThrow('会员提醒发送失败')
    expect(send).toHaveBeenCalledTimes(2)
    await Promise.all([sendDueReminders(env), sendDueReminders(env)])
    await sendDueReminders(env)
    expect(send).toHaveBeenCalledTimes(3)
    expect(await db.prepare('SELECT COUNT(*) AS sent FROM user_memberships WHERE expiry_notified = 1').first('sent')).toBe(2)
  })
})

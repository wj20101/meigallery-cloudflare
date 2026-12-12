import type { Bindings } from '../index'
import { offsetDay, runDailySteps } from './daily-scheduler'
import { sendDueReminders } from './membership-reminders'
import { cleanupAnalyticsRetention, rebuildAnalyticsDay } from './analytics-aggregate'

export async function runDailyMaintenance(env: Bindings, now: Date) {
  const db = env.DB
  await runDailySteps(db, now, [
    {
      task: 'verification_codes',
      async run() {
        await db.prepare("DELETE FROM email_verification_codes WHERE expires_at < datetime('now', '-1 hour')").run()
      },
    },
    { task: 'membership_reminders', run: () => sendDueReminders(env) },
    {
      task: 'analytics_reports',
      async run(day) {
        // 前一天的完整日报与当天快照分别原子重建，重试仍基于原维护日。
        await rebuildAnalyticsDay(db, offsetDay(day, -1))
        await rebuildAnalyticsDay(db, day)
      },
    },
    {
      task: 'analytics_retention',
      async run() { await cleanupAnalyticsRetention(db, now) },
    },
  ])
}

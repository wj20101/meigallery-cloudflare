import type { Bindings } from '../index'
import { offsetDay, runDailySteps } from './daily-scheduler'
import { sendDueReminders } from './membership-reminders'
import { cleanupAnalyticsRetention, rebuildAnalyticsDay } from './analytics-aggregate'
import { getAppPersonSearchRuntimeConfig } from './app-person-search-policy'
import { purgeExpiredAppSearchHistory } from './app-search-history'
import { getAppInteractionCollectionRuntimeConfig } from './app-interaction-collections'
import { purgeExpiredAppViewHistory } from './app-view-history'
import { getAppNotificationRuntimeConfig, purgeExpiredAppNotifications } from './app-notifications'
import { purgeExpiredAppDataRightsExports } from './app-data-rights-exports'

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
    // 继续由各自的保留策略决定是否执行物理清理。
    {
      task: 'search_history',
      async run() {
        const result = await purgeExpiredAppSearchHistory(db, getAppPersonSearchRuntimeConfig(env), now, 1000)
        if (result.deletedCount === 1000) return 'pending'
      },
    },
    {
      task: 'view_history',
      async run() {
        const result = await purgeExpiredAppViewHistory(db, getAppInteractionCollectionRuntimeConfig(env), now, 1000)
        if (result.hasMore) return 'pending'
      },
    },
    {
      task: 'notifications',
      async run() {
        const result = await purgeExpiredAppNotifications(db, getAppNotificationRuntimeConfig(env), now, 1000)
        if (result.hasMore) return 'pending'
      },
    },
    {
      task: 'data_exports',
      async run() {
        const result = await purgeExpiredAppDataRightsExports(env, now, 25)
        if (result.purged === 25) return 'pending'
      },
    },
  ])
}

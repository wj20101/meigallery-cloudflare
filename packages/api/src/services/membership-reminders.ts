import type { Bindings } from '../index'
import { sendMembershipExpiryReminder } from './email'

interface Expiring {
  membership_id: string
  email: string
  level_name: string
  expires_at: string
}

const PAGE_SIZE = 5

/** 每轮处理有限条目。资格与到期时间都在领取时重验，避免重跑时向已续期账号发送。 */
export async function sendDueReminders(env: Pick<Bindings, 'DB' | 'EMAIL' | 'EMAIL_FROM' | 'SITE_URL'>) {
  const db = env.DB
  const due = await db.prepare(`
    SELECT um.id AS membership_id, u.email, ml.name AS level_name, um.expires_at
    FROM user_memberships um
    JOIN users u ON u.id = um.user_id
    JOIN membership_levels ml ON ml.id = um.level_id
    WHERE um.expiry_notified = 0 AND ml.rank > 0
      AND datetime(um.expires_at) > datetime('now')
      AND datetime(um.expires_at) <= datetime('now', '+3 days')
      AND u.email_verified = 1 AND u.notification_enabled = 1
    ORDER BY um.expires_at, um.id LIMIT ?
  `).bind(PAGE_SIZE + 1).all<Expiring>()
  let failed = false
  for (const row of due.results.slice(0, PAGE_SIZE)) {
    const claimed = await db.prepare(`
      UPDATE user_memberships SET expiry_notified = 1
      WHERE id = ? AND expires_at = ? AND expiry_notified = 0 AND datetime(expires_at) > datetime('now')
        AND EXISTS (SELECT 1 FROM users u WHERE u.id = user_memberships.user_id
          AND u.email = ? AND u.email_verified = 1 AND u.notification_enabled = 1)
        AND EXISTS (SELECT 1 FROM membership_levels ml WHERE ml.id = user_memberships.level_id AND ml.rank > 0)
    `).bind(row.membership_id, row.expires_at, row.email).run()
    if (!claimed.meta.changes) continue
    try {
      await sendMembershipExpiryReminder(env, row.email, row.level_name, row.expires_at)
    }
    catch {
      failed = true
      await db.prepare('UPDATE user_memberships SET expiry_notified = 0 WHERE id = ? AND expires_at = ?')
        .bind(row.membership_id, row.expires_at).run()
    }
  }
  if (failed) throw new Error('会员提醒发送失败')
  if (due.results.length > PAGE_SIZE) return 'pending' as const
}

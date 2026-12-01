import { recordRegistrationFactOnly } from './conversions'

const RECOVERY_LIMIT = 100
const RECOVERY_GRACE_MS = 10 * 60 * 1_000
const RECOVERY_CURSOR_SETTING = 'registration_conversion_recovery_cursor'

type RecoveryAccount = {
  id: number
  created_at: string
  missing: number
  in_grace: number
}

export type RegistrationConversionRecoveryResult = {
  scanned: number
  created: number
  existing: number
  failed: number
}

// 先按主键截取固定窗口，再在窗口内核对事实，空批次的开销也有上限。
export const REGISTRATION_RECOVERY_WINDOW_SQL = `
  WITH candidates AS MATERIALIZED (
    SELECT u.id, u.created_at, u.status FROM users u
    WHERE u.id > ?1 ORDER BY u.id LIMIT ${RECOVERY_LIMIT}
  )
  SELECT u.id, u.created_at,
    datetime(u.created_at) > datetime(?2) AND datetime(u.created_at) <= datetime(?3) AS in_grace,
    CASE WHEN datetime(u.created_at) <= datetime(?2) AND u.status <> 'deleted'
      AND NOT EXISTS (
        SELECT 1 FROM app_account_security security
        WHERE security.account_id = u.id AND security.status = 'deletion_pending'
      )
      AND NOT EXISTS (
        SELECT 1 FROM attribution_conversion_facts
        WHERE dedupe_key = 'complete_registration:user:' || u.id AND canonical_event = 'CompleteRegistration'
      )
      AND NOT EXISTS (
        SELECT 1 FROM attribution_conversion_facts fact
        WHERE fact.canonical_event = 'CompleteRegistration' AND json_valid(fact.analytics_dimensions_json)
          AND CAST(json_extract(fact.analytics_dimensions_json, '$.userId') AS INTEGER) = u.id
      )
      THEN 1 ELSE 0 END AS missing
  FROM candidates u ORDER BY u.id
`

export async function recoverRegistrationConversionFacts(
  db: D1Database,
  now = new Date(),
): Promise<RegistrationConversionRecoveryResult> {
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
    throw new Error('REGISTRATION_CONVERSION_RECOVERY_TIME_INVALID')
  }
  const setting = await db.prepare('SELECT value FROM site_settings WHERE key = ?')
    .bind(RECOVERY_CURSOR_SETTING).first<{ value: string }>()
  // 兼容旧的纯数字游标，新格式同时保存本轮历史回扫开始的 UTC 日期。
  const [rawId, sweepDay] = (setting?.value ?? '0').split('/')
  const savedId = Number(rawId)
  const cursor = Number.isSafeInteger(savedId) && savedId > 0 ? savedId : 0
  const today = now.toISOString().slice(0, 10)
  const matureBefore = new Date(now.getTime() - RECOVERY_GRACE_MS).toISOString()
  const { results: accounts } = await db.prepare(REGISTRATION_RECOVERY_WINDOW_SQL)
    .bind(cursor, matureBefore, now.toISOString()).all<RecoveryAccount>()
  const missing = accounts.filter(account => account.missing === 1)

  const result: RegistrationConversionRecoveryResult = {
    scanned: missing.length,
    created: 0,
    existing: 0,
    failed: 0,
  }

  for (const user of missing) {
    try {
      const recovered = await recordRegistrationFactOnly(db, {
        userId: user.id,
        occurredAt: user.created_at,
        visitorId: `registration_user_${user.id}`,
        sessionId: `registration_user_${user.id}`,
        sourceChannel: 'unknown',
        metadata: { method: 'email', recovery: true },
      })
      if (recovered.created) result.created += 1
      else result.existing += 1
    } catch {
      result.failed += 1
      console.error('[cron.registration-recovery] 注册事实修复失败', {
        userId: user.id,
        code: 'REGISTRATION_CONVERSION_RECOVERY_FAILED',
      })
    }
  }

  // 留住宽限期内的账号供后续整点重试。已失败的成熟账号随下一轮历史回扫重试。
  let nextId = cursor
  for (const account of accounts) {
    if (account.in_grace) break
    nextId = account.id
  }
  const reachedEnd = accounts.length < RECOVERY_LIMIT && !accounts.some(account => account.in_grace)
  const rewind = reachedEnd && cursor > 0 && sweepDay !== today
  if (nextId !== cursor || rewind) {
    const value = rewind ? `0/${today}` : `${nextId}/${sweepDay || today}`
    await db.prepare(`
      INSERT INTO site_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      WHERE site_settings.value = ?
    `).bind(RECOVERY_CURSOR_SETTING, value, setting?.value ?? null).run()
  }
  return result
}

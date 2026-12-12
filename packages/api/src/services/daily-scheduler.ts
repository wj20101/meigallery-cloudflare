export interface DailyStep {
  task: string
  run: (runDate: string) => Promise<void | 'pending'>
}

type LastRun = {
  task: string
  run_date: string | null
  status: 'running' | 'done' | 'failed' | 'pending' | null
  scheduled_at: number | null
}

// UTC 零点是北京时间 08:00。补跑以原定的维护日为准，不能按实际执行时的本地日期推算。
export function offsetDay(date: string, days: number) {
  return new Date(Date.parse(date + 'T00:00:00Z') + days * 86_400_000).toISOString().slice(0, 10)
}

export async function runDailySteps(db: D1Database, scheduledAt: Date, steps: DailyStep[]) {
  if (!Number.isFinite(scheduledAt.getTime()) || !steps.length) return
  const today = scheduledAt.toISOString().slice(0, 10)
  const slot = scheduledAt.getTime()
  const tasks = new Map(steps.map(step => [step.task, step.run]))
  if (tasks.size !== steps.length) throw new Error('每日维护步骤重名')
  // 只读各任务最新一行。没有工作时每次调度仅多一次有界查询。
  const last = await db.prepare(`
    WITH tasks(task) AS (VALUES ${steps.map(() => '(?)').join(', ')})
    SELECT t.task, d.run_date, d.status, d.scheduled_at
    FROM tasks t LEFT JOIN daily_maintenance_steps d ON d.task = t.task
      AND d.run_date = (SELECT MAX(run_date) FROM daily_maintenance_steps WHERE task = t.task)
  `).bind(...tasks.keys()).all<LastRun>()
  for (const previous of last.results) {
    const task = previous.task
    const run = tasks.get(task)
    if (!run) throw new Error('每日维护步骤不存在')
    if (previous.scheduled_at !== null && previous.scheduled_at >= slot) continue
    // 每个步骤每轮最多补一天。连续错过多天时，逐轮从最早未完成日追赶。
    const day = previous.run_date && previous.status === 'done'
      ? offsetDay(previous.run_date, 1)
      : previous.run_date ?? today
    if (day > today) continue
    let operation = 'claim'
    try {
      // 只允许新一轮调度接管失败项或超过 Cron 最长执行时间的中断项。
      const claim = await db.prepare(`
        INSERT INTO daily_maintenance_steps (task, run_date, status, scheduled_at, started_at)
        VALUES (?, ?, 'running', ?, unixepoch())
        ON CONFLICT(task, run_date) DO UPDATE SET
          status = 'running', attempts = attempts + 1, scheduled_at = excluded.scheduled_at,
          started_at = unixepoch(), finished_at = NULL, error_code = NULL
        WHERE scheduled_at < excluded.scheduled_at AND (
          status IN ('failed', 'pending') OR (status = 'running' AND started_at <= unixepoch() - 900)
        )
        RETURNING attempts
      `).bind(task, day, slot).first<{ attempts: number }>()
      if (!claim) continue
      let status = 'done'
      let errorCode: string | null = null
      try {
        const result = await run(day)
        if (result === 'pending') status = 'pending'
      }
      catch (error) {
        status = 'failed'
        errorCode = error instanceof Error && error.message.startsWith('D1_') ? 'database_error' : 'step_error'
        console.error({ event: 'daily_maintenance', task, day, attempt: claim.attempts, errorCode })
      }
      operation = 'finish'
      const update = await db.prepare(`
        UPDATE daily_maintenance_steps SET status = ?, finished_at = unixepoch(), error_code = ?
        WHERE task = ? AND run_date = ? AND scheduled_at = ? AND status = 'running'
      `).bind(status, errorCode, task, day, slot).run()
      if (update.meta.changes !== 1) throw new Error('维护任务已由其他调度接管')
    }
    catch {
      console.error({ event: 'daily_maintenance', task, day, errorCode: operation + '_failed' })
    }
  }
}

-- 每个维护步骤独立领取、恢复，调度记录不含账号资料。
CREATE TABLE IF NOT EXISTS daily_maintenance_steps (
  task TEXT NOT NULL,
  run_date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed', 'pending')),
  attempts INTEGER NOT NULL DEFAULT 1,
  scheduled_at INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  error_code TEXT,
  PRIMARY KEY (task, run_date)
);

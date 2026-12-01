-- 供工作区草稿列表按更新时间与编号分页，兼容已执行初版 0120 的数据库。
CREATE INDEX IF NOT EXISTS idx_marketing_landing_pages_workspace_updated
  ON marketing_landing_pages(workspace_id, updated_at DESC, id);

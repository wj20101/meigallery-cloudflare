-- 为注册补偿按账号查询历史事实，在生产基线和开发主线使用同一索引。
CREATE INDEX IF NOT EXISTS idx_attribution_registration_user
ON attribution_conversion_facts(CAST(json_extract(analytics_dimensions_json, '$.userId') AS INTEGER))
WHERE canonical_event = 'CompleteRegistration' AND json_valid(analytics_dimensions_json);

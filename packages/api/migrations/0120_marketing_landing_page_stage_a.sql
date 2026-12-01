-- 营销落地页 Stage A：工作区、模板治理、页面草稿与不可变版本骨架。
--
-- 本 migration 只扩展空表和约束，不预置模板、工作区、页面、授权证据或
-- 生产开关。63 个 clean-room 模板候选由版本化共享源码提供，进入生产模板
-- 库前仍须写入治理表并完成授权与独立复核。

CREATE TABLE marketing_workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'archived')),
  timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
  default_locale TEXT NOT NULL DEFAULT 'zh-CN',
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  archived_at TEXT
);

CREATE TABLE marketing_workspace_members (
  workspace_id TEXT NOT NULL REFERENCES marketing_workspaces(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  permission_set TEXT NOT NULL
    CHECK (permission_set IN ('owner', 'operator', 'analyst', 'reviewer', 'custom')),
  permissions_json TEXT NOT NULL DEFAULT '[]',
  resource_scope_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  added_by INTEGER NOT NULL REFERENCES users(id),
  disabled_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE INDEX idx_marketing_workspace_members_user
  ON marketing_workspace_members(user_id, status, workspace_id);

CREATE TABLE marketing_template_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'active', 'hidden', 'archived')),
  risk_level TEXT NOT NULL DEFAULT 'low'
    CHECK (risk_level IN ('low', 'medium', 'high')),
  allowed_regions_json TEXT NOT NULL DEFAULT '[]',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE marketing_templates (
  id TEXT PRIMARY KEY,
  catalog_id TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'review', 'approved', 'rejected', 'deprecated', 'archived')),
  category_id TEXT REFERENCES marketing_template_categories(id),
  locale TEXT NOT NULL DEFAULT 'zh-CN',
  industry TEXT NOT NULL DEFAULT '通用',
  author_user_id INTEGER NOT NULL REFERENCES users(id),
  current_version_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  archived_at TEXT
);

CREATE TABLE marketing_template_versions (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES marketing_templates(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  page_document_json TEXT NOT NULL,
  layout_profile TEXT NOT NULL
    CHECK (layout_profile IN ('mobile_column', 'responsive_full')),
  mobile_thumbnail_key TEXT,
  desktop_thumbnail_key TEXT,
  preview_artifact_key TEXT,
  supported_devices_json TEXT NOT NULL DEFAULT '["mobile","desktop"]',
  source_type TEXT NOT NULL CHECK (source_type IN ('original', 'licensed')),
  source_reference TEXT NOT NULL,
  license_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (license_status IN ('pending_review', 'verified', 'rejected')),
  license_evidence_key TEXT,
  policy_json TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (review_status IN ('draft', 'review', 'approved', 'rejected', 'deprecated')),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  content_sha256 TEXT NOT NULL,
  compiler_version TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  immutable_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (template_id, version_number),
  UNIQUE (template_id, content_sha256)
);

CREATE INDEX idx_marketing_template_versions_review
  ON marketing_template_versions(template_id, review_status, version_number DESC);

CREATE TRIGGER trg_marketing_template_versions_immutable_update
BEFORE UPDATE ON marketing_template_versions
WHEN OLD.immutable_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'marketing template version is immutable');
END;

CREATE TRIGGER trg_marketing_template_versions_immutable_delete
BEFORE DELETE ON marketing_template_versions
WHEN OLD.immutable_at IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'marketing template version is immutable');
END;

CREATE TABLE marketing_landing_pages (
  id TEXT PRIMARY KEY,
  public_id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES marketing_workspaces(id),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  slug TEXT NOT NULL CHECK (length(slug) BETWEEN 1 AND 80),
  internal_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'review', 'publishing', 'published', 'unpublished', 'archived')),
  active_version_id TEXT,
  draft_version_id TEXT,
  owner_user_id INTEGER NOT NULL REFERENCES users(id),
  source_template_catalog_id TEXT,
  source_template_version INTEGER,
  created_by INTEGER NOT NULL REFERENCES users(id),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  published_at TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (workspace_id, slug)
);

CREATE INDEX idx_marketing_landing_pages_workspace_status
  ON marketing_landing_pages(workspace_id, status, updated_at DESC, id);

CREATE INDEX idx_marketing_landing_pages_workspace_updated
  ON marketing_landing_pages(workspace_id, updated_at DESC, id);

CREATE TABLE marketing_landing_page_versions (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES marketing_landing_pages(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  lifecycle TEXT NOT NULL DEFAULT 'draft'
    CHECK (lifecycle IN ('draft', 'frozen')),
  content_json TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  seo_json TEXT NOT NULL DEFAULT '{}',
  content_sha256 TEXT NOT NULL,
  validation_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (validation_status IN ('pending', 'valid', 'invalid')),
  policy_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (policy_status IN ('pending', 'passed', 'review_required', 'blocked')),
  approval_status TEXT NOT NULL DEFAULT 'not_required'
    CHECK (approval_status IN ('not_required', 'pending', 'approved', 'rejected')),
  artifact_key TEXT,
  artifact_sha256 TEXT,
  compiler_version TEXT,
  version_note TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users(id),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  last_mutation_id TEXT NOT NULL,
  immutable_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (page_id, version_number)
);

CREATE INDEX idx_marketing_page_versions_page_lifecycle
  ON marketing_landing_page_versions(page_id, lifecycle, version_number DESC);

CREATE TRIGGER trg_marketing_page_versions_frozen_update
BEFORE UPDATE ON marketing_landing_page_versions
WHEN OLD.immutable_at IS NOT NULL OR OLD.lifecycle = 'frozen'
BEGIN
  SELECT RAISE(ABORT, 'marketing landing page version is immutable');
END;

CREATE TRIGGER trg_marketing_page_versions_frozen_delete
BEFORE DELETE ON marketing_landing_page_versions
WHEN OLD.immutable_at IS NOT NULL OR OLD.lifecycle = 'frozen'
BEGIN
  SELECT RAISE(ABORT, 'marketing landing page version is immutable');
END;

CREATE TRIGGER trg_marketing_landing_pages_draft_pointer_guard
BEFORE UPDATE OF draft_version_id ON marketing_landing_pages
WHEN NEW.draft_version_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM marketing_landing_page_versions version
    WHERE version.id = NEW.draft_version_id
      AND version.page_id = NEW.id
      AND version.lifecycle = 'draft'
      AND version.immutable_at IS NULL
  )
BEGIN
  SELECT RAISE(ABORT, 'marketing landing page draft pointer invalid');
END;

CREATE TRIGGER trg_marketing_landing_pages_active_pointer_guard
BEFORE UPDATE OF active_version_id ON marketing_landing_pages
WHEN NEW.active_version_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM marketing_landing_page_versions version
    WHERE version.id = NEW.active_version_id
      AND version.page_id = NEW.id
      AND version.lifecycle = 'frozen'
      AND version.immutable_at IS NOT NULL
  )
BEGIN
  SELECT RAISE(ABORT, 'marketing landing page active pointer invalid');
END;

CREATE TABLE marketing_publish_jobs (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES marketing_workspaces(id),
  page_id TEXT NOT NULL REFERENCES marketing_landing_pages(id),
  version_id TEXT NOT NULL REFERENCES marketing_landing_page_versions(id),
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN (
      'queued', 'validating', 'awaiting_review', 'compiling', 'uploading',
      'activating_d1', 'distributing_kv', 'smoke_pending', 'succeeded',
      'retryable_failed', 'terminal_failed'
    )),
  idempotency_key_hash TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  next_attempt_at TEXT,
  error_code TEXT,
  error_summary TEXT,
  previous_active_version_id TEXT,
  requested_by INTEGER NOT NULL REFERENCES users(id),
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (workspace_id, idempotency_key_hash)
);

CREATE INDEX idx_marketing_publish_jobs_recovery
  ON marketing_publish_jobs(status, next_attempt_at, created_at, id);

CREATE TABLE marketing_write_requests (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES marketing_workspaces(id) ON DELETE CASCADE,
  actor_user_id INTEGER NOT NULL REFERENCES users(id),
  operation TEXT NOT NULL,
  idempotency_key_hash TEXT NOT NULL,
  payload_sha256 TEXT NOT NULL,
  resource_id TEXT,
  response_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  UNIQUE (workspace_id, actor_user_id, operation, idempotency_key_hash)
);

CREATE INDEX idx_marketing_write_requests_expiry
  ON marketing_write_requests(expires_at, id);

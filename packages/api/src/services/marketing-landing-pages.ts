import type {
  MarketingLayoutProfile,
  MarketingPageDocument,
  MarketingTemplateManifest,
  MarketingValidationResult,
} from '@meigallery/shared'
import {
  MARKETING_BLUEPRINTS,
  MARKETING_TEMPLATE_CATALOG,
  MARKETING_TEMPLATE_CATALOG_STATS,
  getMarketingTemplate,
} from '@meigallery/shared/constants'
import { isMarketingPageDocument, validateMarketingPageDocument } from '@meigallery/shared'

export type MarketingServiceStatus = 400 | 403 | 404 | 409 | 422 | 503

export class MarketingServiceError extends Error {
  constructor(
    readonly status: MarketingServiceStatus,
    readonly code: string,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message)
  }
}

export interface MarketingTemplateListParams {
  query?: string | null
  blueprintId?: string | null
  layoutProfile?: string | null
  riskLevel?: string | null
  page?: string | null
  pageSize?: string | null
}

export interface MarketingTemplateSummary {
  catalogId: string
  slug: string
  name: string
  summary: string
  version: number
  blueprintId: string
  blueprintName: string
  layoutProfile: MarketingLayoutProfile
  riskLevel: 'low' | 'medium' | 'high'
  status: MarketingTemplateManifest['status']
  licenseStatus: MarketingTemplateManifest['license']['status']
  componentCount: number
  researchTemplateId: number
  researchPreviewId: number
  researchSequence: number
  sourceSignals: string
  previewImage: string | null
  themeAccent: string
}

export interface MarketingWorkspaceSummary {
  id: string
  name: string
  status: 'active' | 'suspended' | 'archived'
  permissionSet: 'owner' | 'operator' | 'analyst' | 'reviewer' | 'custom'
  timezone: string
  defaultLocale: string
  createdAt: string
  updatedAt: string
}

export interface MarketingPageSummary {
  id: string
  publicId: string
  workspaceId: string
  title: string
  slug: string
  status: string
  sourceTemplateCatalogId: string | null
  sourceTemplateVersion: number | null
  revision: number
  updatedAt: string
  createdAt: string
}

export interface MarketingPageDetail extends MarketingPageSummary {
  internalNote: string
  draftVersionId: string
  versionNumber: number
  contentSha256: string
  validationStatus: string
  policyStatus: string
  document: MarketingPageDocument
}

interface WorkspaceRow {
  id: string
  name: string
  status: 'active' | 'suspended' | 'archived'
  permission_set: MarketingWorkspaceSummary['permissionSet']
  timezone: string
  default_locale: string
  created_at: string
  updated_at: string
}

interface PageSummaryRow {
  id: string
  public_id: string
  workspace_id: string
  title: string
  slug: string
  status: string
  source_template_catalog_id: string | null
  source_template_version: number | null
  revision: number
  created_at: string
  updated_at: string
}

interface PageRow extends PageSummaryRow {
  internal_note: string
  draft_version_id: string
  version_number: number
  content_json: string
  content_sha256: string
  validation_status: string
  policy_status: string
}

interface IdempotencyRow {
  payload_sha256: string
  resource_id: string | null
}

interface PublishedPageRow {
  public_id: string
  slug: string
  content_json: string
  content_sha256: string
  version_number: number
  immutable_at: string
}

export function isMarketingAdminEnabled(env: { APP_ENV: string; MARKETING_ADMIN_ENABLED?: string }): boolean {
  if (env.MARKETING_ADMIN_ENABLED === 'true') return true
  if (env.MARKETING_ADMIN_ENABLED === 'false') return false
  return env.APP_ENV !== 'production'
}

export function isMarketingPublicRenderingEnabled(env: { MARKETING_PUBLIC_RENDERING_ENABLED?: string }): boolean {
  return env.MARKETING_PUBLIC_RENDERING_ENABLED === 'true'
}

export function getMarketingCatalogMeta() {
  return {
    stats: MARKETING_TEMPLATE_CATALOG_STATS,
    blueprints: MARKETING_BLUEPRINTS,
  }
}

export function listMarketingTemplates(params: MarketingTemplateListParams) {
  const query = normalizeOptionalText(params.query, 120).toLocaleLowerCase('zh-CN')
  const blueprintId = normalizeOptionalText(params.blueprintId, 20)
  const layoutProfile = normalizeOptionalText(params.layoutProfile, 40)
  const riskLevel = normalizeOptionalText(params.riskLevel, 20)
  const page = parsePositiveInteger(params.page, 1, 10_000, 1)
  const pageSize = parsePositiveInteger(params.pageSize, 1, 100, 24)

  const filtered = MARKETING_TEMPLATE_CATALOG.filter((template) => {
    if (blueprintId && template.blueprintId !== blueprintId) return false
    if (layoutProfile && template.layoutProfile !== layoutProfile) return false
    if (riskLevel && template.policy.riskLevel !== riskLevel) return false
    if (!query) return true
    const haystack = [
      template.catalogId,
      template.name,
      template.summary,
      template.blueprintId,
      template.research.templateId,
      template.research.previewId,
      template.research.sourceSignals,
    ].join(' ').toLocaleLowerCase('zh-CN')
    return haystack.includes(query)
  })
  const offset = (page - 1) * pageSize
  return {
    data: filtered.slice(offset, offset + pageSize).map(serializeTemplateSummary),
    meta: {
      page,
      pageSize,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
    },
  }
}

export function requireMarketingTemplate(catalogIdOrResearchId: string): MarketingTemplateManifest {
  const template = getMarketingTemplate(catalogIdOrResearchId)
  if (!template) throw new MarketingServiceError(404, 'MARKETING_TEMPLATE_NOT_FOUND', '模板不存在')
  return template
}

export async function listMarketingWorkspaces(db: D1Database, actorId: number): Promise<MarketingWorkspaceSummary[]> {
  const result = await db.prepare(`
    SELECT workspace.id, workspace.name, workspace.status, member.permission_set,
           workspace.timezone, workspace.default_locale, workspace.created_at, workspace.updated_at
    FROM marketing_workspace_members member
    JOIN marketing_workspaces workspace ON workspace.id = member.workspace_id
    WHERE member.user_id = ? AND member.status = 'active'
    ORDER BY workspace.updated_at DESC, workspace.id
  `).bind(actorId).all<WorkspaceRow>()
  return result.results.map(serializeWorkspace)
}

export async function createMarketingWorkspace(
  db: D1Database,
  actorId: number,
  input: { name: string; timezone?: string; defaultLocale?: string },
): Promise<MarketingWorkspaceSummary> {
  const name = requireText(input.name, '工作区名称', 1, 80)
  const timezone = normalizeTimezone(input.timezone)
  const defaultLocale = normalizeLocale(input.defaultLocale)
  const workspaceId = secureId('mkt_ws')
  const auditId = secureId('log')

  await db.batch([
    db.prepare(`
      INSERT INTO marketing_workspaces (
        id, name, status, timezone, default_locale, settings_json, created_by
      ) VALUES (?, ?, 'active', ?, ?, '{}', ?)
    `).bind(workspaceId, name, timezone, defaultLocale, actorId),
    db.prepare(`
      INSERT INTO marketing_workspace_members (
        workspace_id, user_id, permission_set, permissions_json, resource_scope_json, status, added_by
      ) VALUES (?, ?, 'owner', '[]', '{}', 'active', ?)
    `).bind(workspaceId, actorId, actorId),
    db.prepare(`
      INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, after_value)
      VALUES (?, ?, 'marketing.workspace.create', 'marketing_workspace', ?, ?)
    `).bind(auditId, actorId, workspaceId, JSON.stringify({ name, timezone, defaultLocale })),
  ])

  const row = await db.prepare(`
    SELECT workspace.id, workspace.name, workspace.status, member.permission_set,
           workspace.timezone, workspace.default_locale, workspace.created_at, workspace.updated_at
    FROM marketing_workspaces workspace
    JOIN marketing_workspace_members member ON member.workspace_id = workspace.id
    WHERE workspace.id = ? AND member.user_id = ? AND member.status = 'active'
  `).bind(workspaceId, actorId).first<WorkspaceRow>()
  if (!row) throw new MarketingServiceError(503, 'MARKETING_WORKSPACE_CREATE_UNAVAILABLE', '工作区已创建，但暂时无法读取')
  return serializeWorkspace(row)
}

export async function copyMarketingTemplateToDraft(
  db: D1Database,
  actorId: number,
  input: {
    workspaceId: string
    catalogId: string
    title: string
    slug: string
    idempotencyKey: string
  },
): Promise<{ page: MarketingPageDetail; replayed: boolean }> {
  const workspaceId = requireResourceId(input.workspaceId, '工作区')
  const template = requireMarketingTemplate(input.catalogId)
  const title = requireText(input.title, '页面标题', 1, 120)
  const slug = normalizeSlug(input.slug)
  const idempotencyKey = requireText(input.idempotencyKey, 'Idempotency-Key', 8, 200)
  await requireWorkspacePermission(db, workspaceId, actorId, ['owner', 'operator'])

  const payloadJson = canonicalStringify({ catalogId: template.catalogId, title, slug })
  const [idempotencyKeyHash, payloadSha256] = await Promise.all([
    sha256Hex(idempotencyKey),
    sha256Hex(payloadJson),
  ])
  const keyParams = [workspaceId, actorId, idempotencyKeyHash] as const
  const readReplay = async () => {
    const row = await db.prepare(`
      SELECT payload_sha256, resource_id FROM marketing_write_requests
      WHERE workspace_id = ? AND actor_user_id = ?
        AND operation = 'template.copy' AND idempotency_key_hash = ? AND expires_at > datetime('now')
    `).bind(...keyParams).first<IdempotencyRow>()
    if (!row) return null
    if (row.payload_sha256 !== payloadSha256) {
      throw new MarketingServiceError(409, 'IDEMPOTENCY_CONFLICT', '相同 Idempotency-Key 对应了不同请求')
    }
    if (!row.resource_id) throw new MarketingServiceError(503, 'IDEMPOTENCY_RESULT_UNAVAILABLE', '幂等结果暂不可用')
    return { page: await getMarketingPage(db, actorId, row.resource_id), replayed: true }
  }
  const existing = await readReplay()
  if (existing) return existing

  const pageId = secureId('mkt_page')
  const publicId = secureId('mktp').replaceAll('-', '')
  const versionId = secureId('mkt_page_ver')
  const mutationId = secureId('mkt_mut')
  const requestId = secureId('mkt_req')
  const auditId = secureId('log')
  const document = structuredClone(template.pageDocument)
  document.pageId = publicId
  document.settings.title = title
  document.settings.seo.title = title
  document.source = { kind: 'template', catalogId: template.catalogId, version: template.version }
  const validation = validateMarketingPageDocument(document)
  if (!validation.valid) {
    throw new MarketingServiceError(422, 'VALIDATION_FAILED', '模板页面文档校验失败', validation.issues)
  }
  const contentJson = canonicalStringify(document)
  const contentSha256 = await sha256Hex(contentJson)
  const validationStatus = validation.valid ? 'valid' : 'invalid'
  const policyStatus = validation.publishable ? 'passed' : 'review_required'

  try {
    await db.batch([
      // 本键到期即可重用，同时利用过期索引每次回收少量旧请求。
      db.prepare(`
        DELETE FROM marketing_write_requests WHERE id IN (
          SELECT id FROM marketing_write_requests WHERE expires_at <= datetime('now') ORDER BY expires_at, id LIMIT 32
        ) OR (workspace_id = ? AND actor_user_id = ? AND operation = 'template.copy'
          AND idempotency_key_hash = ? AND expires_at <= datetime('now'))
      `).bind(...keyParams),
      db.prepare(`
        INSERT INTO marketing_write_requests (
          id, workspace_id, actor_user_id, operation, idempotency_key_hash,
          payload_sha256, resource_id, response_json, expires_at
        ) VALUES (?, ?, ?, 'template.copy', ?, ?, ?, ?, datetime('now', '+1 day'))
      `).bind(
        requestId,
        workspaceId,
        actorId,
        idempotencyKeyHash,
        payloadSha256,
        pageId,
        JSON.stringify({ pageId, publicId }),
      ),
      db.prepare(`
        INSERT INTO marketing_landing_pages (
          id, public_id, workspace_id, title, slug, internal_note, status,
          active_version_id, draft_version_id, owner_user_id,
          source_template_catalog_id, source_template_version, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, '', 'draft', NULL, NULL, ?, ?, ?, ?, ?)
      `).bind(
        pageId,
        publicId,
        workspaceId,
        title,
        slug,
        actorId,
        template.catalogId,
        template.version,
        actorId,
        actorId,
      ),
      db.prepare(`
        INSERT INTO marketing_landing_page_versions (
          id, page_id, version_number, revision, schema_version, lifecycle,
          content_json, settings_json, seo_json, content_sha256,
          validation_status, policy_status, approval_status, version_note,
          created_by, updated_by, last_mutation_id
        ) VALUES (?, ?, 1, 1, 1, 'draft', ?, ?, ?, ?, ?, ?, 'not_required', ?, ?, ?, ?)
      `).bind(
        versionId,
        pageId,
        contentJson,
        canonicalStringify(document.settings),
        canonicalStringify(document.settings.seo),
        contentSha256,
        validationStatus,
        policyStatus,
        `从模板 ${template.catalogId} v${template.version} 创建`,
        actorId,
        actorId,
        mutationId,
      ),
      db.prepare(`
        UPDATE marketing_landing_pages
        SET draft_version_id = ?, updated_at = datetime('now')
        WHERE id = ?
      `).bind(versionId, pageId),
      db.prepare(`
        INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, after_value)
        VALUES (?, ?, 'marketing.page.create_from_template', 'marketing_landing_page', ?, ?)
      `).bind(auditId, actorId, pageId, JSON.stringify({ workspaceId, publicId, catalogId: template.catalogId, version: template.version })),
    ])
  } catch (error) {
    // 并发提交或响应中断时，先读取已经提交的幂等结果。
    const replay = await readReplay()
    if (replay) return replay
    throw normalizeWriteError(error)
  }

  return { page: await getMarketingPage(db, actorId, pageId), replayed: false }
}

export async function listMarketingPages(
  db: D1Database,
  actorId: number,
  input: { workspaceId: string; status?: string | null; query?: string | null; cursor?: string; pageSize?: string },
) {
  const workspaceId = requireResourceId(input.workspaceId, '工作区')
  await requireWorkspacePermission(db, workspaceId, actorId, ['owner', 'operator', 'analyst', 'reviewer'])
  const status = normalizeOptionalText(input.status, 30)
  const query = normalizeOptionalText(input.query, 120)
  const pageSize = parsePositiveInteger(input.pageSize, 1, 100, 100)
  const conditions = ['page.workspace_id = ?']
  const bindings: unknown[] = [workspaceId]
  if (input.cursor !== undefined) {
    const cursor = /^([^|]{1,64})\|([A-Za-z0-9][A-Za-z0-9_-]{0,127})$/u.exec(input.cursor)
    if (!cursor) throw new MarketingServiceError(400, 'PAGE_CURSOR_INVALID', '页面列表游标无效')
    const [, updatedAt, id] = cursor
    conditions.push('page.updated_at <= ? AND (page.updated_at < ? OR page.id > ?)')
    bindings.push(updatedAt, updatedAt, id)
  }
  if (status) {
    conditions.push('page.status = ?')
    bindings.push(status)
  }
  if (query) {
    conditions.push('(page.title LIKE ? ESCAPE \'\\\' OR page.slug LIKE ? ESCAPE \'\\\')')
    const pattern = `%${escapeLike(query)}%`
    bindings.push(pattern, pattern)
  }
  const result = await db.prepare(`
    SELECT page.id, page.public_id, page.workspace_id, page.title, page.slug,
           page.status, page.source_template_catalog_id, page.source_template_version,
           version.revision, page.created_at, page.updated_at
    FROM marketing_landing_pages page
    JOIN marketing_landing_page_versions version ON version.id = page.draft_version_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY page.updated_at DESC, page.id
    LIMIT ?
  `).bind(...bindings, pageSize + 1).all<PageSummaryRow>()
  const data = result.results.slice(0, pageSize).map(serializePageSummary)
  const last = data.at(-1)
  const nextCursor = last && result.results.length > pageSize ? `${last.updatedAt}|${last.id}` : null
  return { data, meta: { nextCursor } }
}

export async function getMarketingPage(db: D1Database, actorId: number, pageId: string): Promise<MarketingPageDetail> {
  const normalizedPageId = requireResourceId(pageId, '页面')
  const row = await db.prepare(`
    SELECT page.id, page.public_id, page.workspace_id, page.title, page.slug,
           page.internal_note, page.status, page.source_template_catalog_id,
           page.source_template_version, page.draft_version_id,
           version.version_number, version.revision, version.content_json,
           version.content_sha256, version.validation_status, version.policy_status,
           page.created_at, page.updated_at
    FROM marketing_landing_pages page
    JOIN marketing_landing_page_versions version ON version.id = page.draft_version_id
    JOIN marketing_workspace_members member ON member.workspace_id = page.workspace_id
    WHERE page.id = ? AND member.user_id = ? AND member.status = 'active'
    LIMIT 1
  `).bind(normalizedPageId, actorId).first<PageRow>()
  if (!row) throw new MarketingServiceError(404, 'MARKETING_PAGE_NOT_FOUND', '页面不存在或无权访问')
  return serializePageDetail(row)
}

export async function saveMarketingPageDraft(
  db: D1Database,
  actorId: number,
  pageId: string,
  input: { baseRevision: number; document: unknown; versionNote?: string },
): Promise<{ revision: number; contentSha256: string; validation: MarketingValidationResult }> {
  const page = await getMarketingPage(db, actorId, pageId)
  await requireWorkspacePermission(db, page.workspaceId, actorId, ['owner', 'operator'])
  if (!Number.isInteger(input.baseRevision) || input.baseRevision < 1) {
    throw new MarketingServiceError(400, 'BASE_REVISION_INVALID', 'baseRevision 必须是正整数')
  }
  if (!isMarketingPageDocument(input.document)) {
    const invalid = validateMarketingPageDocument(input.document)
    throw new MarketingServiceError(422, 'VALIDATION_FAILED', '页面文档校验失败', invalid.issues)
  }
  if (input.document.pageId !== page.publicId) {
    throw new MarketingServiceError(409, 'PAGE_DOCUMENT_ID_CONFLICT', '页面文档标识与目标页面不一致')
  }
  const versionNote = normalizeOptionalText(input.versionNote, 500)
  const validation = validateMarketingPageDocument(input.document)
  const contentJson = canonicalStringify(input.document)
  if (byteLength(contentJson) > 512 * 1024) {
    throw new MarketingServiceError(422, 'PAGE_DOCUMENT_TOO_LARGE', '页面文档不能超过 512 KiB')
  }
  const [contentSha256, revisionKey] = await Promise.all([
    sha256Hex(contentJson),
    sha256Hex(canonicalStringify([page.draftVersionId, input.baseRevision])),
  ])
  const payloadHash = await sha256Hex(canonicalStringify([contentSha256, versionNote]))
  const saved = { revision: input.baseRevision + 1, contentSha256, validation }
  const mutationId = secureId('mkt_mut')
  const auditId = secureId('log')
  const results = await db.batch([
    db.prepare(`
      UPDATE marketing_landing_page_versions
      SET content_json = ?, settings_json = ?, seo_json = ?, content_sha256 = ?,
          revision = revision + 1, validation_status = ?, policy_status = ?,
          version_note = ?, updated_by = ?, last_mutation_id = ?, updated_at = datetime('now')
      WHERE id = ? AND page_id = ? AND lifecycle = 'draft' AND immutable_at IS NULL
        AND revision = ?
    `).bind(
      contentJson,
      canonicalStringify(input.document.settings),
      canonicalStringify(input.document.settings.seo),
      contentSha256,
      validation.valid ? 'valid' : 'invalid',
      validation.publishable ? 'passed' : 'review_required',
      versionNote,
      actorId,
      mutationId,
      page.draftVersionId,
      page.id,
      input.baseRevision,
    ),
    db.prepare(`
      INSERT INTO admin_audit_logs (id, admin_id, action, target_type, target_id, before_value, after_value)
      SELECT ?, ?, 'marketing.page.draft.save', 'marketing_landing_page', ?, ?, ?
      FROM marketing_landing_page_versions
      WHERE id = ? AND page_id = ? AND last_mutation_id = ?
    `).bind(
      auditId,
      actorId,
      page.id,
      JSON.stringify({ revision: input.baseRevision, contentSha256: page.contentSha256 }),
      JSON.stringify({ revision: input.baseRevision + 1, contentSha256, validationStatus: validation.valid ? 'valid' : 'invalid' }),
      page.draftVersionId,
      page.id,
      mutationId,
    ),
    db.prepare(`
      UPDATE marketing_landing_pages
      SET title = ?, updated_by = ?, updated_at = datetime('now')
      WHERE id = ? AND EXISTS (
        SELECT 1 FROM marketing_landing_page_versions
        WHERE id = ? AND last_mutation_id = ?
      )
    `).bind(input.document.settings.title, actorId, page.id, page.draftVersionId, mutationId),
    db.prepare(`
      INSERT INTO marketing_write_requests (
        id, workspace_id, actor_user_id, operation, idempotency_key_hash,
        payload_sha256, resource_id, response_json, expires_at
      )
      SELECT ?, ?, ?, 'draft.save', ?, ?, ?, ?, datetime('now', '+1 day')
      FROM marketing_landing_page_versions WHERE id = ? AND last_mutation_id = ?
    `).bind(secureId('mkt_req'), page.workspaceId, actorId, revisionKey, payloadHash,
      page.id, JSON.stringify(saved), page.draftVersionId, mutationId),
    db.prepare(`
      DELETE FROM marketing_write_requests WHERE id IN (
        SELECT id FROM marketing_write_requests WHERE expires_at <= datetime('now') ORDER BY expires_at, id LIMIT 32
      )
    `),
  ])
  if ((results[0]?.meta.changes ?? 0) !== 1) {
    // 同一操作者重发相同版本、正文和说明时，返回该次提交的原始回执。
    const receipt = await db.prepare(`
      SELECT response_json FROM marketing_write_requests
      WHERE workspace_id = ? AND actor_user_id = ? AND operation = 'draft.save'
        AND idempotency_key_hash = ? AND payload_sha256 = ? AND resource_id = ? AND expires_at > datetime('now')
    `).bind(page.workspaceId, actorId, revisionKey, payloadHash, page.id).first<string>('response_json')
    if (receipt) return JSON.parse(receipt) as typeof saved
    const current = await db.prepare(`
      SELECT revision FROM marketing_landing_page_versions WHERE id = ?
    `).bind(page.draftVersionId).first<{ revision: number }>()
    throw new MarketingServiceError(409, 'REVISION_CONFLICT', '服务器上的草稿已有更新，请核对两个版本', {
      expectedRevision: input.baseRevision,
      currentRevision: current?.revision ?? null,
    })
  }
  return saved
}

export async function getPublishedMarketingPage(db: D1Database, publicId: string) {
  const normalizedPublicId = requireResourceId(publicId, '公开页面')
  const row = await db.prepare(`
    SELECT page.public_id, page.slug, version.content_json,
           version.content_sha256, version.version_number, version.immutable_at
    FROM marketing_landing_pages page
    JOIN marketing_landing_page_versions version ON version.id = page.active_version_id
    JOIN marketing_workspaces workspace ON workspace.id = page.workspace_id
    WHERE page.public_id = ?
      AND page.status = 'published'
      AND workspace.status = 'active'
      AND version.lifecycle = 'frozen'
      AND version.immutable_at IS NOT NULL
    LIMIT 1
  `).bind(normalizedPublicId).first<PublishedPageRow>()
  if (!row) throw new MarketingServiceError(404, 'MARKETING_PAGE_NOT_FOUND', '页面不存在')
  const document = parsePageDocument(row.content_json)
  return {
    publicId: row.public_id,
    title: document.settings.title,
    slug: row.slug,
    version: row.version_number,
    contentSha256: row.content_sha256,
    updatedAt: row.immutable_at,
    document,
  }
}

function serializeTemplateSummary(template: MarketingTemplateManifest): MarketingTemplateSummary {
  const blueprint = MARKETING_BLUEPRINTS.find(item => item.id === template.blueprintId)
  const media = template.pageDocument.components.find(component => component.type === 'media.image')
  return {
    catalogId: template.catalogId,
    slug: template.slug,
    name: template.name,
    summary: template.summary,
    version: template.version,
    blueprintId: template.blueprintId,
    blueprintName: blueprint?.name ?? template.blueprintId,
    layoutProfile: template.layoutProfile,
    riskLevel: template.policy.riskLevel,
    status: template.status,
    licenseStatus: template.license.status,
    componentCount: template.pageDocument.components.length,
    researchTemplateId: template.research.templateId,
    researchPreviewId: template.research.previewId,
    researchSequence: template.research.sequence,
    sourceSignals: template.research.sourceSignals,
    previewImage: typeof media?.props.src === 'string' ? media.props.src : null,
    themeAccent: template.pageDocument.settings.theme.accent,
  }
}

function serializeWorkspace(row: WorkspaceRow): MarketingWorkspaceSummary {
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    permissionSet: row.permission_set,
    timezone: row.timezone,
    defaultLocale: row.default_locale,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function serializePageSummary(row: PageSummaryRow): MarketingPageSummary {
  return {
    id: row.id,
    publicId: row.public_id,
    workspaceId: row.workspace_id,
    title: row.title,
    slug: row.slug,
    status: row.status,
    sourceTemplateCatalogId: row.source_template_catalog_id,
    sourceTemplateVersion: row.source_template_version,
    revision: row.revision,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  }
}

function serializePageDetail(row: PageRow): MarketingPageDetail {
  return {
    ...serializePageSummary(row),
    internalNote: row.internal_note,
    draftVersionId: row.draft_version_id,
    versionNumber: row.version_number,
    contentSha256: row.content_sha256,
    validationStatus: row.validation_status,
    policyStatus: row.policy_status,
    document: parsePageDocument(row.content_json),
  }
}

function parsePageDocument(source: string): MarketingPageDocument {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new MarketingServiceError(503, 'MARKETING_PAGE_DOCUMENT_INVALID', '页面文档暂不可用')
  }
  if (!isMarketingPageDocument(parsed)) {
    throw new MarketingServiceError(503, 'MARKETING_PAGE_DOCUMENT_INVALID', '页面文档暂不可用')
  }
  return parsed
}

async function requireWorkspacePermission(
  db: D1Database,
  workspaceId: string,
  actorId: number,
  allowed: readonly MarketingWorkspaceSummary['permissionSet'][],
): Promise<void> {
  const row = await db.prepare(`
    SELECT workspace.status, member.permission_set
    FROM marketing_workspaces workspace
    JOIN marketing_workspace_members member ON member.workspace_id = workspace.id
    WHERE workspace.id = ? AND member.user_id = ? AND member.status = 'active'
    LIMIT 1
  `).bind(workspaceId, actorId).first<{ status: string; permission_set: MarketingWorkspaceSummary['permissionSet'] }>()
  if (!row || row.status !== 'active') {
    throw new MarketingServiceError(404, 'MARKETING_WORKSPACE_NOT_FOUND', '工作区不存在或无权访问')
  }
  if (!allowed.includes(row.permission_set)) {
    throw new MarketingServiceError(403, 'PERMISSION_DENIED', '当前工作区权限不足')
  }
}

function normalizeWriteError(error: unknown): MarketingServiceError {
  const message = error instanceof Error ? error.message : ''
  if (message.includes('marketing_landing_pages.workspace_id, marketing_landing_pages.slug')) {
    return new MarketingServiceError(409, 'MARKETING_PAGE_SLUG_CONFLICT', '页面短码已存在')
  }
  if (message.includes('marketing_write_requests')) {
    return new MarketingServiceError(409, 'IDEMPOTENCY_CONFLICT', '相同 Idempotency-Key 已被使用')
  }
  return new MarketingServiceError(503, 'MARKETING_WRITE_UNAVAILABLE', '营销页面暂时无法保存，请稍后重试')
}

function secureId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`
}

function requireResourceId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(value)) {
    throw new MarketingServiceError(400, 'RESOURCE_ID_INVALID', `${label}标识格式无效`)
  }
  return value
}

function requireText(value: unknown, label: string, min: number, max: number): string {
  if (typeof value !== 'string') throw new MarketingServiceError(400, 'INPUT_INVALID', `${label}格式无效`)
  const normalized = value.trim()
  if (normalized.length < min || normalized.length > max) {
    throw new MarketingServiceError(400, 'INPUT_INVALID', `${label}长度必须为 ${min}–${max}`)
  }
  return normalized
}

function normalizeOptionalText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, max)
}

function normalizeSlug(value: unknown): string {
  const slug = requireText(value, '页面短码', 1, 80).toLowerCase()
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(slug)) {
    throw new MarketingServiceError(400, 'MARKETING_PAGE_SLUG_INVALID', '页面短码只允许小写字母、数字和单个连字符')
  }
  return slug
}

function normalizeTimezone(value: unknown): string {
  const timezone = normalizeOptionalText(value, 64) || 'Asia/Shanghai'
  if (!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+$/u.test(timezone)) {
    throw new MarketingServiceError(400, 'TIMEZONE_INVALID', '工作区时区格式无效')
  }
  return timezone
}

function normalizeLocale(value: unknown): string {
  const locale = normalizeOptionalText(value, 20) || 'zh-CN'
  if (!/^[a-z]{2,3}(?:-[A-Z][A-Za-z0-9]{1,7})?$/u.test(locale)) {
    throw new MarketingServiceError(400, 'LOCALE_INVALID', '工作区语言格式无效')
  }
  return locale
}

function parsePositiveInteger(value: unknown, min: number, max: number, fallback: number): number {
  if (value === undefined || value === null || value === '') return fallback
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback
  return parsed
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength
}

function canonicalStringify(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new MarketingServiceError(400, 'JSON_NUMBER_INVALID', '页面文档包含无效数字')
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) return `[${value.map(item => canonicalStringify(item)).join(',')}]`
  if (typeof value !== 'object') throw new MarketingServiceError(400, 'JSON_VALUE_INVALID', '页面文档包含不支持的值')
  const record = Object.entries(value).sort(([left], [right]) => left.localeCompare(right))
  return `{${record.map(([key, nested]) => `${JSON.stringify(key)}:${canonicalStringify(nested)}`).join(',')}}`
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

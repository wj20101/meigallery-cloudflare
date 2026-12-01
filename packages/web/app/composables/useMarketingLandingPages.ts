import type {
  MarketingBlueprintDefinition,
  MarketingLayoutProfile,
  MarketingPageDocument,
  MarketingTemplateManifest,
  MarketingValidationResult,
} from '@meigallery/shared'

const MARKETING_ADMIN_BASE = '/api/v1/admin/marketing'

export interface MarketingCatalogMeta {
  stats: {
    templates: number
    blueprints: number
    mobileColumn: number
    responsiveFull: number
  }
  blueprints: readonly MarketingBlueprintDefinition[]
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

interface MarketingListResponse<T> {
  data: T[]
  meta: { page: number; pageSize: number; total: number; totalPages: number }
}

export function useMarketingLandingPages() {
  const { api } = useApi()

  return {
    getCatalogMeta: () => api<{ data: MarketingCatalogMeta }>(`${MARKETING_ADMIN_BASE}/catalog-meta`),
    listTemplates: (query: Record<string, string | number | undefined> = {}) =>
      api<MarketingListResponse<MarketingTemplateSummary>>(`${MARKETING_ADMIN_BASE}/templates`, { query }),
    getTemplate: (catalogId: string) =>
      api<{ data: MarketingTemplateManifest }>(`${MARKETING_ADMIN_BASE}/templates/${encodeURIComponent(catalogId)}`),
    listWorkspaces: () => api<{ data: MarketingWorkspaceSummary[] }>(`${MARKETING_ADMIN_BASE}/workspaces`),
    createWorkspace: (body: { name: string; timezone?: string; defaultLocale?: string }) =>
      api<{ data: MarketingWorkspaceSummary }>(`${MARKETING_ADMIN_BASE}/workspaces`, { method: 'POST', body }),
    copyTemplate: (
      catalogId: string,
      body: { workspaceId: string; title: string; slug: string },
      idempotencyKey: string,
    ) => api<{ data: MarketingPageDetail; meta: { replayed: boolean } }>(
      `${MARKETING_ADMIN_BASE}/templates/${encodeURIComponent(catalogId)}/copy`,
      { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } },
    ),
    listPages: (query: { workspaceId: string; status?: string; query?: string; cursor?: string }) =>
      api<{ data: MarketingPageSummary[]; meta: { nextCursor: string | null } }>(`${MARKETING_ADMIN_BASE}/pages`, { query }),
    getPage: (pageId: string) =>
      api<{ data: MarketingPageDetail }>(`${MARKETING_ADMIN_BASE}/pages/${encodeURIComponent(pageId)}`),
    saveDraft: (
      pageId: string,
      body: { baseRevision: number; document: MarketingPageDocument; versionNote?: string },
    ) => api<{ data: { revision: number; contentSha256: string; validation: MarketingValidationResult } }>(
      `${MARKETING_ADMIN_BASE}/pages/${encodeURIComponent(pageId)}/draft`,
      { method: 'PUT', body },
    ),
    validatePage: (
      pageId: string,
      body: { document: MarketingPageDocument; mode: 'draft' | 'publish' },
    ) => api<{ data: MarketingValidationResult }>(
      `${MARKETING_ADMIN_BASE}/pages/${encodeURIComponent(pageId)}/validate`,
      { method: 'POST', body },
    ),
  }
}

export function createMarketingIdempotencyKey(scope: string): string {
  return `${scope}:${globalThis.crypto.randomUUID()}`
}

export function createMarketingSlug(value: string): string {
  const normalized = value
    .normalize('NFKD')
    .toLocaleLowerCase('en-US')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 58)
  return `${normalized || 'landing-page'}-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}`
}

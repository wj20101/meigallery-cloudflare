import { Hono, type Context } from 'hono'
import type { Bindings, Variables } from '../index'
import { requireAdmin } from '../middleware/auth'
import { errorJson } from '../utils/api-error'
import {
  MarketingServiceError,
  copyMarketingTemplateToDraft,
  createMarketingWorkspace,
  getMarketingCatalogMeta,
  getMarketingPage,
  getPublishedMarketingPage,
  isMarketingAdminEnabled,
  isMarketingPublicRenderingEnabled,
  listMarketingPages,
  listMarketingTemplates,
  listMarketingWorkspaces,
  requireMarketingTemplate,
  saveMarketingPageDraft,
} from '../services/marketing-landing-pages'
import { validateMarketingPageDocument } from '@meigallery/shared'

type MarketingContext = Context<{ Bindings: Bindings; Variables: Variables }>

export const adminMarketingRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()
export const publicMarketingRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>()

adminMarketingRoutes.use('*', requireAdmin)
adminMarketingRoutes.use('*', async (c, next) => {
  if (!isMarketingAdminEnabled(c.env)) {
    return errorJson(c, 503, '营销落地页后台当前未启用', { code: 'MARKETING_ADMIN_DISABLED' })
  }
  await next()
})

adminMarketingRoutes.get('/catalog-meta', (c) => c.json({ data: getMarketingCatalogMeta() }))

adminMarketingRoutes.get('/templates', (c) => {
  const result = listMarketingTemplates({
    query: c.req.query('query'),
    blueprintId: c.req.query('blueprintId'),
    layoutProfile: c.req.query('layoutProfile'),
    riskLevel: c.req.query('riskLevel'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
  })
  return c.json(result)
})

adminMarketingRoutes.get('/templates/:catalogId', (c) => withMarketingError(c, () => {
  const template = requireMarketingTemplate(c.req.param('catalogId'))
  return Promise.resolve(c.json({ data: template }))
}))

adminMarketingRoutes.get('/workspaces', (c) => withMarketingError(c, async () => {
  const actorId = requireActorId(c)
  const data = await listMarketingWorkspaces(c.env.DB, actorId)
  return c.json({ data })
}))

adminMarketingRoutes.post('/workspaces', (c) => withMarketingError(c, async () => {
  const actorId = requireActorId(c)
  const body = await readBoundedJsonObject(c, 16 * 1024)
  const data = await createMarketingWorkspace(c.env.DB, actorId, {
    name: typeof body.name === 'string' ? body.name : '',
    timezone: typeof body.timezone === 'string' ? body.timezone : undefined,
    defaultLocale: typeof body.defaultLocale === 'string' ? body.defaultLocale : undefined,
  })
  return c.json({ data }, 201)
}))

adminMarketingRoutes.post('/templates/:catalogId/copy', (c) => withMarketingError(c, async () => {
  const actorId = requireActorId(c)
  const body = await readBoundedJsonObject(c, 32 * 1024)
  const data = await copyMarketingTemplateToDraft(c.env.DB, actorId, {
    workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : '',
    catalogId: c.req.param('catalogId'),
    title: typeof body.title === 'string' ? body.title : '',
    slug: typeof body.slug === 'string' ? body.slug : '',
    idempotencyKey: c.req.header('Idempotency-Key') ?? '',
  })
  return c.json({ data: data.page, meta: { replayed: data.replayed } }, data.replayed ? 200 : 201)
}))

adminMarketingRoutes.get('/pages', (c) => withMarketingError(c, async () => {
  const actorId = requireActorId(c)
  const workspaceId = c.req.query('workspaceId') ?? ''
  const result = await listMarketingPages(c.env.DB, actorId, {
    workspaceId,
    status: c.req.query('status'),
    query: c.req.query('query'),
    cursor: c.req.query('cursor'),
    pageSize: c.req.query('pageSize'),
  })
  return c.json(result)
}))

adminMarketingRoutes.get('/pages/:pageId', (c) => withMarketingError(c, async () => {
  const data = await getMarketingPage(c.env.DB, requireActorId(c), c.req.param('pageId'))
  c.header('Cache-Control', 'private, no-store')
  return c.json({ data })
}))

adminMarketingRoutes.put('/pages/:pageId/draft', (c) => withMarketingError(c, async () => {
  const body = await readBoundedJsonObject(c, 512 * 1024)
  const data = await saveMarketingPageDraft(c.env.DB, requireActorId(c), c.req.param('pageId'), {
    baseRevision: typeof body.baseRevision === 'number' ? body.baseRevision : Number.NaN,
    document: body.document,
    versionNote: typeof body.versionNote === 'string' ? body.versionNote : undefined,
  })
  return c.json({ data })
}))

adminMarketingRoutes.post('/pages/:pageId/validate', (c) => withMarketingError(c, async () => {
  const page = await getMarketingPage(c.env.DB, requireActorId(c), c.req.param('pageId'))
  const body = await readBoundedJsonObject(c, 512 * 1024)
  const document = body.document ?? page.document
  const mode = body.mode === 'publish' ? 'publish' : 'draft'
  return c.json({ data: validateMarketingPageDocument(document, { mode }) })
}))

publicMarketingRoutes.use('*', async (c, next) => {
  if (!isMarketingPublicRenderingEnabled(c.env)) {
    return errorJson(c, 404, '页面不存在', { code: 'MARKETING_PAGE_NOT_FOUND' })
  }
  await next()
})

publicMarketingRoutes.get('/pages/:publicId', (c) => withMarketingError(c, async () => {
  const data = await getPublishedMarketingPage(c.env.DB, c.req.param('publicId'))
  const etag = `"${data.version}-${data.contentSha256}-${encodeURIComponent(data.slug)}"`
  c.header('ETag', etag)
  c.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  c.header('X-Marketing-Version', String(data.version))
  const validators = c.req.header('If-None-Match')?.trim()
  if (validators === '*' || validators?.split(',').some(tag => tag.trim().replace(/^W\//u, '') === etag)) {
    return c.body(null, 304)
  }
  return c.json({ data })
}))

async function withMarketingError(
  c: MarketingContext,
  operation: () => Promise<Response>,
): Promise<Response> {
  try {
    return await operation()
  } catch (error) {
    if (error instanceof RequestBodyError) {
      return errorJson(c, error.status, error.message, { code: error.code })
    }
    if (error instanceof MarketingServiceError) {
      return errorJson(c, error.status, error.message, { code: error.code, detail: error.detail })
    }
    console.error(JSON.stringify({
      message: 'marketing route failed',
      path: c.req.path,
      error: error instanceof Error ? error.message : 'unknown',
    }))
    return errorJson(c, 500, '营销落地页服务暂时不可用', { code: 'MARKETING_INTERNAL_ERROR' })
  }
}

function requireActorId(c: MarketingContext): number {
  const actorId = c.get('userId')
  if (!actorId) throw new MarketingServiceError(403, 'PERMISSION_DENIED', '管理员身份无效')
  return actorId
}

class RequestBodyError extends Error {
  constructor(readonly status: 400 | 413, readonly code: string, message: string) {
    super(message)
  }
}

async function readBoundedJsonObject(c: MarketingContext, maxBytes: number): Promise<Record<string, unknown>> {
  const contentLength = Number(c.req.header('Content-Length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new RequestBodyError(413, 'REQUEST_BODY_TOO_LARGE', `请求体不能超过 ${maxBytes} 字节`)
  }
  const stream = c.req.raw.body
  if (!stream) throw new RequestBodyError(400, 'REQUEST_BODY_REQUIRED', '请求体不能为空')
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const result = await reader.read()
      if (result.done) break
      total += result.value.byteLength
      if (total > maxBytes) {
        await reader.cancel('request body too large')
        throw new RequestBodyError(413, 'REQUEST_BODY_TOO_LARGE', `请求体不能超过 ${maxBytes} 字节`)
      }
      chunks.push(result.value)
    }
  } finally {
    reader.releaseLock()
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder().decode(merged))
  } catch {
    throw new RequestBodyError(400, 'REQUEST_BODY_INVALID', '请求体必须是有效 JSON')
  }
  if (!isRecord(parsed)) {
    throw new RequestBodyError(400, 'REQUEST_BODY_INVALID', '请求体必须是 JSON 对象')
  }
  return parsed
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

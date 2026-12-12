import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// 使用与 API 测试相同的本地运行时，所有请求只到模拟服务。
const { Miniflare } = createRequire(new URL('../packages/api/package.json', import.meta.url))('miniflare')
const root = fileURLToPath(new URL('../packages/web/.output/server/', import.meta.url))
const modules = Object.fromEntries(readdirSync(root, { recursive: true })
  .filter(name => name.endsWith('.mjs'))
  .map(name => [name.replaceAll('\\', '/'), { type: 'esm', contents: readFileSync(join(root, name), 'utf8') }]))
const calls = []
const external = []
let upstream = 200

function respond(request) {
  const { pathname, search } = new URL(request.url)
  calls.push(pathname + search)
  if (pathname === '/api/ad-attribution') {
    return Response.json({ provider: null, resolution: 'none', publicConfig: null, expiresInSeconds: null, events: [] })
  }
  if (pathname === '/api/settings/public') return Response.json({ site_name: '本机测试' })
  if (pathname === '/api/cases/demo' || pathname === '/api/galleries/demo') {
    if (upstream !== 200) {
      return Response.json({ message: '内部响应正文' }, { status: upstream, headers: { 'retry-after': '60' } })
    }
    return Response.json({
      id: '1', title: '正常详情', slug: 'demo', tags: [], images: [], mediaAssets: [], requiredLevelRank: 0,
    })
  }
  return Response.json({ data: [], page: 1, pageSize: 32, hasMore: false })
}

const mf = new Miniflare({
  host: '127.0.0.1',
  cf: false,
  enableDevRegistry: false,
  workers: [{
    config: {
      name: 'web-test',
      compatibilityDate: '2026-05-26',
      compatibilityFlags: ['nodejs_compat'],
      manifest: { mainModule: 'index.mjs', modulesRoot: root, modules },
      env: {
        API_SERVICE: { type: 'fetcher', handler: respond },
        NUXT_PUBLIC_APP_ENV: { type: 'text', value: 'production' },
        NUXT_PUBLIC_SITE_URL: { type: 'text', value: 'https://site.invalid' },
        NUXT_PUBLIC_API_BASE_URL: { type: 'text', value: 'https://api.invalid' },
      },
    },
    dev: {
      outboundService: {
        type: 'fetcher',
        handler(req) {
          external.push(new URL(req.url).pathname)
          return new Response(null, { status: 503 })
        },
      },
    },
  }],
})

async function check(path, status, resolutions, cookie = '') {
  calls.length = external.length = 0
  upstream = status
  const response = await mf.dispatchFetch('https://site.invalid' + path, { headers: { accept: 'text/html', cookie } })
  const body = await response.text()
  assert.equal(response.status, status, path)
  assert.doesNotMatch(body, /内部响应正文/u)
  assert.deepEqual(external, [], '错误页不应回退到外部 HTTP 请求')
  assert.equal(calls.filter(p => p === '/api/ad-attribution').length, resolutions, path)
  if (status === 429 || status === 503) {
    assert.equal(response.headers.get('retry-after'), '60')
    assert.match(response.headers.get('cache-control') || '', /no-store/u)
  }
  if (status === 200 && path.endsWith('/demo')) assert.match(body, /正常详情/u)
}

try {
  await check('/', 200, 0)
  assert.ok(!calls.includes('/api/me'))
  assert.ok(calls.some(p => p.startsWith('/api/galleries?') && p.includes('includeTotal=false')))
  await check('/', 200, 1, 'mei_ad_attribution=local-context')
  await check('/?fbclid=test', 200, 1)
  await check('/missing?fbclid=test', 404, 0)
  assert.equal(calls.length, 0)
  for (const page of ['/gallery/demo', '/cases/demo']) {
    for (const status of [404, 429, 503, 200]) await check(page, status, 0)
    await check(page + '?mg_source=local', 503, 1)
  }
  console.log('首页、缺页、来源继承、详情失败与恢复验证通过')
}
finally {
  await mf.dispose()
}

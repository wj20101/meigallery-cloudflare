import { afterEach, expect, it, vi } from 'vitest'
import type { H3Event } from 'h3'

afterEach(() => vi.unstubAllGlobals())

it('网站代理按上游顺序传送二进制首块和末块', async () => {
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
  vi.stubGlobal('getRequestHeaders', () => ({}))
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { appEnv: 'production', siteUrl: 'https://example.test' } }))
  vi.stubGlobal('setResponseStatus', vi.fn())
  vi.stubGlobal('setResponseHeader', vi.fn())
  const { default: handler } = await import('../../server/api/[...]')
  let controller!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start(source) { controller = source } })
  const upstream = new Response(body, { headers: { 'content-type': 'image/jpeg' } })
  const fetch = vi.fn().mockResolvedValue(upstream)
  vi.spyOn(upstream, 'arrayBuffer').mockRejectedValue(new Error('代理提前读取了整个响应体'))
  const event = { path: '/api/media/sample/thumbnail', method: 'GET', context: { cloudflare: { env: { API_SERVICE: { fetch } } } } }
  const stream = await handler(event as unknown as H3Event)
  expect(stream).toBe(body)
  const reader = body.getReader()
  controller.enqueue(Uint8Array.of(1))
  expect((await reader.read()).value).toEqual(Uint8Array.of(1))
  controller.enqueue(Uint8Array.of(2))
  controller.close()
  expect((await reader.read()).value).toEqual(Uint8Array.of(2))
  expect((await reader.read()).done).toBe(true)
})

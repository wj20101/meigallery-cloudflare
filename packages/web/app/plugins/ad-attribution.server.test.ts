import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('广告来源 SSR 预解析插件', () => {
  const resolve = vi.fn()
  const error = { value: false }
  const matched: object[] = []
  let route: { path: string; fullPath: string; query: Record<string, unknown> } = {
    path: '/',
    fullPath: '/?fbclid=meta-click',
    query: { fbclid: 'meta-click' },
  }

  beforeEach(() => {
    vi.resetModules()
    resolve.mockReset().mockResolvedValue('meta')
    route = {
      path: '/',
      fullPath: '/?fbclid=meta-click',
      query: { fbclid: 'meta-click' },
    }
    vi.stubGlobal('defineNuxtPlugin', <T>(plugin: T) => plugin)
    error.value = false
    matched.splice(0, matched.length, {})
    vi.stubGlobal('useError', () => error)
    vi.stubGlobal('useRoute', () => ({ ...route, matched }))
    vi.stubGlobal('useAdAttribution', () => ({ resolve }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('公开首屏在服务端完成来源和 Browser 配置预解析', async () => {
    const plugin = (await import('./ad-attribution.server')).default

    await plugin({} as never)

    expect(resolve).toHaveBeenCalledOnce()
    expect(resolve).toHaveBeenCalledWith(expect.objectContaining(route))
  })

  it('即使带来源也不在错误页和未匹配路由中解析', async () => {
    const plugin = (await import('./ad-attribution.server')).default
    error.value = true
    await plugin({} as never)
    error.value = false
    matched.splice(0)
    await plugin({} as never)
    expect(resolve).not.toHaveBeenCalled()
  })

  it('后台和含敏感参数的页面不解析广告来源', async () => {
    const plugin = (await import('./ad-attribution.server')).default
    route = {
      path: '/admin/analytics',
      fullPath: '/admin/analytics?token=secret',
      query: { token: 'secret' },
    }

    await plugin({} as never)

    expect(resolve).not.toHaveBeenCalled()
  })
})

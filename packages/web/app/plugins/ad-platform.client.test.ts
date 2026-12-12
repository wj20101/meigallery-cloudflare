import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('广告平台浏览器插件', () => {
  const afterEachHandlers: Array<(to: { matched: unknown[] }) => void> = []
  const trackPageView = vi.fn()

  beforeEach(() => {
    vi.resetModules()
    afterEachHandlers.splice(0)
    trackPageView.mockReset().mockResolvedValue(undefined)

    vi.stubGlobal('defineNuxtPlugin', <T>(plugin: T) => plugin)
    vi.stubGlobal('useError', () => ({ value: null }))
    vi.stubGlobal('useRouter', () => ({
      currentRoute: { value: { matched: [{}] } },
      afterEach: (handler: typeof afterEachHandlers[number]) => afterEachHandlers.push(handler),
    }))
    vi.stubGlobal('useSiteSettings', () => { throw new Error('禁止读取 public settings 广告连接') })
    vi.stubGlobal('useTracking', () => ({ trackPageView }))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('首屏和路由变化只委托 Tracking Facade 同步当前来源 provider', async () => {
    const plugin = (await import('./ad-platform.client')).default

    await plugin({} as never)
    expect(trackPageView).toHaveBeenCalledOnce()
    expect(afterEachHandlers).toHaveLength(1)

    await afterEachHandlers[0]?.({ matched: [{}] })
    expect(trackPageView).toHaveBeenCalledTimes(2)
  })

  it('跳过错误页的水合和未知路由，正常导航后恢复', async () => {
    vi.stubGlobal('useError', () => ({ value: { statusCode: 503 } }))
    const plugin = (await import('./ad-platform.client')).default
    await plugin({} as never)
    afterEachHandlers[0]?.({ matched: [] })
    expect(trackPageView).not.toHaveBeenCalled()
    afterEachHandlers[0]?.({ matched: [{}] })
    expect(trackPageView).toHaveBeenCalledOnce()
  })
})

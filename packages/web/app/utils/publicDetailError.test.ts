import { describe, expect, it } from 'vitest'
import { publicDetailError } from './publicDetailError'

describe('公开详情错误状态', () => {
  it.each([401, 403, 404, 429, 500, 502, 503, 504])('保留 %s，隐藏上游信息', (statusCode) => {
    const result = publicDetailError({ statusCode, retryAfter: '60', message: '上游明细' }, '内容不存在')
    expect(result.statusCode).toBe(statusCode)
    expect(result.message === '内容不存在').toBe(statusCode === 404)
    expect(result.message).not.toContain('上游明细')
    expect(result.retryAfter).toBe([429, 503].includes(statusCode) ? '60' : undefined)
  })

  it('网络异常、无效状态和重试提示都不能伪造缺页', () => {
    for (const error of [new Error(), null, { status: 200 }, { statusCode: 999 }]) {
      expect(publicDetailError(error, '缺页').statusCode).toBe(502)
    }
    expect(publicDetailError({ status: 503, retryAfter: '错误' }, '缺页').retryAfter).toBeUndefined()
    const date = 'Wed, 21 Oct 2026 07:28:00 GMT'
    const response = new Response(null, { status: 429, headers: { 'Retry-After': date } })
    expect(publicDetailError({ response }, '缺页')).toMatchObject({ statusCode: 429, retryAfter: date })
  })
})

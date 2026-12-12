import { setResponseHeader } from 'h3'
import { publicDetailError } from '~/utils/publicDetailError'

export function usePublicDetail<T extends object>(key: string, fetchDetail: () => Promise<T>, missingMessage: string) {
  const event = import.meta.server ? useRequestEvent() : undefined
  return useAsyncData(key, async () => {
    try {
      const detail = await fetchDetail()
      if (!detail || typeof detail !== 'object' || Array.isArray(detail)) throw new Error('详情响应无效')
      return detail
    }
    catch (error) {
      const { statusCode, message, retryAfter } = publicDetailError(error, missingMessage)
      if (event) {
        setResponseHeader(event, 'cache-control', 'no-store')
        // Retry-After 同时允许秒数和 HTTP 日期，h3 的简写只声明了数字。
        if (retryAfter) event.node.res.setHeader('Retry-After', retryAfter)
      }
      throw createError({ statusCode, message, fatal: true })
    }
  })
}

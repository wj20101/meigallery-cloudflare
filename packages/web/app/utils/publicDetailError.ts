/** 只传递状态和重试提示，公开错误页不展示内部响应体或请求地址。 */
export function publicDetailError(cause: unknown, missingMessage: string) {
  const error = cause as { statusCode?: number; status?: number; retryAfter?: string; response?: Response } | null
  const status = error?.statusCode ?? error?.status ?? error?.response?.status
  const statusCode = status && Number.isInteger(status) && status >= 400 && status <= 599 ? status : 502
  const message = statusCode === 404
    ? missingMessage
    : statusCode === 429
      ? '请求过于频繁，请稍后再试'
      : '暂时无法加载内容，请稍后再试'
  const delay = error?.retryAfter ?? error?.response?.headers?.get('retry-after')
  const retryAfter = (statusCode === 429 || statusCode === 503) && delay
    && (/^\d+$/.test(delay) || new Date(delay).toUTCString() === delay && Number.isFinite(Date.parse(delay)))
    ? delay : undefined
  return { statusCode, message, retryAfter }
}

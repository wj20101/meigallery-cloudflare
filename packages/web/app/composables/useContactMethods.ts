import type { ContactMethod } from '@meigallery/shared'

export function useContactMethods() {
  const { api } = useApi()
  return useAsyncData('public-contact-methods', async () => {
    const { data } = await api<{ data: ContactMethod[] }>('/api/contact-methods')
    return data
  }, { default: (): ContactMethod[] => [], dedupe: 'defer' })
}

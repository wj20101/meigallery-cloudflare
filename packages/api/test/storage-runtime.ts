import { Miniflare } from 'miniflare'

// 每个实例只注册用到的存储绑定，使用独立临时资源，避免读写本机开发库。
export function createStorageRuntime(binding: 'DB' | 'R2', compatibilityDate = '2026-05-26') {
  const id = crypto.randomUUID()
  return new Miniflare({
    host: '127.0.0.1',
    cf: false,
    enableDevRegistry: false,
    workers: [{
      config: {
        name: 'storage-test',
        compatibilityDate,
        manifest: {
          mainModule: 'index.mjs',
          modules: { 'index.mjs': { type: 'esm', contents: 'export default {}' } },
        },
        env: binding === 'DB'
          ? { DB: { type: 'd1', id } }
          : { R2: { type: 'r2', name: id } },
      },
    }],
  })
}

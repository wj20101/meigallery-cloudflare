import { readFileSync } from 'node:fs'
import { Hono } from 'hono'
import type { Miniflare } from 'miniflare'
import { createStorageRuntime } from '../../test/storage-runtime'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { Bindings, Variables } from '../index'
import { galleryRoutes } from './galleries'

let runtime: Miniflare
let db: D1Database
const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()
app.use('*', async (c, next) => {
  c.set('userId', 12)
  await next()
})
app.route('/api/galleries', galleryRoutes)
app.onError((_error, c) => c.body(null, 500))

beforeAll(async () => {
  runtime = createStorageRuntime('DB')
  db = (await runtime.getBindings<{ DB: D1Database }>()).DB
  await db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY); INSERT INTO users VALUES (12); CREATE TABLE galleries (id TEXT PRIMARY KEY, status TEXT)")
  const migration = readFileSync(new URL('../../migrations/0013_gallery_interactions.sql', import.meta.url), 'utf8')
  await db.exec(migration.replace(/--[^\n]*/g, '').replace(/\s+/g, ' '))
})
afterAll(async () => { await runtime?.dispose() })
beforeEach(async () => {
  await db.exec("DELETE FROM gallery_likes; DELETE FROM galleries; INSERT INTO galleries VALUES ('sample', 'published', 80), ('draft', 'draft', 0)")
})

function request(method: 'POST' | 'DELETE', gallery = 'sample') {
  return app.request(`/api/galleries/${gallery}/like`, { method }, { DB: db } as Bindings)
}

describe('图库点赞的 D1 事务', () => {
  it('并发重复请求只变更一次且保留初始人气基线', async () => {
    for (const method of ['POST', 'DELETE'] as const) {
      const responses = await Promise.all([request(method), request(method)])
      for (const response of responses) {
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ likeCount: method === 'POST' ? 81 : 80, likedByMe: method === 'POST' })
      }
    }
    expect((await request('POST', 'draft')).status).toBe(404)
    expect((await request('DELETE', 'missing')).status).toBe(404)
    expect(await db.prepare('SELECT COUNT(*) FROM gallery_likes').first('COUNT(*)')).toBe(0)
  })

  it.each(['POST', 'DELETE'] as const)('%s 的计数写入失败会回滚关系，重试后正确', async (method) => {
    if (method === 'DELETE') await request('POST')
    await db.prepare("CREATE TRIGGER fail_counter BEFORE UPDATE OF like_count ON galleries BEGIN SELECT RAISE(ABORT, '模拟写入中断'); END").run()
    try {
      expect((await request(method)).status).toBe(500)
      expect(await db.prepare('SELECT COUNT(*) AS n FROM gallery_likes').first('n')).toBe(method === 'POST' ? 0 : 1)
    } finally {
      await db.prepare('DROP TRIGGER fail_counter').run()
    }
    expect(await (await request(method)).json()).toEqual({ likeCount: method === 'POST' ? 81 : 80, likedByMe: method === 'POST' })
  })

  it('取消历史关系时计数最低为零', async () => {
    await request('POST')
    await db.prepare("UPDATE galleries SET like_count = 0 WHERE id = 'sample'").run()
    expect(await (await request('DELETE')).json()).toEqual({ likeCount: 0, likedByMe: false })
  })
})

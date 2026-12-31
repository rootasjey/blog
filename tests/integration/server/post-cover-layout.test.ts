import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as h3 from 'h3'
import * as schema from '../../../server/db/schema'
import { createTestDbSeeded, type TestDb } from '../helpers/db'
import { callHandler } from '../helpers/handler'

let database: TestDb
vi.mock('hub:db', () => ({
  schema,
  get db() { return database.db },
}))

const src = '/posts/3/cover/original.jpg'
const layout = { format: 'portrait', wide: true, x: 27.5, y: 100 }

beforeEach(() => {
  database = createTestDbSeeded()
  database.sqlite.prepare('UPDATE posts SET image_src = ?, image_ext = ? WHERE id = 3').run(src, 'jpg')
  Object.assign(globalThis, {
    defineEventHandler: h3.defineEventHandler,
    readBody: h3.readBody,
    getRouterParam: h3.getRouterParam,
    createError: h3.createError,
    requireUserSession: vi.fn().mockResolvedValue({ user: { id: 1, role: 'admin' } }),
  })
})

afterEach(() => {
  database.sqlite.close()
})

async function save(body: unknown) {
  const { default: handler } = await import('../../../server/api/posts/[identifier]/cover/layout.put')
  return callHandler(handler, { method: 'PUT', params: { identifier: 'draft-post' }, body })
}

describe('post cover layout', () => {
  it('round-trips the crop through the migrated database and public post mapping', async () => {
    const { convertApiToPost, getPostByIdentifier } = await import('../../../server/utils/post')
    await save({ src, layout })
    const post = await getPostByIdentifier(database.db, 3)
    expect(convertApiToPost(post).image).toMatchObject({ src, layout })
    expect((await getPostByIdentifier(database.db, 2)).image_layout).toBeNull()
  })

  it('does not save against a replaced cover', async () => {
    await expect(save({ src: '/old.jpg', layout })).rejects.toMatchObject({ statusCode: 409 })
  })

  it('keeps video playback independent from image framing', async () => {
    database.sqlite.exec("UPDATE posts SET image_ext = 'mp4' WHERE id = 3")
    await expect(save({ src, layout })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('requires edit permission', async () => {
    database.sqlite.exec("UPDATE users SET access_role = 'reader' WHERE id = 1")
    await expect(save({ src, layout })).rejects.toMatchObject({ statusCode: 403 })
  })

  it.each([{ x: -1 }, { y: 101 }, { format: 'other' }, { wide: 1 }])('rejects invalid layout %o', async invalid => {
    await expect(save({ src, layout: { ...layout, ...invalid } })).rejects.toMatchObject({ statusCode: 400 })
  })
})

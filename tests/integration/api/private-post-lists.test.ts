import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as h3 from 'h3'
import { createTestDbSeeded, type TestDb } from '../helpers/db'
import { callHandler } from '../helpers/handler'

const state = vi.hoisted(() => ({ current: null as TestDb | null }))
vi.mock('hub:db', async () => ({
  schema: await import('../../../server/db/schema'),
  db: new Proxy({}, {
    get(_target, property) {
      const db = state.current!.db as any
      const value = db[property]
      return typeof value === 'function' ? value.bind(db) : value
    },
  }),
}))

Object.assign(globalThis, {
  defineEventHandler: h3.defineEventHandler,
  getQuery: h3.getQuery,
  requireUserSession: vi.fn(),
})

const { default: draftsHandler } = await import('../../../server/api/posts/drafts.get')
const { default: archivedHandler } = await import('../../../server/api/posts/archived.get')

beforeEach(() => {
  state.current = createTestDbSeeded()
  vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { id: 1, name: 'Admin' } } as any)
})

describe.each([
  { status: 'draft', handler: draftsHandler },
  { status: 'archived', handler: archivedHandler },
])('$status list', ({ status, handler }) => {
  it('paginates without hiding older posts, with stable order and user isolation', async () => {
    const db = state.current!.sqlite
    db.exec("INSERT INTO users (id, email, name, password, role, slug) VALUES (2, 'other@test.com', 'Other', 'unused', 'user', 'other')")
    const insert = db.prepare('INSERT INTO posts (name, slug, status, user_id, language, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    for (let i = 1; i <= 30; i++) insert.run(`Fixture ${i}`, `fixture-${i}`, status, 1, 'fr', '2026-01-01')
    insert.run('Other user post', 'other-user-post', status, 2, 'fr', '2026-01-01')

    const first = await callHandler(handler, { query: { page: '1' } }) as any[]
    const second = await callHandler(handler, { query: { page: '2' } }) as any[]
    const combined = [...first, ...second]
    expect(first).toHaveLength(25)
    expect(combined.some(post => post.name === 'Fixture 1')).toBe(true)
    expect(combined.some(post => post.name === 'Other user post')).toBe(false)
    expect(new Set(combined.map(post => post.id)).size).toBe(combined.length)

    const oldestId = db.prepare('SELECT id FROM posts WHERE slug = ?').get('fixture-1') as { id: number }
    db.prepare('INSERT INTO post_tags (post_id, tag_id) VALUES (?, 1)').run(oldestId.id)
    const filtered = await callHandler(handler, { query: { tag: 'vue' } }) as any[]
    expect(filtered.map(post => post.name)).toEqual(['Fixture 1'])
  })

  it('rejects anonymous access', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValueOnce(h3.createError({ statusCode: 401 }))
    await expect(callHandler(handler)).rejects.toMatchObject({ statusCode: 401 })
  })
})

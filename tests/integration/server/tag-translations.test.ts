import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as h3 from 'h3'
import * as schema from '../../../server/db/schema'
import { createTestDbSeeded, type TestDb } from '../helpers/db'
import { callHandler, createHandlerEvent } from '../helpers/handler'

let database: TestDb
vi.mock('hub:db', () => ({
  schema,
  get db() { return database.db },
}))


beforeEach(() => {
  database = createTestDbSeeded()
  Object.assign(globalThis, {
    defineEventHandler: h3.defineEventHandler,
    readBody: h3.readBody,
    getRouterParam: h3.getRouterParam,
    createError: h3.createError,
    setUserSession: vi.fn(),
    requireUserSession: vi.fn().mockResolvedValue({ user: { id: 1, role: 'admin' } }),
  })
})

afterEach(() => {
  database.sqlite.close()
})

async function create() {
  const { default: handler } = await import('../../../server/api/tags/index.post')
  return callHandler(handler, { method: 'POST', body: { title_en: 'Board games', title_it: 'Giochi da tavolo' } })
}

async function patch(id: number, source = 'Board games') {
  const { default: handler } = await import('../../../server/api/tags/[id].patch')
  const body = { target: 'fr', title: { source, previous: '', value: 'Jeux de société' } }
  return callHandler(handler, { method: 'PATCH', params: { id: String(id) }, body })
}

describe('tag translations', () => {
  it('creates a slug without copying English into missing fields', async () => {
    const tag = await create()
    expect(tag).toMatchObject({ name: 'board-games', title_fr: '', title_es: '', title_de: '', title_it: 'Giochi da tavolo' })
    await expect(create()).rejects.toMatchObject({ statusCode: 409 })
    await expect(patch(tag.id, 'Old title')).rejects.toMatchObject({ statusCode: 409 })
    expect(await patch(tag.id)).toMatchObject({ title_fr: 'Jeux de société', title_it: tag.title_it })
    await expect(patch(tag.id)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('preserves the identifier and omitted translations when editing', async () => {
    const tag = await create()
    const { default: handler } = await import('../../../server/api/tags/[id].put')
    const body = { name: tag.name, title_en: 'Tabletop games', title_es: 'Juegos de mesa' }
    const updated = await callHandler(handler, { method: 'PUT', params: { id: String(tag.id) }, body })
    expect(updated).toMatchObject({ ...body, title_it: tag.title_it })
  })

  it('reuses legacy names regardless of case and spaces', async () => {
    database.sqlite.exec("INSERT INTO tags (name) VALUES ('Board Games')")
    await expect(create()).rejects.toMatchObject({ statusCode: 409 })
  })

  it('previews a suggestion without writing it', async () => {
    const tag = await create()
    const { default: handler } = await import('../../../server/api/tags/translate.post')
    const event = createHandlerEvent({ method: 'POST', body: { target: 'fr', title: tag.title_en } })
    const run = vi.fn().mockResolvedValue({ translated_text: 'Jeux' })
    event.context.cloudflare = { env: { AI: { run } } }
    expect(await handler(event)).toEqual({ title_fr: 'Jeux' })
    expect(run).toHaveBeenCalledWith(expect.any(String), {
      source_lang: 'en', target_lang: 'fr', text: 'Board games',
    }, expect.anything())
    expect(await patch(tag.id)).toMatchObject({ title_fr: 'Jeux de société' })
  })

  it('requires admin access for generation and approval', async () => {
    const { default: handler } = await import('../../../server/api/tags/translate.post')
    database.sqlite.exec("UPDATE users SET access_role = 'reader' WHERE id = 1")
    await expect(callHandler(handler)).rejects.toMatchObject({ statusCode: 403 })
    await expect(patch(1)).rejects.toMatchObject({ statusCode: 403 })
  })
})

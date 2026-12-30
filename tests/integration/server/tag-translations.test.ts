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

function backgroundEvent(body: Record<string, string>, run: ReturnType<typeof vi.fn>) {
  const event = createHandlerEvent({ method: 'POST', body })
  const jobs: Promise<unknown>[] = []
  event.waitUntil = promise => { jobs.push(promise) }
  event.context.cloudflare = { env: { AI: { run } } }
  return { event, jobs }
}

describe('automatic tag translation', () => {
  it('returns immediately and protects concurrent edits to both sources and translations', async () => {
    const { default: handler } = await import('../../../server/api/tags/index.post')
    let finish!: () => void
    const pause = new Promise<void>(resolve => { finish = resolve })
    const run = vi.fn(async (_model, input) => {
      await pause
      return { translated_text: input.target_lang + ' ' + input.text }
    })
    const { event, jobs } = backgroundEvent({
      title_en: 'Politics', title_it: 'Politica', description_en: 'Government',
    }, run)
    const tag = await handler(event)
    expect(tag?.title_fr).toBe('')
    expect(jobs).toHaveLength(7)
    database.sqlite.prepare("UPDATE tags SET title_fr='Politique', description_en='New' WHERE id=?").run(tag!.id)
    finish()
    await Promise.all(jobs)
    expect(database.sqlite.prepare('SELECT * FROM tags WHERE id=?').get(tag!.id)).toMatchObject({
      name: 'politics', title_fr: 'Politique', title_it: 'Politica', title_de: 'de Politics',
      title_es: 'es Politics', description_fr: '', description_it: '', description_en: 'New',
    })
    expect(run).toHaveBeenCalledTimes(7)
  })

  it('retries failed fields independently and keeps the remaining translations', async () => {
    const { default: handler } = await import('../../../server/api/tags/index.post')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let attempts = 0
    const run = vi.fn(async (_model, input) => {
      if (input.target_lang === 'it' && !attempts++) throw new Error('timeout')
      if (input.target_lang === 'es') return { translated_text: ' ' }
      return { translated_text: input.target_lang }
    })
    const { event, jobs } = backgroundEvent({ name: 'Politics' }, run)
    await handler(event)
    await Promise.all(jobs)
    expect(run).toHaveBeenCalledTimes(6)
    expect(database.sqlite.prepare("SELECT * FROM tags WHERE name='politics'").get()).toMatchObject({
      title_it: 'it', title_de: 'de', title_fr: 'fr', title_es: '',
    })
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })

  it('translates new article tags once and skips existing ones', async () => {
    const { upsertPostTags } = await import('../../../server/utils/tags')
    const run = vi.fn(async (_model, input) => ({ translated_text: input.target_lang + ' ' + input.text }))
    const { event, jobs } = backgroundEvent({}, run)
    const tags = [{ name: 'Politics', description: 'Government' }]
    await upsertPostTags(database.db, 3, tags, event)
    await upsertPostTags(database.db, 3, tags, event)
    await Promise.all(jobs)
    expect(run).toHaveBeenCalledTimes(8)
    expect(database.sqlite.prepare("SELECT * FROM tags WHERE name='politics'").get()).toMatchObject({
      title_it: 'it Politics', description_es: 'es Government',
    })
  })
})

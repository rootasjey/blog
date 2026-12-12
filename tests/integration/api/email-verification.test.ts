import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as h3 from 'h3'
import { eq } from 'drizzle-orm'
import { createHandlerEvent } from '../helpers/handler'
import { createTestDbSeeded } from '../helpers/db'
import type { TestDb } from '../helpers/db'

const state = vi.hoisted(() => {
  let testDb: TestDb | null = null
  return {
    db: () => testDb?.db ?? null,
    init: (value: TestDb) => { testDb = value },
  }
})

vi.mock('hub:db', async () => {
  const schema = await import('../../../server/db/schema')
  return {
    schema,
    db: new Proxy({} as any, {
      get(_, property) {
        const currentDb = state.db()
        const value = (currentDb as any)?.[property]
        return typeof value === 'function' ? value.bind(currentDb) : value
      },
    }),
  }
})

let testDb: TestDb
const admin = { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin' }
Object.assign(globalThis, {
  defineEventHandler: h3.defineEventHandler,
  readBody: h3.readBody,
  readValidatedBody: h3.readValidatedBody,
  getRouterParam: h3.getRouterParam,
  eventHandler: h3.eventHandler,
  createError: h3.createError,
  requireAdminSession: vi.fn().mockResolvedValue({ user: admin }),
  requireCurrentUserSession: vi.fn().mockResolvedValue({ user: admin }),
  requireUserSession: vi.fn().mockResolvedValue({ user: admin }),
  getPostByIdentifier: vi.fn().mockResolvedValue({ id: 1, user_id: 1 }),
})

beforeEach(() => {
  testDb = createTestDbSeeded()
  testDb.sqlite.exec(`INSERT INTO users (id, email, name, password, role, access_role, slug)
    VALUES (2, 'writer@test.com', 'Writer', 'hashed_pw', 'user', 'reader', 'writer')`)
  state.init(testDb)
  vi.clearAllMocks()
  vi.mocked(globalThis.requireAdminSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.getPostByIdentifier).mockResolvedValue({ id: 1, user_id: 1 } as any)
})

async function tokenHash(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('')
}

describe('email verification token consumption', () => {
  it('verifies a matching address once and rejects reuse', async () => {
    const token = 'a'.repeat(64)
    await testDb.db.insert(testDb.schema.email_verification_tokens).values({
      user_id: 2,
      email: 'writer@test.com',
      token_hash: await tokenHash(token),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }).run()

    const { consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
    expect(await consumeEmailVerificationToken(token)).toBe('verified')
    expect(await consumeEmailVerificationToken(token)).toBe('used')
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email_verified).toBe(true)
  })

  it('reports expired tokens and refuses tokens for an old address', async () => {
    const expiredToken = 'b'.repeat(64)
    const changedAddressToken = 'c'.repeat(64)
    await testDb.db.insert(testDb.schema.email_verification_tokens).values([
      { user_id: 2, email: 'writer@test.com', token_hash: await tokenHash(expiredToken), expires_at: new Date(Date.now() - 1000).toISOString() },
      { user_id: 2, email: 'writer@test.com', token_hash: await tokenHash(changedAddressToken), expires_at: new Date(Date.now() + 60_000).toISOString() },
    ]).run()
    await testDb.db.update(testDb.schema.users).set({ email: 'changed@test.com', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()

    const { consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
    expect(await consumeEmailVerificationToken(expiredToken)).toBe('expired')
    expect(await consumeEmailVerificationToken(changedAddressToken)).toBe('invalid')
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email_verified).toBe(false)
  })
})

describe('editorial access gates', () => {
  it('does not accept email_verified from a profile update', async () => {
    const { default: handler } = await import('../../../server/api/user/profile.put')
    const event = createHandlerEvent({ method: 'PUT', body: { email_verified: true } })
    await expect(handler(event)).rejects.toMatchObject({ statusCode: 400 })
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email_verified).toBe(false)
  })

  it('blocks new role grants but keeps a legacy privileged role unchanged', async () => {
    const { default: handler } = await import('../../../server/api/admin/users/[id].put')
    const deniedEvent = createHandlerEvent({ method: 'PUT', body: { role: 'writer' }, params: { id: '2' } })
    await expect(handler(deniedEvent)).rejects.toMatchObject({ statusCode: 409 })

    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    const legacyEvent = createHandlerEvent({ method: 'PUT', body: { role: 'editor' }, params: { id: '2' } })
    await expect(handler(legacyEvent)).rejects.toMatchObject({ statusCode: 409 })
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.access_role).toBe('writer')
  })

  it('requires a verified email before assigning a collaborator', async () => {
    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
    const { default: handler } = await import('../../../server/api/posts/[identifier]/collaborators/index.put')
    const event = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: true, canPublish: false }, params: { identifier: '1' } })
    await expect(handler(event)).rejects.toMatchObject({ statusCode: 409 })
  })
})

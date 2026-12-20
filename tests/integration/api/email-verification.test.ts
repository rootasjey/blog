import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as h3 from 'h3'
import { and, eq } from 'drizzle-orm'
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
  setHeader: h3.setHeader,
  setResponseHeader: h3.setResponseHeader,
  setResponseStatus: h3.setResponseStatus,
  createError: h3.createError,
  requireAdminSession: vi.fn().mockResolvedValue({ user: admin }),
  requireCurrentUserSession: vi.fn().mockResolvedValue({ user: admin }),
  requireUserSession: vi.fn().mockResolvedValue({ user: admin }),
  replaceUserSession: vi.fn().mockResolvedValue(undefined),
  apiSuccess: vi.fn((_event: any, data: any) => ({ data })),
  apiError: vi.fn((_event: any, statusCode: number, code: string, message: string) => ({ error: { code, message }, statusCode })),
  getPostByIdentifier: vi.fn().mockResolvedValue({ id: 1, user_id: 1 }),
})

beforeEach(() => {
  testDb = createTestDbSeeded()
  testDb.sqlite.exec(`INSERT INTO users (id, email, name, password, role, access_role, slug)
    VALUES (2, 'writer@test.com', 'Writer', 'hashed_pw', 'user', 'reader', 'writer')`)
  const originalPrepare = testDb.sqlite.prepare.bind(testDb.sqlite)
  testDb.sqlite.prepare = ((query: string) => {
    const statement = originalPrepare(query)
    const originalRun = statement.run.bind(statement)
    statement.run = (...parameters: any[]) => {
      const result = originalRun(...parameters)
      return result && typeof result.changes === 'number'
        ? { ...result, rowsAffected: result.changes, meta: { changes: result.changes } }
        : result
    }
    return statement
  }) as any
  state.init(testDb)
  vi.clearAllMocks()
  vi.mocked(globalThis.requireAdminSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: admin } as any)
  vi.mocked(globalThis.replaceUserSession).mockResolvedValue(undefined)
  vi.mocked(globalThis.getPostByIdentifier).mockResolvedValue({ id: 1, user_id: 1 } as any)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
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
    ]).run()
    const { consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
    expect(await consumeEmailVerificationToken(expiredToken)).toBe('expired')
    await testDb.db.update(testDb.schema.users).set({ email: 'changed@test.com', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    await testDb.db.insert(testDb.schema.email_verification_tokens).values({
      user_id: 2,
      email: 'writer@test.com',
      token_hash: await tokenHash(changedAddressToken),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }).run()

    expect(await consumeEmailVerificationToken(changedAddressToken)).toBe('invalid')
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email_verified).toBe(false)
  })

  it('installs the address-change trigger on databases that already applied migration 024', async () => {
    const token = 'e'.repeat(64)
    testDb.sqlite.exec('DROP TRIGGER invalidate_email_verification_tokens_on_address_change')
    await testDb.db.insert(testDb.schema.email_verification_tokens).values({
      user_id: 2,
      email: 'writer@test.com',
      token_hash: await tokenHash(token),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }).run()

    const upgradeMigration = readFileSync(resolve(process.cwd(), 'server/db/migrations/025_email_verification_tokens.sql'), 'utf8')
    testDb.sqlite.exec(upgradeMigration)
    testDb.sqlite.exec(upgradeMigration)
    await testDb.db.update(testDb.schema.users).set({ email: 'changed@test.com' }).where(eq(testDb.schema.users.id, 2)).run()
    await testDb.db.update(testDb.schema.users).set({ email: 'writer@test.com' }).where(eq(testDb.schema.users.id, 2)).run()

    const { consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
    expect(await consumeEmailVerificationToken(token)).toBe('invalid')
    expect(await testDb.db.select().from(testDb.schema.email_verification_tokens)).toHaveLength(0)
  })

  it('does not confirm an address changed away and back after token consumption', async () => {
    const token = 'f'.repeat(64)
    await testDb.db.insert(testDb.schema.email_verification_tokens).values({
      user_id: 2,
      email: 'writer@test.com',
      token_hash: await tokenHash(token),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }).run()

    const originalUpdate = testDb.db.update.bind(testDb.db)
    let addressChanged = false
    testDb.db.update = ((table: any) => {
      const wrap = (query: any): any => new Proxy(query, {
        get(target, property) {
          const value = Reflect.get(target, property, target)
          if (typeof value !== 'function') return value
          return (...args: any[]) => {
            const result = value.apply(target, args)
            if (property === 'returning' && table === testDb.schema.email_verification_tokens && !addressChanged) {
              return Promise.resolve(result).then(async (rows) => {
                addressChanged = true
                await originalUpdate(testDb.schema.users)
                  .set({ email: 'changed@test.com', email_verified: false })
                  .where(eq(testDb.schema.users.id, 2))
                  .run()
                await originalUpdate(testDb.schema.users)
                  .set({ email: 'writer@test.com', email_verified: false })
                  .where(eq(testDb.schema.users.id, 2))
                  .run()
                return rows
              })
            }
            return result && typeof result === 'object'
              && (typeof result.set === 'function' || typeof result.where === 'function')
              ? wrap(result)
              : result
          }
        },
      })
      return wrap(originalUpdate(table))
    }) as any

    try {
      const { consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
      await consumeEmailVerificationToken(token)
    } finally {
      testDb.db.update = originalUpdate
    }

    expect(addressChanged).toBe(true)
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email).toBe('writer@test.com')
    expect(writer?.email_verified).toBe(false)
    expect(await testDb.db.select().from(testDb.schema.email_verification_tokens)).toHaveLength(0)
  })
})

describe('verification email delivery', () => {
  it('sends through the Cloudflare Email binding and resend invalidates the earlier link', async () => {
    vi.stubEnv('EMAIL_FROM', 'verified@example.test')
    const send = vi.fn().mockResolvedValue({ messageId: 'email-1' })
    vi.stubGlobal('__env__', { EMAIL: { send }, EMAIL_FROM: 'dashboard@example.test' })
    const { sendEmailVerification, consumeEmailVerificationToken } = await import('../../../server/utils/emailVerification')
    const event = createHandlerEvent({ method: 'POST' })

    await sendEmailVerification(event, { id: 2, email: 'writer@test.com', name: 'Writer' }, 'fr')
    const firstMessage = send.mock.calls[0][0]
    const firstToken = firstMessage.html.match(/token=([a-f0-9]{64})/)?.[1]
    expect(firstMessage).toMatchObject({
      from: 'dashboard@example.test',
      to: 'writer@test.com',
      subject: 'Confirmez votre adresse email',
    })
    expect(firstMessage.text).toContain('Confirmer mon adresse: http://localhost:3000/fr/verify-email?token=')
    expect(firstToken).toBeDefined()

    await sendEmailVerification(event, { id: 2, email: 'writer@test.com', name: 'Writer' }, 'fr')
    const secondMessage = send.mock.calls[1][0]
    const secondToken = secondMessage.html.match(/token=([a-f0-9]{64})/)?.[1]
    expect(send).toHaveBeenCalledTimes(2)
    expect(secondToken).toBeDefined()
    expect(secondToken).not.toBe(firstToken)
    expect(await consumeEmailVerificationToken(firstToken!)).toBe('invalid')
    expect(await consumeEmailVerificationToken(secondToken!)).toBe('verified')
  })

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('falls back to local EMAIL_FROM when the Worker value is %s', async (_case, workerFrom) => {
    vi.stubEnv('EMAIL_FROM', 'verified@example.test')
    const send = vi.fn().mockResolvedValue({ messageId: 'email-1' })
    vi.stubGlobal('__env__', {
      EMAIL: { send },
      ...(workerFrom === undefined ? {} : { EMAIL_FROM: workerFrom }),
    })
    const { sendEmailVerification } = await import('../../../server/utils/emailVerification')
    const event = createHandlerEvent({ method: 'POST' })

    await sendEmailVerification(event, { id: 2, email: 'writer@test.com', name: 'Writer' })

    expect(send.mock.calls[0][0].from).toBe('verified@example.test')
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

  it('blocks promotions but allows unverified accounts to be demoted', async () => {
    const { default: handler } = await import('../../../server/api/admin/users/[id].put')
    const deniedEvent = createHandlerEvent({ method: 'PUT', body: { role: 'writer' }, params: { id: '2' } })
    await expect(handler(deniedEvent)).rejects.toMatchObject({ statusCode: 409 })

    await testDb.db.update(testDb.schema.users).set({ access_role: 'admin', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    const demotionEvent = createHandlerEvent({ method: 'PUT', body: { role: 'writer' }, params: { id: '2' } })
    await expect(handler(demotionEvent)).resolves.toMatchObject({ success: true })
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.access_role).toBe('writer')
    const lastAdminEvent = createHandlerEvent({ method: 'PUT', body: { role: 'reader' }, params: { id: '1' } })
    await expect(handler(lastAdminEvent)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('requires verification for a new collaborator and for new permissions', async () => {
    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
    const { default: handler } = await import('../../../server/api/posts/[identifier]/collaborators/index.put')
    const newAssignment = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: true, canPublish: false }, params: { identifier: '1' } })
    await expect(handler(newAssignment)).rejects.toMatchObject({ statusCode: 409 })

    await testDb.db.insert(testDb.schema.post_collaborators).values({ post_id: 1, user_id: 2, invited_by: 1, can_edit: false, can_publish: false }).run()
    const permissionGrant = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: true, canPublish: false }, params: { identifier: '1' } })
    await expect(handler(permissionGrant)).rejects.toMatchObject({ statusCode: 409 })
  })

  it('creates a new collaborator when the email is verified', async () => {
    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: true }).where(eq(testDb.schema.users.id, 2)).run()
    vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
    const { default: handler } = await import('../../../server/api/posts/[identifier]/collaborators/index.put')
    const event = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: true, canPublish: false }, params: { identifier: '1' } })
    await expect(handler(event)).resolves.toMatchObject({ success: true })
    const collaborator = await testDb.db.query.post_collaborators.findFirst()
    expect(collaborator?.user_id).toBe(2)
    expect(collaborator?.can_edit).toBe(true)
  })

  it('allows an unverified existing collaborator permission reduction', async () => {
    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    await testDb.db.insert(testDb.schema.post_collaborators).values({ post_id: 1, user_id: 2, invited_by: 1, can_edit: true, can_publish: true }).run()
    vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
    const { default: handler } = await import('../../../server/api/posts/[identifier]/collaborators/index.put')
    const reducePermissions = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: false, canPublish: false }, params: { identifier: '1' } })
    await expect(handler(reducePermissions)).resolves.toMatchObject({ success: true })
    const collaborator = await testDb.db.query.post_collaborators.findFirst()
    expect(collaborator?.can_edit).toBe(false)
    expect(collaborator?.can_publish).toBe(false)
  })

  it('does not restore a permission lost to a concurrent reduction', async () => {
    await testDb.db.update(testDb.schema.users).set({ access_role: 'writer', email_verified: false }).where(eq(testDb.schema.users.id, 2)).run()
    await testDb.db.insert(testDb.schema.post_collaborators).values({ post_id: 1, user_id: 2, invited_by: 1, can_edit: true, can_publish: false }).run()
    vi.mocked(globalThis.requireCurrentUserSession).mockResolvedValue({ user: admin } as any)
    const collaboratorQueries = testDb.db.query.post_collaborators
    const originalFindFirst = collaboratorQueries.findFirst.bind(collaboratorQueries)
    let updateInterleaved = false
    collaboratorQueries.findFirst = async (...args: any[]) => {
      const current = await originalFindFirst(...args)
      if (!updateInterleaved) {
        updateInterleaved = true
        await testDb.db.update(testDb.schema.post_collaborators)
          .set({ can_edit: false })
          .where(and(
            eq(testDb.schema.post_collaborators.post_id, 1),
            eq(testDb.schema.post_collaborators.user_id, 2),
          ))
          .run()
      }
      return current
    }

    try {
      const { default: handler } = await import('../../../server/api/posts/[identifier]/collaborators/index.put')
      const staleUpdate = createHandlerEvent({ method: 'PUT', path: '/api/posts/1/collaborators', body: { userId: 2, canEdit: true, canPublish: false }, params: { identifier: '1' } })
      await expect(handler(staleUpdate)).rejects.toMatchObject({ statusCode: 409 })
    } finally {
      collaboratorQueries.findFirst = originalFindFirst
    }

    const collaborator = await testDb.db.query.post_collaborators.findFirst()
    expect(collaborator?.can_edit).toBe(false)
    expect(collaborator?.can_publish).toBe(false)
  })

  it.each([
    ['standard', '../../../server/api/user/profile.put'],
    ['v1', '../../../server/api/v1/user/profile.put'],
  ])('resets verification on a stale-session email change through the %s profile API', async (_label, modulePath) => {
    await testDb.db.update(testDb.schema.users).set({ email: 'new@test.com', email_verified: true }).where(eq(testDb.schema.users.id, 2)).run()
    await testDb.db.insert(testDb.schema.email_verification_tokens).values({
      user_id: 2,
      email: 'new@test.com',
      token_hash: await tokenHash('d'.repeat(64)),
      expires_at: new Date(Date.now() + 60_000).toISOString(),
    }).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...admin, id: 2, email: 'writer@test.com' } } as any)
    const { default: handler } = await import(modulePath)
    const event = createHandlerEvent({ method: 'PUT', path: '/api/user/profile', body: { email: 'writer@test.com' } })
    const result = await handler(event)
    if (_label === 'v1') expect(result).toHaveProperty('data')
    const writer = await testDb.db.query.users.findFirst({ where: eq(testDb.schema.users.id, 2) })
    expect(writer?.email).toBe('writer@test.com')
    expect(writer?.email_verified).toBe(false)
    const remainingTokens = await testDb.db.select().from(testDb.schema.email_verification_tokens)
    expect(remainingTokens).toHaveLength(0)
  })
})

describe('verification banner status', () => {
  it('only returns the signed-in account verification status, without caching', async () => {
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...admin, id: 2 } } as any)
    const { default: handler } = await import('../../../server/api/user/email-verification.get')
    const event = createHandlerEvent({ path: '/api/user/email-verification', query: { userId: '1' } })
    await expect(handler(event)).resolves.toEqual({ verified: false })
    expect(event.node.res.getHeader('cache-control')).toBe('private, no-store')

    await testDb.db.update(testDb.schema.users).set({ email_verified: true }).where(eq(testDb.schema.users.id, 2)).run()
    await expect(handler(createHandlerEvent({ query: { userId: '1' } }))).resolves.toEqual({ verified: true })
  })

  it('returns the address actually used, even when the session still has an older address', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('__env__', { EMAIL: { send }, EMAIL_FROM: 'verified@example.test' })
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({
      user: { ...admin, id: 2, role: 'reader', email: 'previous@test.com' },
    } as any)
    const { default: handler } = await import('../../../server/api/user/email-verification.post')
    const event = createHandlerEvent({ method: 'POST', path: '/api/user/email-verification' })
    await expect(handler(event)).resolves.toMatchObject({ data: { sent: true, verified: false, email: 'writer@test.com' } })
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'writer@test.com' }))
  })

  it('requires an authenticated account', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValue(h3.createError({ statusCode: 401 }))
    const { default: handler } = await import('../../../server/api/user/email-verification.get')
    await expect(handler(createHandlerEvent())).rejects.toMatchObject({ statusCode: 401 })
  })
})

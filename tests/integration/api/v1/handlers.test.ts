import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as h3 from 'h3'
import { createHandlerEvent, callHandler } from '../../helpers/handler'
import { createTestDbSeeded } from '../../helpers/db'
import type { TestDb } from '../../helpers/db'

const state = vi.hoisted(() => {
  let testDb: TestDb | null = null
  return {
    db: () => testDb?.db ?? null,
    init: (t: TestDb) => { testDb = t },
  }
})

vi.mock('hub:db', async () => {
  const realSchema = await import('../../../../server/db/schema')
  return {
    schema: realSchema,
    db: new Proxy({} as any, {
      get(_, prop) {
        const currentDb = state.db()
        if (!currentDb) return undefined
        const value = (currentDb as any)[prop]
        if (typeof value !== 'function') return value
        return value.bind(currentDb)
      },
    }),
  }
})

vi.mock('hub:blob', () => ({
  blob: { put: vi.fn(), get: vi.fn(), del: vi.fn(), list: vi.fn().mockResolvedValue({ blobs: [] }) },
}))

const mockWriteUser = { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin' as const, slug: 'admin' }

Object.assign(globalThis, {
  defineEventHandler: h3.defineEventHandler,
  readBody: h3.readBody,
  readValidatedBody: h3.readValidatedBody,
  getRouterParam: h3.getRouterParam,
  setResponseStatus: h3.setResponseStatus,
  setResponseHeader: h3.setResponseHeader,
  getRequestHeader: h3.getRequestHeader,
  createError: h3.createError,
  requireUserSession: vi.fn().mockResolvedValue({ user: mockWriteUser }),
  requireWriteAccess: vi.fn().mockResolvedValue(mockWriteUser),
  setUserSession: vi.fn().mockResolvedValue(undefined),
  replaceUserSession: vi.fn().mockResolvedValue(undefined),
  verifyPassword: vi.fn().mockResolvedValue(true),
  hashPassword: vi.fn().mockImplementation((pw: string) => Promise.resolve(`hashed_${pw}`)),
  apiSuccess: vi.fn((event: any, data: any, meta?: any) => {
    h3.setResponseStatus(event, 200)
    h3.setResponseHeader(event, 'content-type', 'application/json')
    return { data, meta }
  }),
  apiCreated: vi.fn((event: any, data: any) => {
    h3.setResponseStatus(event, 201)
    h3.setResponseHeader(event, 'content-type', 'application/json')
    return { data }
  }),
  apiError: vi.fn((event: any, statusCode: number, code: string, message: string) => {
    h3.setResponseStatus(event, statusCode)
    h3.setResponseHeader(event, 'content-type', 'application/json')
    return { error: { code, message } }
  }),
  createPostData: null as any,
  createArticle: null as any,
  generateUniqueSlug: null as any,
  getPostByIdentifier: null as any,
  convertApiToPost: null as any,
})

beforeEach(async () => {
  const seeded = createTestDbSeeded()
  const origPrepare = seeded.sqlite.prepare.bind(seeded.sqlite)
  seeded.sqlite.prepare = ((sql: string) => {
    const stmt = origPrepare(sql)
    const origRun = stmt.run.bind(stmt)
    stmt.run = (...params: any[]) => {
      const result = origRun(...params)
      if (result && typeof result.changes === 'number' && result.rowsAffected === undefined) {
        return { ...result, rowsAffected: result.changes }
      }
      return result
    }
    return stmt
  }) as any
  state.init(seeded)
  vi.clearAllMocks()
  vi.mocked(globalThis.requireUserSession).mockReset().mockResolvedValue({ user: mockWriteUser })
  vi.mocked(globalThis.requireWriteAccess).mockReset().mockResolvedValue(mockWriteUser)
  const post = await import('../../../../server/utils/post')
  globalThis.createPostData = post.createPostData
  globalThis.createArticle = post.createArticle
  globalThis.generateUniqueSlug = post.generateUniqueSlug
  globalThis.getPostByIdentifier = post.getPostByIdentifier
  globalThis.convertApiToPost = post.convertApiToPost
})

describe('POST /api/v1/login', () => {
  it('returns 200 with user data on valid credentials', async () => {
    vi.mocked(globalThis.verifyPassword).mockResolvedValue(true)
    const { default: handler } = await import('../../../../server/api/v1/login.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { email: 'admin@test.com', password: 'password123' } })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.email).toBe('admin@test.com')
  })

  it('returns 401 on wrong password', async () => {
    vi.mocked(globalThis.verifyPassword).mockResolvedValueOnce(false)
    const { default: handler } = await import('../../../../server/api/v1/login.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { email: 'admin@test.com', password: 'wrong' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'UNAUTHORIZED', message: 'Bad credentials' } })
  })

  it('returns 400 when email is missing', async () => {
    const { default: handler } = await import('../../../../server/api/v1/login.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { password: 'password123' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Email and password are required' } })
  })
})

describe('POST /api/v1/register', () => {
  it('creates a user and returns 201', async () => {
    const { default: handler } = await import('../../../../server/api/v1/register.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'New User', email: 'new@test.com', password: 'password123' } })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.email).toBe('new@test.com')
    expect(result.data.name).toBe('New User')
  })

  it('returns 409 when email already exists', async () => {
    const { default: handler } = await import('../../../../server/api/v1/register.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'Another User', email: 'admin@test.com', password: 'password123' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'CONFLICT', message: 'User with this email or name already exists' } })
  })

  it('returns 400 when password is too short', async () => {
    const { default: handler } = await import('../../../../server/api/v1/register.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'New User', email: 'new@test.com', password: 'short' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Password must be at least 8 characters' } })
  })
})

describe('POST /api/v1/tags', () => {
  it('creates a tag and returns 201', async () => {
    const { default: handler } = await import('../../../../server/api/v1/tags/index.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'svelte', category: 'framework' } })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.name).toBe('svelte')
  })

  it('returns 409 for duplicate tag', async () => {
    const { default: handler } = await import('../../../../server/api/v1/tags/index.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'vue', category: 'framework' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'CONFLICT', message: 'Tag already exists' } })
  })

  it('returns 400 when name is missing', async () => {
    const { default: handler } = await import('../../../../server/api/v1/tags/index.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: {} })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Tag name is required' } })
  })
})

describe('DELETE /api/v1/tags/:id', () => {
  it('deletes a tag and returns 200', async () => {
    const { default: handler } = await import('../../../../server/api/v1/tags/[id].delete')
    const mockEvent = createHandlerEvent({ method: 'DELETE', path: '/api/v1/tags/1', params: { id: '1' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ data: { id: 1, deleted: true } })
  })

  it('returns 404 for non-existent tag', async () => {
    const { default: handler } = await import('../../../../server/api/v1/tags/[id].delete')
    const mockEvent = createHandlerEvent({ method: 'DELETE', path: '/api/v1/tags/999', params: { id: '999' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'NOT_FOUND', message: 'Tag not found' } })
  })
})

describe('POST /api/v1/posts', () => {
  it('creates a post and returns 201', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/index.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: { name: 'Test Post', language: 'en' } })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.name).toBe('Test Post')
    expect(result.data.status).toBe('draft')
  })

  it('returns 400 when name is missing', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/index.post')
    const mockEvent = createHandlerEvent({ method: 'POST', body: {} })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Post name is required' } })
  })

  it('preserves the forbidden response when API key scope rejects creation', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/index.post')
    const forbidden = Object.assign(new Error('API key does not include the required scope'), { statusCode: 403 })
    vi.mocked(globalThis.requireWriteAccess).mockRejectedValueOnce(forbidden)
    const event = createHandlerEvent({ method: 'POST', body: { name: 'Forbidden by scope', language: 'en' } })

    const result = await handler(event)

    expect(result).toEqual({ error: { code: 'FORBIDDEN', message: 'You are not authorized to perform this action' } })
  })
})

describe('PUT /api/v1/posts/:identifier', () => {
  it('updates a post and returns 200', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.put')
    const mockEvent = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/1', params: { identifier: '1' }, body: { name: 'Updated Post', description: 'Updated description' } })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.name).toBe('Updated Post')
    expect(result.data.description).toBe('Updated description')
  })

  it('returns 404 for non-existent post', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.put')
    const mockEvent = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/999', params: { identifier: '999' }, body: { name: 'Updated' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'NOT_FOUND', message: 'Post not found' } })
  })

  it('rejects publishing or unpublishing without publish permission on both routes', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    seeded.update(schema.users)
      .set({ access_role: 'editor' }).where(eq(schema.users.id, 1)).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...mockWriteUser, role: 'editor' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ ...mockWriteUser, role: 'editor', authMethod: 'session' } as any)
    seeded.update(schema.posts).set({ published_at: '2026-01-02T03:04:05.000Z' }).where(eq(schema.posts.id, 1)).run()

    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default
    for (const status of ['draft', 'archived']) {
      for (const [handler, path] of [
      [standardHandler, '/api/posts/hello-world'],
      [v1Handler, '/api/v1/posts/hello-world'],
      ] as const) {
        const event = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'hello-world' }, body: { status } })
        if (path.includes('/v1/')) {
          const result = await handler(event)
          expect(result).toMatchObject({ error: { code: 'FORBIDDEN' } })
        } else {
          await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
        }
        expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe('published')
        expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.published_at).toBe('2026-01-02T03:04:05.000Z')
      }
    }
  })

  it('rejects publication without permission from both draft and archived on both routes', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    seeded.update(schema.users).set({ access_role: 'editor' }).where(eq(schema.users.id, 1)).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...mockWriteUser, role: 'editor' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ ...mockWriteUser, role: 'editor', authMethod: 'session' } as any)
    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default

    for (const [handler, path] of [
      [standardHandler, '/api/posts/draft-post'],
      [v1Handler, '/api/v1/posts/draft-post'],
    ] as const) {
      for (const currentStatus of ['draft', 'archived']) {
        await seeded.update(schema.posts).set({ status: currentStatus, published_at: null }).where(eq(schema.posts.id, 3)).run()
        const event = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'draft-post' }, body: { status: 'published' } })
        if (path.includes('/v1/')) expect(await handler(event)).toMatchObject({ error: { code: 'FORBIDDEN' } })
        else await expect(handler(event)).rejects.toMatchObject({ statusCode: 403 })
        expect(await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 3) })).toMatchObject({ status: currentStatus, published_at: null })
      }
    }
  })

  it('rejects stale status updates atomically on both routes', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    seeded.update(schema.users).set({ access_role: 'editor' }).where(eq(schema.users.id, 1)).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...mockWriteUser, role: 'editor' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ ...mockWriteUser, role: 'editor', authMethod: 'session' } as any)
    const originalGetPost = globalThis.getPostByIdentifier
    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default

    for (const [handler, path] of [
      [standardHandler, '/api/posts/draft-post'],
      [v1Handler, '/api/v1/posts/draft-post'],
    ] as const) {
      await seeded.update(schema.posts).set({ status: 'draft', published_at: null }).where(eq(schema.posts.id, 3)).run()
      globalThis.getPostByIdentifier = async (...args: any[]) => {
        const post = await originalGetPost(...args)
        await seeded.update(schema.posts).set({ status: 'published', published_at: '2026-02-03T04:05:06.000Z' }).where(eq(schema.posts.id, 3)).run()
        return post
      }
      const event = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'draft-post' }, body: { status: 'draft' } })
      if (path.includes('/v1/')) {
        expect(await handler(event)).toMatchObject({ error: { code: 'CONFLICT' } })
      } else {
        await expect(handler(event)).rejects.toMatchObject({ statusCode: 409 })
      }
      const post = await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 3) })
      expect(post).toMatchObject({ status: 'published', published_at: '2026-02-03T04:05:06.000Z' })
    }
    globalThis.getPostByIdentifier = originalGetPost
  })

  it('rejects unknown status values', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.put')
    const event = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/1', params: { identifier: '1' }, body: { status: 'deleted' } })
    expect(await handler(event)).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
  })

  it('allows authorized status transitions through both routes for a non-owner admin', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    await seeded.insert(schema.users).values({ id: 2, email: 'admin2@test.com', name: 'Other Admin', password: 'hashed_pw', access_role: 'admin' }).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { id: 2, name: 'Other Admin', role: 'admin' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ id: 2, name: 'Other Admin', role: 'admin', authMethod: 'session' } as any)
    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default

    for (const [handler, path] of [
      [standardHandler, '/api/posts/draft-post'],
      [v1Handler, '/api/v1/posts/draft-post'],
    ] as const) {
      for (const status of ['published', 'archived', 'published']) {
        const event = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'draft-post' }, body: { status } })
        const result = await handler(event)
        if (path.includes('/v1/')) expect(result).toHaveProperty('data')
        else expect(result).toMatchObject({ success: true })
        const post = await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 3) })
        expect(post?.status).toBe(status)
      }
      await seeded.update(schema.posts).set({ status: 'draft', published_at: null }).where(eq(schema.posts.id, 3)).run()
    }
  })

  it('lets collaborators edit without publishing and publish when granted on both routes', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    await seeded.insert(schema.users).values({ id: 2, email: 'editor2@test.com', name: 'Collaborator', password: 'hashed_pw', access_role: 'editor' }).run()
    await seeded.insert(schema.post_collaborators).values({ post_id: 1, user_id: 2, invited_by: 1, can_edit: true, can_publish: false }).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { id: 2, name: 'Collaborator', role: 'editor' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ id: 2, name: 'Collaborator', role: 'editor', authMethod: 'session' } as any)
    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default

    for (const [handler, path] of [
      [standardHandler, '/api/posts/hello-world'],
      [v1Handler, '/api/v1/posts/hello-world'],
    ] as const) {
      const editEvent = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'hello-world' }, body: { name: `Edited ${path}` } })
      const editResult = await handler(editEvent)
      if (path.includes('/v1/')) expect(editResult).toHaveProperty('data')
      else expect(editResult).toMatchObject({ success: true })

      const deniedEvent = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'hello-world' }, body: { status: 'draft' } })
      if (path.includes('/v1/')) expect(await handler(deniedEvent)).toMatchObject({ error: { code: 'FORBIDDEN' } })
      else await expect(handler(deniedEvent)).rejects.toMatchObject({ statusCode: 403 })
      expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe('published')

      await seeded.update(schema.post_collaborators).set({ can_publish: true }).where(eq(schema.post_collaborators.user_id, 2)).run()
      const allowedEvent = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'hello-world' }, body: { status: 'draft' } })
      const allowedResult = await handler(allowedEvent)
      if (path.includes('/v1/')) expect(allowedResult).toHaveProperty('data')
      else expect(allowedResult).toMatchObject({ success: true })
      expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe('draft')
      await seeded.update(schema.posts).set({ status: 'published', published_at: '2026-01-02T03:04:05.000Z' }).where(eq(schema.posts.id, 1)).run()
      await seeded.update(schema.post_collaborators).set({ can_publish: false }).where(eq(schema.post_collaborators.user_id, 2)).run()
    }
  })

  it('allows an owner writer to publish and unpublish through both routes', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    await seeded.update(schema.users).set({ access_role: 'writer' }).where(eq(schema.users.id, 1)).run()
    vi.mocked(globalThis.requireUserSession).mockResolvedValue({ user: { ...mockWriteUser, role: 'writer' } } as any)
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValue({ ...mockWriteUser, role: 'writer', authMethod: 'session' } as any)
    const standardHandler = (await import('../../../../server/api/posts/[identifier]/index.put')).default
    const v1Handler = (await import('../../../../server/api/v1/posts/[identifier]/index.put')).default

    for (const [handler, path] of [
      [standardHandler, '/api/posts/hello-world'],
      [v1Handler, '/api/v1/posts/hello-world'],
    ] as const) {
      for (const status of ['archived', 'published']) {
        const event = createHandlerEvent({ method: 'PUT', path, params: { identifier: 'hello-world' }, body: { status } })
        const result = await handler(event)
        if (path.includes('/v1/')) expect(result).toHaveProperty('data')
        else expect(result).toMatchObject({ success: true })
        expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe(status)
      }
      await seeded.update(schema.posts).set({ status: 'published', published_at: '2026-03-04T05:06:07.000Z' }).where(eq(schema.posts.id, 1)).run()
    }
  })
})

describe('API key post permissions', () => {
  it('requires an explicit posts:publish scope, including for legacy wildcards', async () => {
    const { hasPostPermission } = await import('../../../../server/utils/postPermissions')
    const post = { id: 1, user_id: 1, status: 'published' }
    const baseActor = { id: 1, role: 'agent', authMethod: 'api_key' as const, apiKeyPostIds: [1] }

    await expect(hasPostPermission({ ...baseActor, apiKeyScopes: ['posts:write'] }, post, 'edit')).resolves.toBe(true)
    await expect(hasPostPermission({ ...baseActor, apiKeyScopes: ['posts:write'] }, post, 'publish')).resolves.toBe(false)
    await expect(hasPostPermission({ ...baseActor, apiKeyScopes: ['*'] }, post, 'publish')).resolves.toBe(false)
    await expect(hasPostPermission({ ...baseActor, apiKeyScopes: ['*', 'posts:publish'] }, post, 'publish')).resolves.toBe(true)
  })

  it('enforces API key scopes through the v1 update route and preserves published_at on denial', async () => {
    const seeded = state.db()!
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.put')
    await seeded.update(schema.posts).set({ published_at: '2026-03-04T05:06:07.000Z' }).where(eq(schema.posts.id, 1)).run()
    const actor = { id: 1, name: 'Agent', role: 'agent', authMethod: 'api_key' as const, apiKeyPostIds: [1] }

    for (const apiKeyScopes of [['posts:write'], ['*']]) {
      vi.mocked(globalThis.requireWriteAccess).mockResolvedValueOnce({ ...actor, apiKeyScopes } as any)
      const event = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/hello-world', params: { identifier: 'hello-world' }, body: { status: 'draft' } })
      expect(await handler(event)).toMatchObject({ error: { code: 'FORBIDDEN' } })
      expect(await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) })).toMatchObject({ status: 'published', published_at: '2026-03-04T05:06:07.000Z' })
    }

    vi.mocked(globalThis.requireWriteAccess).mockResolvedValueOnce({ ...actor, apiKeyScopes: ['posts:write'] } as any)
    const allowedContentEdit = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/hello-world', params: { identifier: 'hello-world' }, body: { name: 'Write scope can edit content' } })
    expect(await handler(allowedContentEdit)).toHaveProperty('data')
    expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe('published')

    for (const [currentStatus, nextStatus] of [['draft', 'archived'], ['archived', 'draft']]) {
      await seeded.update(schema.posts).set({ status: currentStatus, published_at: null }).where(eq(schema.posts.id, 1)).run()
      vi.mocked(globalThis.requireWriteAccess).mockResolvedValueOnce({ ...actor, apiKeyScopes: ['posts:write'] } as any)
      const event = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/hello-world', params: { identifier: 'hello-world' }, body: { status: nextStatus } })
      expect(await handler(event)).toMatchObject({ error: { code: 'FORBIDDEN' } })
      expect(await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) })).toMatchObject({ status: currentStatus, published_at: null })
    }

    await seeded.update(schema.posts).set({ status: 'published', published_at: '2026-03-04T05:06:07.000Z' }).where(eq(schema.posts.id, 1)).run()
    vi.mocked(globalThis.requireWriteAccess).mockResolvedValueOnce({ ...actor, apiKeyScopes: ['*', 'posts:publish'] } as any)
    const allowed = createHandlerEvent({ method: 'PUT', path: '/api/v1/posts/hello-world', params: { identifier: 'hello-world' }, body: { status: 'draft' } })
    expect(await handler(allowed)).toHaveProperty('data')
    expect((await seeded.query.posts.findFirst({ where: eq(schema.posts.id, 1) }))?.status).toBe('draft')
  })

  it('keeps owner and collaborator publishing permissions distinct', async () => {
    const { hasPostPermission } = await import('../../../../server/utils/postPermissions')
    const schema = await import('../../../../server/db/schema')
    const { eq } = await import('drizzle-orm')
    const database = state.db()!
    const post = { id: 1, user_id: 1, status: 'published' }

    await database.update(schema.users).set({ access_role: 'editor' }).where(eq(schema.users.id, 1)).run()
    await expect(hasPostPermission({ id: 1, role: 'editor' }, post, 'publish')).resolves.toBe(false)
    await database.update(schema.users).set({ access_role: 'writer' }).where(eq(schema.users.id, 1)).run()
    await expect(hasPostPermission({ id: 1, role: 'writer' }, post, 'publish')).resolves.toBe(true)
    await database.update(schema.users).set({ access_role: 'admin' }).where(eq(schema.users.id, 1)).run()
    await expect(hasPostPermission({ id: 1, role: 'admin' }, post, 'publish')).resolves.toBe(true)

    await database.insert(schema.users).values({ id: 2, email: 'collaborator@test.com', name: 'Collaborator', password: 'hashed_pw', access_role: 'editor' }).run()
    await database.insert(schema.post_collaborators).values({ post_id: 1, user_id: 2, invited_by: 1, can_edit: true, can_publish: false }).run()
    await expect(hasPostPermission({ id: 2, role: 'editor' }, post, 'edit')).resolves.toBe(true)
    await expect(hasPostPermission({ id: 2, role: 'editor' }, post, 'publish')).resolves.toBe(false)
    await database.update(schema.post_collaborators).set({ can_publish: true }).where(eq(schema.post_collaborators.user_id, 2)).run()
    await expect(hasPostPermission({ id: 2, role: 'editor' }, post, 'publish')).resolves.toBe(true)
  })
})

describe('DELETE /api/v1/posts/:identifier', () => {
  it('deletes a post and returns 200', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.delete')
    const mockEvent = createHandlerEvent({ method: 'DELETE', path: '/api/v1/posts/1', params: { identifier: '1' } })
    const result = await handler(mockEvent)
    expect(result).toMatchObject({ data: { id: 1, deleted: true, deletionScheduled: true } })
  })

  it('returns 404 for non-existent post', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/index.delete')
    const mockEvent = createHandlerEvent({ method: 'DELETE', path: '/api/v1/posts/999', params: { identifier: '999' } })
    const result = await handler(mockEvent)
    expect(result).toEqual({ error: { code: 'NOT_FOUND', message: 'Post not found' } })
  })
})

describe('GET /api/v1/user/profile', () => {
  it('returns the user profile', async () => {
    const { default: handler } = await import('../../../../server/api/v1/user/profile.get')
    const mockEvent = createHandlerEvent({ method: 'GET' })
    const result = await handler(mockEvent)
    expect(result).toHaveProperty('data')
    expect(result.data.email).toBe('admin@test.com')
  })
})

describe('POST /api/v1/posts/:identifier/revisions/restore', () => {
  it('returns 400 for an invalid restore payload', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/revisions/restore.post')
    const event = createHandlerEvent({
      method: 'POST',
      path: '/api/v1/posts/draft-post/revisions/restore',
      params: { identifier: 'draft-post' },
      body: { revision: 'latest', expectedRevision: 0 },
    })

    expect(await handler(event)).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Invalid restore payload' } })
  })

  it('restores a saved revision and rejects a stale restore request', async () => {
    const schema = await import('../../../../server/db/schema')
    const { blob } = await import('hub:blob')
    const seeded = state.db()!
    const previousArticle = { type: 'doc', content: [{ type: 'paragraph' }] }
    const currentArticle = { type: 'doc', content: [] }
    const previousPath = 'posts/3/revisions/0.json'
    vi.mocked(blob.get).mockImplementation(async (path: string) => {
      const value = path === previousPath ? JSON.stringify(previousArticle) : JSON.stringify(currentArticle)
      return { text: async () => value } as any
    })
    await seeded.insert(schema.post_revisions).values({
      post_id: 3,
      revision: 0,
      blob_path: previousPath,
      content_hash: 'previous',
      media_paths: '[]',
      source: 'editor',
      created_by: 1,
    }).run()

    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/revisions/restore.post')
    const firstEvent = createHandlerEvent({
      method: 'POST',
      path: '/api/v1/posts/draft-post/revisions/restore',
      params: { identifier: 'draft-post' },
      body: { revision: 0, expectedRevision: 0 },
    })
    const restored = await handler(firstEvent)
    expect(restored).toEqual({ data: { restoredRevision: 0, revision: 1 } })

    const staleEvent = createHandlerEvent({
      method: 'POST',
      path: '/api/v1/posts/draft-post/revisions/restore',
      params: { identifier: 'draft-post' },
      body: { revision: 0, expectedRevision: 0 },
    })
    expect(await handler(staleEvent)).toHaveProperty('error.code', 'REVISION_CONFLICT')
  })
})

describe('PUT /api/v1/posts/:identifier/article', () => {
  it('returns 400 for an invalid article payload', async () => {
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier]/article.put')
    const event = createHandlerEvent({
      method: 'PUT',
      path: '/api/v1/posts/draft-post/article',
      params: { identifier: 'draft-post' },
      body: { article: { type: 'text' }, expectedRevision: 0 },
    })

    expect(await handler(event)).toEqual({ error: { code: 'VALIDATION_ERROR', message: 'Invalid article payload' } })
  })
})

describe('GET /api/v1/posts/:identifier with a scoped API key', () => {
  async function createApiKey(scopes: string[], postIds: number[], expiresAt = new Date(Date.now() + 60_000).toISOString()) {
    const { raw, hash, prefix } = await (await import('../../../../server/utils/api')).generateApiKey()
    const currentDb = state.db()!
    const schema = await import('../../../../server/db/schema')
    await currentDb.insert(schema.api_keys).values({
      user_id: 1,
      name: 'integration test',
      hash,
      prefix,
      scopes: JSON.stringify(scopes),
      post_ids: JSON.stringify(postIds),
      expires_at: expiresAt,
    }).run()
    return raw
  }

  async function setArticleBlob() {
    const { blob } = await import('hub:blob')
    vi.mocked(blob.get).mockResolvedValue({ text: async () => JSON.stringify({ type: 'doc', content: [] }) } as any)
  }

  it('allows a posts:read key to read a draft within its post limit', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValue(new Error('No session'))
    const key = await createApiKey(['posts:read'], [3])
    await setArticleBlob()
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier].get')
    const event = createHandlerEvent({
      method: 'GET',
      path: '/api/v1/posts/draft-post',
      params: { identifier: 'draft-post' },
      headers: { authorization: `bearer ${key}` },
    })

    const result = await handler(event)
    expect(result).toHaveProperty('data.slug', 'draft-post')
  })

  it('denies a posts:read key when the draft is outside its post limit', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValue(new Error('No session'))
    const key = await createApiKey(['posts:read'], [1])
    await setArticleBlob()
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier].get')
    const event = createHandlerEvent({
      method: 'GET',
      path: '/api/v1/posts/draft-post',
      params: { identifier: 'draft-post' },
      headers: { authorization: `Bearer ${key}` },
    })

    const result = await handler(event)
    expect(result).toHaveProperty('error.code', 'FORBIDDEN')
  })

  it('denies an expired key on a private post', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValue(new Error('No session'))
    const key = await createApiKey(['posts:read'], [3], new Date(Date.now() - 60_000).toISOString())
    await setArticleBlob()
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier].get')
    const event = createHandlerEvent({
      method: 'GET',
      path: '/api/v1/posts/draft-post',
      params: { identifier: 'draft-post' },
      headers: { authorization: `Bearer ${key}` },
    })

    const result = await handler(event)
    expect(result).toHaveProperty('error.code', 'UNAUTHORIZED')
  })

  it('denies a key with a malformed expiration value', async () => {
    vi.mocked(globalThis.requireUserSession).mockRejectedValue(new Error('No session'))
    const key = await createApiKey(['posts:read'], [3], 'not-a-date')
    await setArticleBlob()
    const { default: handler } = await import('../../../../server/api/v1/posts/[identifier].get')
    const event = createHandlerEvent({
      method: 'GET',
      path: '/api/v1/posts/draft-post',
      params: { identifier: 'draft-post' },
      headers: { authorization: `Bearer ${key}` },
    })

    expect(await handler(event)).toHaveProperty('error.code', 'UNAUTHORIZED')
  })
})

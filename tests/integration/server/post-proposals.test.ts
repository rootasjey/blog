import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as h3 from 'h3'
import * as schema from '../../../server/db/schema'
import { eq } from 'drizzle-orm'
import { createTestDbSeeded } from '../helpers/db'
import { createHandlerEvent } from '../helpers/handler'
import type { TestDb } from '../helpers/db'

const state = vi.hoisted(() => {
  let testDb: TestDb | null = null
  const objects = new Map<string, string>()
  return {
    db: () => testDb?.db ?? null,
    init: (value: TestDb) => { testDb = value },
    objects,
  }
})

vi.mock('hub:db', () => ({
  schema,
  db: new Proxy({} as any, {
    get(_, property) {
      const currentDb = state.db()
      if (!currentDb) return undefined
      const value = (currentDb as any)[property]
      return typeof value === 'function' ? value.bind(currentDb) : value
    },
  }),
}))

vi.mock('hub:blob', () => ({
  blob: {
    put: vi.fn(async (path: string, value: string) => { state.objects.set(path, value) }),
    get: vi.fn(async (path: string) => {
      const value = state.objects.get(path)
      return value === undefined ? null : { text: async () => value }
    }),
    del: vi.fn(async (path: string | string[]) => {
      for (const item of Array.isArray(path) ? path : [path]) state.objects.delete(item)
    }),
  },
}))

Object.assign(globalThis, {
  createError: (error: any) => Object.assign(new Error(error.statusMessage), error),
})

const currentArticle = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Current' }] }] }
const proposedArticle = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Suggested' }] }] }

beforeEach(async () => {
  const seeded = createTestDbSeeded()
  const sqlite = seeded.sqlite
  const currentDb = seeded.db as any
  currentDb.batch = async (queries: any[]) => sqlite.transaction(() => queries.map((query) => {
    const result = query.run()
    return { ...result, rowsAffected: result.changes, meta: { changes: result.changes } }
  }))()
  state.init(seeded)
  state.objects.clear()
  state.objects.set('posts/3/article.json', JSON.stringify(currentArticle))
  currentDb.update(schema.posts).set({ blob_path: 'posts/3/article.json' }).where(eq(schema.posts.id, 3)).run()
  currentDb.insert(schema.api_keys).values({ id: 7, user_id: 1, name: 'Writer agent', hash: 'test-key-hash', prefix: 'ene_test' }).run()
  const apiUtils = await import('../../../server/utils/api')
  const postPermissions = await import('../../../server/utils/postPermissions')
  const postRevisions = await import('../../../server/utils/postRevisions')
  Object.assign(globalThis, {
    defineEventHandler: h3.defineEventHandler,
    readValidatedBody: h3.readValidatedBody,
    setResponseStatus: h3.setResponseStatus,
    setResponseHeader: h3.setResponseHeader,
    getRouterParam: h3.getRouterParam,
    getRequestHeader: h3.getRequestHeader,
    getRequestURL: h3.getRequestURL,
    getMethod: h3.getMethod,
    requireWriteAccess: apiUtils.requireWriteAccess,
    assertPostPermission: postPermissions.assertPostPermission,
    savePostRevision: postRevisions.savePostRevision,
    apiErrorFromException: apiUtils.apiErrorFromException,
    requireUserSession: vi.fn().mockRejectedValue(h3.createError({ statusCode: 401 })),
    apiError: (event: any, statusCode: number, code: string, message: string) => {
      h3.setResponseStatus(event, statusCode)
      return { error: { code, message } }
    },
    getPostByIdentifier: (database: any, identifier: string) => import('../../../server/utils/post').then(({ getPostByIdentifier }) => getPostByIdentifier(database, identifier)),
  })
})

async function createProposalKey(postIds: number[]) {
  const { generateApiKey } = await import('../../../server/utils/api')
  const key = await generateApiKey()
  state.db()!.update(schema.users).set({ email_verified: true }).where(eq(schema.users.id, 1)).run()
  state.db()!.insert(schema.api_keys).values({
    user_id: 1,
    name: 'Proposal agent',
    hash: key.hash,
    prefix: key.prefix,
    scopes: JSON.stringify(['proposals:submit']),
    post_ids: JSON.stringify(postIds),
  }).run()
  return key.raw
}

async function invokeProposalApi(path: string, identifier: string, body: Record<string, unknown>, apiKey: string) {
  const { default: handler } = await import('../../../server/api/v1/posts/[identifier]/proposals/index.post')
  const event = createHandlerEvent({
    method: 'POST',
    path,
    params: { identifier },
    body,
    headers: { host: 'staging.test', authorization: `Bearer ${apiKey}` },
  })
  try {
    return { status: event.res.statusCode, result: await handler(event) }
  } catch (error: any) {
    return { status: error.statusCode ?? 500, error }
  }
}

async function invokeDirectArticleWrite(apiKey: string) {
  const { default: handler } = await import('../../../server/api/v1/posts/[identifier]/article.put')
  const event = createHandlerEvent({
    method: 'PUT',
    path: '/api/v1/posts/draft-post/article',
    params: { identifier: 'draft-post' },
    body: { article: proposedArticle, expectedRevision: 0, source: 'api' },
    headers: { host: 'staging.test', authorization: `Bearer ${apiKey}` },
  })
  const result = await handler(event)
  return { status: event.res.statusCode, result }
}

function getPost() {
  return state.db()!.query.posts.findFirst({ where: eq(schema.posts.id, 3) })
}

describe('article proposals', () => {
  it('keeps a submitted article separate and records its responsible API key', async () => {
    const { submitPostProposal } = await import('../../../server/utils/postProposals')
    const post = await getPost()
    const result = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'api_key', apiKeyId: 7, apiKeyName: 'Writer agent' },
      post,
      article: proposedArticle,
      baseRevision: post.content_revision,
      summary: 'Clarify the introduction',
    })

    expect(result.baseRevision).toBe(0)
    await expect(state.db()!.query.posts.findFirst({ where: eq(schema.posts.id, 3) })).resolves.toMatchObject({ content_revision: 0 })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, result.id!) })).resolves.toMatchObject({
      submitter_user_id: 1,
      submitter_name: 'Admin',
      api_key_id: 7,
      api_key_name: 'Writer agent',
      status: 'pending',
    })
  })

  it('applies an approved proposal once through the revision history', async () => {
    const { submitPostProposal, decidePostProposal } = await import('../../../server/utils/postProposals')
    const post = await getPost()
    const result = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' },
      post,
      article: proposedArticle,
      baseRevision: post.content_revision,
      summary: 'Suggested copy',
    })
    const applied = await decidePostProposal({ proposalId: result.id!, post: await getPost(), actorId: 1, decision: 'approved' })

    expect(applied).toEqual({ status: 'approved', revision: 1 })
    expect(JSON.parse(state.objects.get((await getPost()).blob_path!)!)).toEqual(proposedArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, result.id!) })).resolves.toMatchObject({
      status: 'approved',
      decided_by: 1,
    })
    await expect(decidePostProposal({ proposalId: result.id!, post: await getPost(), actorId: 1, decision: 'approved' }))
      .rejects.toMatchObject({ statusCode: 409 })
  })

  it('rejects without changing the article and marks stale proposals as conflicts', async () => {
    const { submitPostProposal, decidePostProposal } = await import('../../../server/utils/postProposals')
    const post = await getPost()
    const rejected = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' },
      post,
      article: proposedArticle,
      baseRevision: post.content_revision,
      summary: 'Do not apply',
    })
    await decidePostProposal({ proposalId: rejected.id!, post: await getPost(), actorId: 1, decision: 'rejected' })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, rejected.id!) })).resolves.toMatchObject({ status: 'rejected' })

    const stale = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' },
      post: await getPost(),
      article: proposedArticle,
      baseRevision: (await getPost()).content_revision,
      summary: 'Now stale',
    })
    state.db()!.update(schema.posts).set({ content_revision: 1 }).where(eq(schema.posts.id, 3)).run()
    await expect(decidePostProposal({ proposalId: stale.id!, post: await getPost(), actorId: 1, decision: 'approved' }))
      .rejects.toMatchObject({ statusCode: 409 })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, stale.id!) })).resolves.toMatchObject({ status: 'conflict' })
  })

  it('rejects a proposal when its submitted base revision is stale or changes during insertion', async () => {
    const { submitPostProposal } = await import('../../../server/utils/postProposals')
    const actor = { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' as const }
    const post = await getPost()

    await expect(submitPostProposal({ actor, post, article: proposedArticle, baseRevision: 1, summary: 'Stale client' }))
      .rejects.toMatchObject({ statusCode: 409 })

    state.db()!.update(schema.posts).set({ content_revision: 1 }).where(eq(schema.posts.id, post.id)).run()
    await expect(submitPostProposal({ actor, post, article: proposedArticle, baseRevision: 0, summary: 'Race at submit' }))
      .rejects.toMatchObject({ statusCode: 409 })
    await expect(state.db()!.select().from(schema.post_proposals)).resolves.toHaveLength(0)
  })

  it('marks a concurrent article update as a conflict instead of approving an unapplied proposal', async () => {
    const { submitPostProposal, decidePostProposal } = await import('../../../server/utils/postProposals')
    const post = await getPost()
    const result = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' },
      post,
      article: proposedArticle,
      baseRevision: post.content_revision,
      summary: 'Concurrent decision',
    })
    const currentDb = state.db() as any
    const batch = currentDb.batch
    currentDb.batch = async (queries: any[]) => {
      currentDb.update(schema.posts).set({ content_revision: 1 }).where(eq(schema.posts.id, post.id)).run()
      return batch(queries)
    }

    await expect(decidePostProposal({ proposalId: result.id!, post, actorId: 1, decision: 'approved' }))
      .rejects.toMatchObject({ statusCode: 409 })
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, result.id!) }))
      .resolves.toMatchObject({ status: 'conflict' })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
  })

  it('requires an explicit per-post human proposal grant', async () => {
    const { canSubmitHumanProposal } = await import('../../../server/utils/postProposals')
    const post = { id: 3, user_id: 1 }
    state.db()!.insert(schema.users).values({ id: 2, email: 'writer@test.com', name: 'Writer', password: 'hashed', access_role: 'writer' }).run()
    expect(await canSubmitHumanProposal(2, 'writer', post)).toBe(false)
    state.db()!.insert(schema.post_collaborators).values({ post_id: 3, user_id: 2, invited_by: 1, can_edit: false, can_propose: true }).run()
    expect(await canSubmitHumanProposal(2, 'writer', post)).toBe(true)
  })

  it('requires a verified owner or administrator for decisions', async () => {
    const { assertProposalDecisionAccess } = await import('../../../server/utils/postProposals')
    await expect(assertProposalDecisionAccess(1, 'admin', { user_id: 1 })).rejects.toMatchObject({ statusCode: 403 })
    state.db()!.update(schema.users).set({ email_verified: true }).where(eq(schema.users.id, 1)).run()
    await expect(assertProposalDecisionAccess(1, 'admin', { user_id: 1 })).resolves.toBeUndefined()
    await expect(assertProposalDecisionAccess(2, 'writer', { user_id: 1 })).rejects.toMatchObject({ statusCode: 403 })
  })

  it('isolates proposal submission keys from article writes and reads', async () => {
    const { getRequiredApiKeyScope } = await import('../../../server/utils/api')
    expect(getRequiredApiKeyScope('/api/v1/posts/draft-post/proposals', 'POST')).toBe('proposals:submit')
    expect(getRequiredApiKeyScope('/api/v1/posts/draft-post/article', 'PUT')).toBe('posts:write')
    expect(getRequiredApiKeyScope('/api/v1/posts/draft-post/proposals', 'GET')).toBe('posts:read')
  })

  it('accepts a real proposal API key for its assigned article only', async () => {
    const apiKey = await createProposalKey([3])
    const response = await invokeProposalApi('/api/v1/posts/draft-post/proposals', 'draft-post', {
      article: proposedArticle,
      baseRevision: 0,
      summary: 'Agent suggestion',
    }, apiKey)

    expect(response.status).toBe(200)
    expect(response.result).toMatchObject({ baseRevision: 0 })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst()).resolves.toMatchObject({
      submitter_user_id: 1,
      api_key_id: expect.any(Number),
      api_key_name: 'Proposal agent',
      status: 'pending',
    })

    const crossPost = await invokeProposalApi('/api/v1/posts/hello-world/proposals', 'hello-world', {
      article: proposedArticle,
      baseRevision: 0,
      summary: 'Out of scope',
    }, apiKey)
    expect(crossPost.status).toBe(403)
  })

  it('does not let a proposal-only key write an article directly', async () => {
    const apiKey = await createProposalKey([3])
    const response = await invokeDirectArticleWrite(apiKey)

    expect(response.status).toBe(403)
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
  })
})

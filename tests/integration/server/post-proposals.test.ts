import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../../server/db/schema'
import { eq } from 'drizzle-orm'
import { createTestDbSeeded } from '../helpers/db'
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

beforeEach(() => {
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
})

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
      summary: 'Do not apply',
    })
    await decidePostProposal({ proposalId: rejected.id!, post: await getPost(), actorId: 1, decision: 'rejected' })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, rejected.id!) })).resolves.toMatchObject({ status: 'rejected' })

    const stale = await submitPostProposal({
      actor: { id: 1, name: 'Admin', email: 'admin@test.com', role: 'admin', authMethod: 'session' },
      post: await getPost(),
      article: proposedArticle,
      summary: 'Now stale',
    })
    state.db()!.update(schema.posts).set({ content_revision: 1 }).where(eq(schema.posts.id, 3)).run()
    await expect(decidePostProposal({ proposalId: stale.id!, post: await getPost(), actorId: 1, decision: 'approved' }))
      .rejects.toMatchObject({ statusCode: 409 })
    expect(JSON.parse(state.objects.get('posts/3/article.json')!)).toEqual(currentArticle)
    await expect(state.db()!.query.post_proposals.findFirst({ where: eq(schema.post_proposals.id, stale.id!) })).resolves.toMatchObject({ status: 'conflict' })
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
})

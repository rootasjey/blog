import { and, desc, eq } from 'drizzle-orm'
import { blob } from 'hub:blob'
import { db, schema } from 'hub:db'
import type { AuthenticatedUser } from '~~/server/utils/api'

export async function canSubmitHumanProposal(userId: number, role: string, post: { id: number; user_id: number }) {
  if (role === 'admin' || userId === post.user_id) return true
  const collaborator = await db.query.post_collaborators.findFirst({
    where: and(
      eq(schema.post_collaborators.post_id, post.id),
      eq(schema.post_collaborators.user_id, userId),
      eq(schema.post_collaborators.can_propose, true),
    ),
    columns: { user_id: true },
  })
  return Boolean(collaborator)
}

export async function assertProposalDecisionAccess(userId: number, role: string, post: { user_id: number }) {
  if (role !== 'admin' && userId !== post.user_id) {
    throw createError({ statusCode: 403, statusMessage: 'Only the post owner or an administrator can decide proposals' })
  }
  const account = await db.query.users.findFirst({
    where: eq(schema.users.id, userId),
    columns: { email_verified: true },
  })
  if (!account?.email_verified) {
    throw createError({ statusCode: 403, statusMessage: 'Verify your email address before deciding proposals' })
  }
}

export async function submitPostProposal(input: {
  actor: AuthenticatedUser
  post: { id: number; content_revision: number; blob_path: string | null }
  article: Record<string, unknown>
  summary: string
}) {
  const { actor, post, article, summary } = input
  let baseArticle: Record<string, unknown> = { type: 'doc', content: [] }
  if (post.blob_path) {
    const object = await blob.get(post.blob_path)
    if (!object) throw createError({ statusCode: 409, statusMessage: 'Current article content is unavailable' })
    baseArticle = JSON.parse(await object.text())
  }
  if (JSON.stringify(baseArticle) === JSON.stringify(article)) {
    throw createError({ statusCode: 400, statusMessage: 'The proposed article has no changes' })
  }
  const result = await db.insert(schema.post_proposals).values({
    post_id: post.id,
    base_revision: post.content_revision,
    article: JSON.stringify(article),
    summary,
    submitter_user_id: actor.id,
    submitter_name: actor.name,
    api_key_id: actor.authMethod === 'api_key' ? actor.apiKeyId ?? null : null,
    api_key_name: actor.authMethod === 'api_key' ? actor.apiKeyName ?? null : null,
  }).returning({ id: schema.post_proposals.id })
  return { id: result[0]?.id, baseRevision: post.content_revision }
}

export async function listPostProposals(postId: number) {
  return db.select({
    id: schema.post_proposals.id,
    base_revision: schema.post_proposals.base_revision,
    article: schema.post_proposals.article,
    summary: schema.post_proposals.summary,
    status: schema.post_proposals.status,
    submitter_user_id: schema.post_proposals.submitter_user_id,
    submitter_name: schema.post_proposals.submitter_name,
    api_key_id: schema.post_proposals.api_key_id,
    api_key_name: schema.post_proposals.api_key_name,
    decided_by: schema.post_proposals.decided_by,
    decided_at: schema.post_proposals.decided_at,
    created_at: schema.post_proposals.created_at,
  }).from(schema.post_proposals)
    .where(eq(schema.post_proposals.post_id, postId))
    .orderBy(desc(schema.post_proposals.created_at))
}

export async function decidePostProposal(input: {
  proposalId: number
  post: { id: number; content_revision: number; blob_path: string | null }
  actorId: number
  decision: 'approved' | 'rejected'
}) {
  const { proposalId, post, actorId, decision } = input
  const proposal = await db.query.post_proposals.findFirst({
    where: and(eq(schema.post_proposals.id, proposalId), eq(schema.post_proposals.post_id, post.id)),
  })
  if (!proposal) throw createError({ statusCode: 404, statusMessage: 'Proposal not found' })
  if (proposal.status !== 'pending') throw createError({ statusCode: 409, statusMessage: 'This proposal has already been decided' })

  const timestamp = new Date().toISOString()
  if (decision === 'rejected') {
    const result = await db.update(schema.post_proposals)
      .set({ status: 'rejected', decided_by: actorId, decided_at: timestamp })
      .where(and(eq(schema.post_proposals.id, proposalId), eq(schema.post_proposals.status, 'pending')))
      .run()
    if (!changedRows(result)) throw createError({ statusCode: 409, statusMessage: 'This proposal was decided by another request' })
    return { status: 'rejected' }
  }

  if (proposal.base_revision !== post.content_revision) {
    await db.update(schema.post_proposals)
      .set({ status: 'conflict', decided_by: actorId, decided_at: timestamp })
      .where(and(eq(schema.post_proposals.id, proposalId), eq(schema.post_proposals.status, 'pending')))
      .run()
    throw createError({ statusCode: 409, statusMessage: 'The article changed after this proposal was submitted. Submit a new proposal against the current revision.' })
  }

  const claimed = await db.update(schema.post_proposals)
    .set({ status: 'applying' })
    .where(and(
      eq(schema.post_proposals.id, proposalId),
      eq(schema.post_proposals.status, 'pending'),
      eq(schema.post_proposals.base_revision, post.content_revision),
    ))
    .run()
  if (!changedRows(claimed)) throw createError({ statusCode: 409, statusMessage: 'This proposal was decided by another request' })

  try {
    const { savePostRevision } = await import('~~/server/utils/postRevisions')
    const saved = await savePostRevision({
      post,
      actorId,
      article: JSON.parse(proposal.article) as Record<string, unknown>,
      expectedRevision: proposal.base_revision,
      source: 'proposal',
      proposalId,
    })
    return { status: 'approved', revision: saved.revision }
  } catch (error) {
    const currentPost = await db.query.posts.findFirst({
      where: eq(schema.posts.id, post.id),
      columns: { content_revision: true },
    })
    const isStale = currentPost?.content_revision !== proposal.base_revision
    await db.update(schema.post_proposals)
      .set(isStale
        ? { status: 'conflict', decided_by: actorId, decided_at: timestamp }
        : { status: 'pending', decided_by: null, decided_at: null })
      .where(and(eq(schema.post_proposals.id, proposalId), eq(schema.post_proposals.status, 'applying')))
      .run()
    throw error
  }
}

function changedRows(result: unknown) {
  const value = result as { meta?: { changes?: number }; rowsAffected?: number; changes?: number } | null
  return Number(value?.meta?.changes ?? value?.rowsAffected ?? value?.changes ?? 0)
}

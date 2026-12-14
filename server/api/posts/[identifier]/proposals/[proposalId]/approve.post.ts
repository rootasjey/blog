import { db } from 'hub:db'
import { requireCurrentUserSession } from '~~/server/utils/api'
import { assertProposalDecisionAccess, decidePostProposal } from '~~/server/utils/postProposals'

export default defineEventHandler(async (event) => {
  const session = await requireCurrentUserSession(event)
  const post = await getPostByIdentifier(db, decodeURIComponent(getRouterParam(event, 'identifier') ?? ''))
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Post not found' })
  await assertProposalDecisionAccess(session.user.id, session.user.role, post)
  const proposalId = Number(getRouterParam(event, 'proposalId'))
  if (!Number.isSafeInteger(proposalId) || proposalId < 1) throw createError({ statusCode: 400, statusMessage: 'Invalid proposal' })
  return decidePostProposal({ proposalId, post, actorId: session.user.id, decision: 'approved' })
})

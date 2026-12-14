import { db } from 'hub:db'
import { z } from 'zod'
import { requireCurrentUserSession } from '~~/server/utils/api'
import { canSubmitHumanProposal, submitPostProposal } from '~~/server/utils/postProposals'

const bodySchema = z.object({
  article: z.object({ type: z.literal('doc') }).passthrough(),
  baseRevision: z.number().int().nonnegative(),
  summary: z.string().trim().max(500).default(''),
}).strict()

export default defineEventHandler(async (event) => {
  const session = await requireCurrentUserSession(event)
  const body = await readValidatedBody(event, bodySchema.parse)
  const post = await getPostByIdentifier(db, decodeURIComponent(getRouterParam(event, 'identifier') ?? ''))
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Post not found' })
  if (!await canSubmitHumanProposal(session.user.id, session.user.role, post)) {
    throw createError({ statusCode: 403, statusMessage: 'You do not have permission to propose changes to this post' })
  }
  const account = await db.query.users.findFirst({
    where: (users, { eq }) => eq(users.id, session.user.id),
    columns: { email_verified: true },
  })
  if (!account?.email_verified) throw createError({ statusCode: 403, statusMessage: 'Verify your email address before submitting a proposal' })
  return submitPostProposal({
    actor: { id: session.user.id, name: session.user.name, email: session.user.email, role: session.user.role, authMethod: 'session' },
    post,
    article: body.article,
    baseRevision: body.baseRevision,
    summary: body.summary,
  })
})

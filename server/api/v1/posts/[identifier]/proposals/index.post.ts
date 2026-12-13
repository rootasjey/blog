import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireWriteAccess } from '~~/server/utils/api'
import { submitPostProposal } from '~~/server/utils/postProposals'

const bodySchema = z.object({
  article: z.object({ type: z.literal('doc') }).passthrough(),
  baseRevision: z.number().int().nonnegative(),
  summary: z.string().trim().max(500).default(''),
}).strict()

export default defineEventHandler(async (event) => {
  const actor = await requireWriteAccess(event)
  if (actor.authMethod !== 'api_key' || !actor.apiKeyScopes?.includes('proposals:submit')) {
    throw createError({ statusCode: 403, statusMessage: 'An API key with proposals:submit is required' })
  }
  const identifier = decodeURIComponent(getRouterParam(event, 'identifier') ?? '')
  const post = await getPostByIdentifier(db, identifier)
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Post not found' })
  if (!actor.apiKeyPostIds?.includes(post.id)) throw createError({ statusCode: 403, statusMessage: 'This API key is not authorized for this post' })
  const account = await db.query.users.findFirst({ where: eq(schema.users.id, actor.id), columns: { email_verified: true } })
  if (!account?.email_verified) throw createError({ statusCode: 403, statusMessage: 'The responsible account must have a verified email address' })
  const body = await readValidatedBody(event, bodySchema.parse)
  return submitPostProposal({ actor, post, article: body.article, baseRevision: body.baseRevision, summary: body.summary })
})

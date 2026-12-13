import { db } from 'hub:db'
import { requireCurrentUserSession } from '~~/server/utils/api'
import { canSubmitHumanProposal, listPostProposals } from '~~/server/utils/postProposals'

export default defineEventHandler(async (event) => {
  const session = await requireCurrentUserSession(event)
  const post = await getPostByIdentifier(db, decodeURIComponent(getRouterParam(event, 'identifier') ?? ''))
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Post not found' })
  const permitted = session.user.role === 'admin'
    || session.user.id === post.user_id
    || await canSubmitHumanProposal(session.user.id, session.user.role, post)
  if (!permitted) throw createError({ statusCode: 403, statusMessage: 'You cannot view proposals for this post' })
  return { items: await listPostProposals(post.id) }
})

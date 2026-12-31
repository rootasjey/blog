import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { assertPostPermission } from '~~/server/utils/postPermissions'
import { getPostByIdentifier } from '~~/server/utils/post'
import { parseCoverLayout } from '~~/shared/utils/cover-layout'

export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const identifier = decodeURIComponent(getRouterParam(event, 'identifier') ?? '')
  const post = await getPostByIdentifier(db, identifier)
  if (!post) throw createError({ statusCode: 404, message: 'Post not found' })
  await assertPostPermission(user, post, 'edit')

  const body = await readBody(event)
  const layout = parseCoverLayout(body?.layout)
  if (!layout || typeof body?.src !== 'string' || !body.src) {
    throw createError({ statusCode: 400, message: 'Invalid cover layout' })
  }
  if (['mp4', 'webm'].includes(post.image_ext?.toLowerCase() ?? '')) {
    throw createError({ statusCode: 400, message: 'Image cover required' })
  }

  const [updated] = await db.update(schema.posts)
    .set({ image_layout: layout, updated_at: new Date().toISOString() })
    .where(and(eq(schema.posts.id, post.id), eq(schema.posts.image_src, body.src)))
    .returning({ id: schema.posts.id })

  if (!updated) throw createError({ statusCode: 409, message: 'Cover changed' })
  return { layout }
})

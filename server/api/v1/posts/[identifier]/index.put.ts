import { apiErrorFromException } from '~~/server/utils/api'
import { db, schema } from 'hub:db'
import { and, eq, ne, sql } from 'drizzle-orm'
import { upsertPostTags } from '~~/server/utils/tags'
import { assertPostPermission } from '~~/server/utils/postPermissions'
import { z } from 'zod'

const updatePostSchema = z.object({
  name: z.string().optional(),
  description: z.string().optional(),
  language: z.string().optional(),
  slug: z.string().optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  tags: z.array(z.any()).optional(),
}).passthrough()

export default defineEventHandler(async (event) => {
  try {
    const user = await requireWriteAccess(event)
    const identifier = decodeURIComponent(getRouterParam(event, 'identifier') ?? '')
    if (!identifier) return apiError(event, 400, 'BAD_REQUEST', 'Post identifier is required')

    const parsedBody = updatePostSchema.safeParse(await readBody(event))
    if (!parsedBody.success) return apiError(event, 400, 'VALIDATION_ERROR', 'Invalid post update payload')
    const body = parsedBody.data
    const apiPost: any = await getPostByIdentifier(db, identifier)
    if (!apiPost) return apiError(event, 404, 'NOT_FOUND', 'Post not found')
    await assertPostPermission(user, apiPost, 'edit')
    const isStatusChange = body.status !== undefined && body.status !== apiPost.status
    const requiresPublishPermission = isStatusChange && (
      user.authMethod === 'api_key'
      || body.status === 'published'
      || apiPost.status === 'published'
    )
    if (requiresPublishPermission) {
      await assertPostPermission(user, apiPost, 'publish')
    }

    if (body.slug && body.slug !== apiPost.slug) {
      const slugExists = await db.query.posts.findFirst({
        where: and(eq(schema.posts.slug, body.slug), ne(schema.posts.id, apiPost.id)),
        columns: { id: true },
      })
      if (slugExists) return apiError(event, 409, 'CONFLICT', `Slug "${body.slug}" already exists`)
    }

    const updateData: Record<string, any> = {}
    if (body.name !== undefined) updateData.name = body.name
    if (body.description !== undefined) updateData.description = body.description
    if (body.language !== undefined) updateData.language = body.language
    if (body.slug !== undefined) updateData.slug = body.slug
    if (body.status !== undefined) {
      updateData.status = body.status
      if (body.status === 'published' && apiPost.status !== 'published') {
        updateData.published_at = new Date().toISOString()
      } else if (body.status !== 'published' && apiPost.status === 'published') {
        updateData.published_at = null
      }
    }

    if (!Object.keys(updateData).length) return apiSuccess(event, { message: 'No changes to update' })

    updateData.updated_at = new Date().toISOString()
    const updateResult = await db.update(schema.posts).set(updateData).where(and(
      eq(schema.posts.id, apiPost.id),
      ...(body.status === undefined ? [] : [eq(schema.posts.status, apiPost.status)]),
    )).run()
    const updatedRows = Number((updateResult as any)?.rowsAffected ?? (updateResult as any)?.meta?.changes ?? (updateResult as any)?.meta?.rows_written ?? 0)
    if (!updatedRows) {
      return apiError(event, body.status === undefined ? 500 : 409,
        body.status === undefined ? 'INTERNAL_ERROR' : 'CONFLICT',
        body.status === undefined ? 'Failed to update post' : 'Post status changed; reload and try again')
    }

    if (body.tags !== undefined) {
      await upsertPostTags(db, apiPost.id, body.tags, event)
    }

    const tagRows = await db
      .select({ tag: schema.tags })
      .from(schema.tags)
      .innerJoin(schema.post_tags, eq(schema.post_tags.tag_id, schema.tags.id))
      .where(eq(schema.post_tags.post_id, apiPost.id))
      .orderBy(sql`post_tags.rowid ASC`)

    const updatedPost = await db.query.posts.findFirst({ where: eq(schema.posts.id, apiPost.id) })
    if (!updatedPost) return apiError(event, 500, 'INTERNAL_ERROR', 'Failed to load updated post')

    const post = convertApiToPost(updatedPost as any, {
      tags: tagRows.map((r: any) => r.tag),
      userName: user.name,
    })

    return apiSuccess(event, post)
  } catch (err: any) {
    console.error('[API v1] PUT /posts/:id error:', err?.message || err)
    return apiErrorFromException(event, err, 'Failed to update post')
  }
})

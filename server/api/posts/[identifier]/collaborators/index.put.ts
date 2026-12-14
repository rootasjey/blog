import { and, eq, sql } from 'drizzle-orm'
import { db, schema } from 'hub:db'
import { z } from 'zod'
import { requireCurrentUserSession } from '~~/server/utils/api'

const bodySchema = z.object({
  userId: z.number().int().positive(),
  canEdit: z.boolean(),
  canPublish: z.boolean().default(false),
  canPropose: z.boolean().default(false),
}).strict().refine(value => !value.canPublish || value.canEdit)

export default defineEventHandler(async (event) => {
  const session = await requireCurrentUserSession(event)
  const post = await getPostByIdentifier(db, decodeURIComponent(getRouterParam(event, 'identifier') ?? ''))
  if (!post) throw createError({ statusCode: 404, statusMessage: 'Post not found' })
  if (session.user.role !== 'admin' && (session.user.id !== post.user_id || session.user.role !== 'writer')) {
    throw createError({ statusCode: 403, statusMessage: 'Only the post owner or an administrator can manage collaborators' })
  }

  const body = await readValidatedBody(event, bodySchema.parse)
  if (body.userId === post.user_id) throw createError({ statusCode: 400, statusMessage: 'The post owner cannot be added as a collaborator' })
  const collaborator = await db.query.users.findFirst({ where: eq(schema.users.id, body.userId) })
  if (!collaborator) throw createError({ statusCode: 404, statusMessage: 'Collaborator not found' })
  if (collaborator.access_role !== 'editor' && collaborator.access_role !== 'writer') {
    throw createError({ statusCode: 400, statusMessage: 'Only editors and writers can collaborate on posts' })
  }
  const existing = await db.query.post_collaborators.findFirst({
    where: and(
      eq(schema.post_collaborators.post_id, post.id),
      eq(schema.post_collaborators.user_id, collaborator.id),
    ),
  })
  const grantsNewPermission = !existing
    || (!existing.can_edit && body.canEdit)
    || (!existing.can_publish && body.canPublish)
    || (!existing.can_propose && body.canPropose)
  if (grantsNewPermission && !collaborator.email_verified) {
    throw createError({ statusCode: 409, statusMessage: 'Email address must be verified before granting collaboration access' })
  }

  const updatedAt = new Date().toISOString()
  if (existing) {
    const conditions = [
      eq(schema.post_collaborators.post_id, post.id),
      eq(schema.post_collaborators.user_id, collaborator.id),
      eq(schema.post_collaborators.can_edit, existing.can_edit),
      eq(schema.post_collaborators.can_publish, existing.can_publish),
      eq(schema.post_collaborators.can_propose, existing.can_propose),
    ]
    if (grantsNewPermission) {
      conditions.push(sql`EXISTS (
        SELECT 1 FROM ${schema.users}
        WHERE ${schema.users.id} = ${collaborator.id}
          AND ${schema.users.email_verified} = 1
      )` as any)
    }
    const result = await db.update(schema.post_collaborators)
      .set({ can_edit: body.canEdit, can_publish: body.canPublish, can_propose: body.canPropose, updated_at: updatedAt })
      .where(and(...conditions))
      .run()
    const changes = Number((result as any)?.meta?.changes ?? (result as any)?.rowsAffected ?? (result as any)?.changes ?? 0)
    if (!changes) throw createError({ statusCode: 409, statusMessage: 'Collaborator permissions changed concurrently or email verification is required' })
  } else {
    const result = await db.run(sql`
      INSERT INTO ${schema.post_collaborators}
        (post_id, user_id, invited_by, can_edit, can_publish, can_propose, updated_at)
      SELECT ${post.id}, ${collaborator.id}, ${session.user.id}, ${body.canEdit ? 1 : 0}, ${body.canPublish ? 1 : 0}, ${body.canPropose ? 1 : 0}, ${updatedAt}
      FROM ${schema.users}
      WHERE ${schema.users.id} = ${collaborator.id}
        AND ${schema.users.email_verified} = 1
      ON CONFLICT (post_id, user_id) DO NOTHING
    `)
    const changes = Number((result as any)?.meta?.changes ?? (result as any)?.rowsAffected ?? (result as any)?.changes ?? 0)
    if (!changes) throw createError({ statusCode: 409, statusMessage: 'Email verification is required or collaborator was assigned concurrently' })
  }

  return { success: true, userId: collaborator.id, canEdit: body.canEdit, canPublish: body.canPublish, canPropose: body.canPropose }
})

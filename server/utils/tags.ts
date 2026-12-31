import type { H3Event } from 'h3'
import { scheduleTagTranslations } from './tagTranslationJobs'
import { matchTagName } from './tagNames'
import { tagSlug } from '~~/shared/utils/tag-localization'
// server/utils/tags.ts
// Utility to upsert tags and update post_tags join table
import { schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import type { ApiTag } from '~~/shared/types/tags'

/**
 * Upsert tags and update post_tags join table for a post.
 * @param db - Database instance
 * @param postId - The post's ID
 * @param tags - Array of { name, category? }
 */
export async function upsertPostTags(
  db: any,
  postId: number,
  tags: Array<{ name: string; category?: string; description?: string }>,
  event?: H3Event,
) {
  const tagIds: number[] = []
  const createdTags: Array<ApiTag> = []

  for (const tag of tags) {
    const title = tag.name.trim()
    const name = tagSlug(title)
    if (!name) throw createError({ statusCode: 400, statusMessage: 'Invalid tag name' })
    const category = tag.category?.trim() || ''
    const description = typeof tag.description === 'string' ? tag.description.trim() : ''

    const existing = await db.query.tags.findFirst({
      where: matchTagName(title),
    })

    if (existing) {
      if (description && description !== existing.description) {
        await db.update(schema.tags).set({ description }).where(eq(schema.tags.id, existing.id)).run()
      }
      tagIds.push(existing.id as number)
      continue
    }

    const inserted = await db.insert(schema.tags).values({
      name,
      title_en: title,
      description_en: description,
      category,
      description,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).run()

    const insertedId = Number((inserted as any)?.lastInsertRowid ?? (inserted as any)?.meta?.last_row_id ?? 0)
    const fetched = insertedId
      ? await db.query.tags.findFirst({ where: eq(schema.tags.id, insertedId) })
      : await db.query.tags.findFirst({ where: eq(schema.tags.name, name) })

    if (fetched?.id) {
      if (event) scheduleTagTranslations(event, fetched)
      tagIds.push(fetched.id as number)
      createdTags.push({
        id: fetched.id as number,
        name: fetched.name,
        title_en: fetched.title_en,
        description_en: fetched.description_en,
        category: fetched.category,
        description: fetched.description ?? '',
        created_at: fetched.created_at,
        updated_at: fetched.updated_at,
      })
    }
  }

  await db.delete(schema.post_tags).where(eq(schema.post_tags.post_id, postId)).run()
  for (const tagId of new Set(tagIds)) {
    await db.insert(schema.post_tags).values({ post_id: postId, tag_id: tagId }).run()
  }

  return createdTags
}

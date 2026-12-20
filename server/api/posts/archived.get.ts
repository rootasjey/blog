// GET /api/posts/archived
import { db, schema } from 'hub:db'
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { containsTextCaseInsensitive } from '~~/server/utils/textSearch'
import { parsePagination } from '~~/server/utils/api'
import type { ApiPost, Post } from '~~/shared/types/post'
import { convertApiToPost } from '~~/server/utils/post'

export default defineEventHandler(async (event) => {
  const session = await requireUserSession(event)
  const query = getQuery(event)
  const search = query.search as string
  const userId = session.user.id
  const { limit, offset } = parsePagination(query, 25)
  const tagQuery = query.tag as string | string[] | undefined
  const requestedTags = tagQuery ? (Array.isArray(tagQuery) ? tagQuery : [tagQuery]) : []

  const conditions = [eq(schema.posts.user_id, userId), eq(schema.posts.status, 'archived')]
  if (search && search.trim()) {
    const searchTerm = search.trim()
    conditions.push(or(
      containsTextCaseInsensitive(schema.posts.name, searchTerm),
      containsTextCaseInsensitive(schema.posts.description, searchTerm),
    )!)
  }
  if (requestedTags.length) {
    conditions.push(sql`EXISTS (SELECT 1 FROM ${schema.post_tags} INNER JOIN ${schema.tags} ON ${schema.tags.id} = ${schema.post_tags.tag_id} WHERE ${schema.post_tags.post_id} = ${schema.posts.id} AND ${inArray(schema.tags.name, requestedTags)})`)
  }

  const resultRows = await db
    .select({ post: schema.posts })
    .from(schema.posts)
    .where(and(...conditions))
    .orderBy(desc(schema.posts.created_at), desc(schema.posts.id))
    .limit(limit)
    .offset(offset)

  const archivedPosts: Post[] = []
  for (const { post: apiPost } of resultRows as Array<{ post: ApiPost }>) {
    const tagRows = await db
      .select({ tag: schema.tags })
      .from(schema.tags)
      .innerJoin(schema.post_tags, eq(schema.post_tags.tag_id, schema.tags.id))
      .where(eq(schema.post_tags.post_id, apiPost.id))
      .orderBy(sql`post_tags.rowid ASC`)

    const tags = tagRows.map((row: any) => row.tag)

    const archivedPost = convertApiToPost(apiPost, {
      tags,
      userName: session.user.name,
    })

    archivedPosts.push(archivedPost)
  }

  return archivedPosts
})

import { blob } from 'hub:blob'
import { db, schema } from 'hub:db'
import { and, desc, eq } from 'drizzle-orm'
import { localizedTagTitle } from '~~/shared/utils/tag-localization'
import { parseCoverLayout } from '~~/shared/utils/cover-layout'
import profile from '#site-profile'
import { formatRecipe, recipeBlocks, recipeSchema } from '~~/shared/recipe'

export default defineEventHandler(async () => {
  if (!profile.features.recipes) throw createError({ statusCode: 404 })
  const published = and(
    eq(schema.posts.status, 'published'),
    eq(schema.posts.language, 'fr'),
  )
  const posts = await db
    .select({
      id: schema.posts.id,
      name: schema.posts.name,
      description: schema.posts.description,
      slug: schema.posts.slug,
      blob_path: schema.posts.blob_path,
      image_src: schema.posts.image_src,
      image_layout: schema.posts.image_layout,
    })
    .from(schema.posts)
    .where(published)
    .orderBy(desc(schema.posts.published_at), desc(schema.posts.id))
  if (!posts.length) return []
  const tags = await db
    .select({ id: schema.post_tags.post_id, tag: schema.tags })
    .from(schema.post_tags)
    .innerJoin(schema.posts, eq(schema.posts.id, schema.post_tags.post_id))
    .innerJoin(schema.tags, eq(schema.tags.id, schema.post_tags.tag_id))
    .where(published)
  const byPost = new Map<number, Set<string>>()
  for (const { id, tag } of tags) {
    const names = byPost.get(id) ?? new Set<string>()
    names.add(localizedTagTitle(tag, 'fr'))
    byPost.set(id, names)
  }
  const cards = []
  for (const post of posts) {
    if (!post.blob_path) continue
    const file = await blob.get(post.blob_path)
    if (!file) continue
    let doc: unknown
    try {
      doc = JSON.parse(await file.text())
    } catch (error) {
      if (error instanceof SyntaxError) continue
      throw error
    }
    const parsed = recipeSchema.safeParse(recipeBlocks(doc)[0])
    if (!parsed.success) continue
    const names = Array.from(byPost.get(post.id) ?? [])
    const { time, ingredients } = formatRecipe(parsed.data)
    cards.push({
      id: String(post.id),
      title: post.name,
      intro: post.description ?? '',
      image: post.image_src || profile.icon || '',
      layout: parseCoverLayout(post.image_layout),
      time,
      ingredients,
      kind: names[0] ?? 'Recettes',
      tags: names,
      href: '/fr/posts/' + encodeURIComponent(post.slug),
    })
  }
  return cards
})

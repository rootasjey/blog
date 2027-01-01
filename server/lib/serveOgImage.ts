import { eq, and, count } from 'drizzle-orm'
import profile from '#site-profile'
import type { H3Event } from 'h3'
import { blob } from 'hub:blob'
import { db } from 'hub:db'
import { renderOgHtml } from '~~/server/utils/og'
import { serveImageUrl } from '~~/server/utils/serveImageUrl'
import { posts, users, tags, post_tags } from '~~/server/db/schema'

export async function serveOgImage(event: H3Event, type?: string, slug?: string) {
  if (!type || !slug) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing type or slug parameter',
    })
  }

  // Validate type
  if (!['home', 'post', 'author', 'tag'].includes(type)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid OG type. Must be: home, post, author, or tag',
    })
  }

  // Validate slug format (should end with .png)
  if (!/\.png$/.test(slug)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid slug format. Must end with .png',
    })
  }

  // Remove .png extension from slug
  const slugWithoutExt = slug.replace(/\.png$/, '')
  const styleVersion = useRuntimeConfig().public.ogStyleVersion || '1'

  const cacheKey = `og/${profile.id}/v${styleVersion}/${type}/${slug}`
  const cacheControl = 'public, max-age=3600, stale-while-revalidate=86400'
  try {
    const cached = await blob.head(cacheKey)
    if (cached && Date.now() - new Date(cached.uploadedAt).getTime() < 7 * 86400_000) {
      setHeader(event, 'Cache-Control', cacheControl)
      return await blob.serve(event, cacheKey)
    }
  } catch (error) {
    console.warn('OG cache read failed', error)
  }

  // Keep missing resources as 404s, even when rendering is unavailable.
  const data = await fetchOgData(type, slugWithoutExt)
  let image: Buffer
  try {
    const { page } = await hubBrowser(event, { keepAlive: 30 })
    await page.setViewport({ width: 1200, height: 630 })
    await page.setContent(renderOgHtml(type, data), { waitUntil: 'networkidle0' })
    image = Buffer.from(await page.screenshot({ type: 'png' }))
  } catch (error) {
    console.warn('OG rendering unavailable', error)
    const fallback = await useStorage('assets:server').getItemRaw(`og-${profile.id}.png`)
    if (!fallback) throw createError({ statusCode: 503 })
    setHeader(event, 'Cache-Control', 'no-store')
    setHeader(event, 'Content-Type', 'image/png')
    return Buffer.from(fallback)
  }

  try {
    await blob.put(cacheKey, image, { contentType: 'image/png' })
  } catch (error) {
    console.warn('OG cache write failed', error)
  }
  setHeader(event, 'Content-Type', 'image/png')
  setHeader(event, 'Cache-Control', cacheControl)
  return image
}

/**
 * Fetch data for OG image generation based on type and slug
 */
async function fetchOgData(type: string, slug: string): Promise<any> {
  switch (type) {
    case 'home': {
      // Get total published posts count
      const postCountResult = await db
        .select({ count: count() })
        .from(posts)
        .where(eq(posts.status, 'published'))

      return {
        title: profile.siteName,
        description: profile.description,
        postCount: postCountResult[0]?.count || 0,
      }
    }

    case 'post': {
      // Fetch post with author and tags (include image and updated_at)
      const post = await db
        .select({
          id: posts.id,
          name: posts.name,
          description: posts.description,
          publishedAt: posts.published_at,
          authorName: users.name,
          authorAvatar: users.avatar,
          imageSrc: posts.image_src,
          updatedAt: posts.updated_at,
        })
        .from(posts)
        .innerJoin(users, eq(posts.user_id, users.id))
        .where(and(eq(posts.slug, slug), eq(posts.status, 'published')))
        .limit(1)

      const postRow = post[0]
      if (!postRow) {
        throw createError({
          statusCode: 404,
          statusMessage: 'Post not found',
        })
      }

      // Fetch tags for this post
      const postTags = await db
        .select({ name: tags.name })
        .from(post_tags)
        .innerJoin(tags, eq(post_tags.tag_id, tags.id))
        .where(eq(post_tags.post_id, postRow.id))
        .limit(4)

      // Build absolute cover URL with resize modifiers (1200x630)
      const coverSrc = postRow.imageSrc || undefined
      const coverUrlRaw = coverSrc ? serveImageUrl(coverSrc) : undefined
      const coverUrl = coverUrlRaw
        ? (coverUrlRaw.includes('?') ? (coverUrlRaw + '&w=1200&h=630&fit=cover') : (coverUrlRaw + '?w=1200&h=630&fit=cover'))
        : undefined

      const avatarUrl = serveImageUrl(postRow.authorAvatar)
      console.log('[OG Post] Raw avatar:', postRow.authorAvatar, '-> Resolved:', avatarUrl)

      return {
        title: postRow.name,
        description: postRow.description || '',
        author: {
          name: postRow.authorName,
          avatar: avatarUrl || undefined,
        },
        publishedAt: postRow.publishedAt || undefined,
        tags: postTags.map((t: { name: string }) => t.name),
        cover: coverUrl,
        updatedAt: postRow.updatedAt || undefined,
      }
    }

    case 'author': {
      // Fetch author by name (slug is author name)
      const author = await db
        .select({
          id: users.id,
          name: users.name,
          avatar: users.avatar,
          biography: users.biography,
          job: users.job,
          location: users.location,
        })
        .from(users)
        .where(eq(users.name, slug))
        .limit(1)

      const authorRow = author[0]
      if (!authorRow) {
        throw createError({
          statusCode: 404,
          statusMessage: 'Author not found',
        })
      }

      // Count author's published posts
      const postCountResult = await db
        .select({ count: count() })
        .from(posts)
        .where(and(
          eq(posts.user_id, authorRow.id),
          eq(posts.status, 'published')
        ))

      const avatarUrl = serveImageUrl(authorRow.avatar)
      console.log('[OG Author] Raw avatar:', authorRow.avatar, '-> Resolved:', avatarUrl)

      return {
        name: authorRow.name,
        avatar: avatarUrl || undefined,
        biography: authorRow.biography,
        job: authorRow.job || undefined,
        location: authorRow.location || undefined,
        postCount: postCountResult[0]?.count || 0,
      }
    }

    case 'tag': {
      // Fetch tag by name
      const tag = await db
        .select({
          id: tags.id,
          name: tags.name,
          description: tags.description,
          category: tags.category,
        })
        .from(tags)
        .where(eq(tags.name, slug))
        .limit(1)

      const tagRow = tag[0]
      if (!tagRow) {
        throw createError({
          statusCode: 404,
          statusMessage: 'Tag not found',
        })
      }

      // Count posts with this tag
      const postCountResult = await db
        .select({ count: count() })
        .from(post_tags)
        .innerJoin(posts, eq(post_tags.post_id, posts.id))
        .where(and(
          eq(post_tags.tag_id, tagRow.id),
          eq(posts.status, 'published')
        ))

      return {
        name: tagRow.name,
        description: tagRow.description,
        category: tagRow.category,
        postCount: postCountResult[0]?.count || 0,
      }
    }

    default:
      throw createError({
        statusCode: 400,
        statusMessage: 'Invalid OG type',
      })
  }
}

import { resolveSiteProfile } from '~~/shared/site-profiles'
import type { Post } from '~~/shared/types/post'

export function useJsonld() {
  const config = useRuntimeConfig()
  const siteUrl = config.public.siteUrl
  const profile = resolveSiteProfile(config.public.siteProfile)

  function website() {
    return {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: profile.siteName,
      url: siteUrl,
      description: profile.description,
    }
  }

  function article(post: Post) {
    const rawSrc = post.image?.src
    const imageUrl = rawSrc
      ? `${siteUrl}${rawSrc.startsWith('/') ? '' : '/'}${rawSrc}`
      : `${siteUrl}/og/post/${post.slug}.png`

    const authorName = (post.user as { name?: string } | undefined)?.name || profile.siteName

    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.name,
      description: post.description || '',
      url: `${siteUrl}/posts/${post.slug}`,
      image: imageUrl,
      datePublished: post.publishedAt || post.createdAt,
      dateModified: post.updatedAt || post.publishedAt || post.createdAt,
      author: {
        '@type': 'Person',
        name: authorName,
      },
    }
  }

  function breadcrumbList(items: { name: string; url: string }[]) {
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        item: `${siteUrl}${item.url}`,
      })),
    }
  }

  return { website, article, breadcrumbList }
}

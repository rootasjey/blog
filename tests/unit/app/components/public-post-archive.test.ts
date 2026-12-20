import { afterEach, describe, expect, it } from 'vitest'
import { clearNuxtState } from '#app'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import PublicPostArchive from '../../../../app/components/PublicPostArchive.vue'
import type { Post } from '../../../../shared/types/post'

mockNuxtImport('useI18n', () => () => ({
  $ts: (key: string) => key,
  $getLocale: () => 'en',
}))

const posts = Array.from({ length: 18 }, (_, index) => ({
  id: index + 1,
  name: `Article ${index + 1}`,
  slug: `article-${index + 1}`,
  createdAt: '2026-01-01',
  tags: [],
})) as Post[]

describe('public post archive', () => {
  afterEach(() => clearNuxtState('public-post-archive-visible-count'))

  it('shows 12 posts and keeps the expanded list when the component is remounted', async () => {
    const first = await mountSuspended(PublicPostArchive, { props: { posts } })
    expect(first.findAll('.site-public-post')).toHaveLength(12)
    await first.get('button').trigger('click')
    expect(first.findAll('.site-public-post')).toHaveLength(18)
    first.unmount()

    const returned = await mountSuspended(PublicPostArchive, { props: { posts } })
    expect(returned.findAll('.site-public-post')).toHaveLength(18)
    returned.unmount()
  })
})

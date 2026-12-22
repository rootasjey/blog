import { describe, expect, it } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import NewsletterSubscription from '../../../../app/components/NewsletterSubscription.vue'
import CollectionIntro from '../../../../app/components/CollectionIntro.vue'
import { resolveSiteProfile } from '../../../../shared/site-profiles'

mockNuxtImport('useI18n', () => () => ({
  $ts: (key: string) => key,
  $getLocale: () => 'fr',
}))

describe('public site features', () => {
  const site = resolveSiteProfile(process.env.ENEID_SITE_PROFILE)

  it('only shows the form when the site accepts newsletter subscriptions', async () => {
    const newsletter = await mountSuspended(NewsletterSubscription)
    expect(newsletter.find('form').exists()).toBe(site.features.newsletter)
    newsletter.unmount()
  })

  it('uses the selected site identity in collection headings', async () => {
    const intro = await mountSuspended(CollectionIntro, {
      props: { title: 'Articles', description: 'Introduction' },
    })
    expect(intro.get('img').attributes('src')).toBe(site.homeIdentity.avatar)
    expect(intro.get('img').attributes('alt')).toBe(site.homeIdentity.fr.name)
    intro.unmount()
  })
})

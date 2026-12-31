// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { resolveSiteProfile } from '../../shared/site-profiles'
import { DEFAULT_HOME_IDENTITY } from '../../shared/types/home-identity'

describe('Énéide site profiles', () => {
  it('keeps Corpinot as the unchanged default', () => {
    expect(resolveSiteProfile()).toMatchObject({
      id: 'corpinot',
      siteName: 'Corpinot',
      features: { newsletter: true, portfolio: true, donations: true, membership: true, sampleContent: true },
      homeIdentity: DEFAULT_HOME_IDENTITY,
    })
    expect(resolveSiteProfile('unknown').id).toBe('corpinot')
  })

  it('starts the second blog with its own identity and a clean slate', () => {
    const profile = resolveSiteProfile('journal')
    expect(profile).toMatchObject({ id: 'journal', siteName: 'Meriwellness', icon: '/icons/journal.svg' })
    expect(profile.features).toEqual({
      recipes: true,
      newsletter: false,
      portfolio: false,
      donations: false,
      membership: false,
      sampleContent: false,
    })
    expect(profile.noIndex).toBe(true)
    expect(profile.aboutCover).toBeUndefined()
    expect(profile.homeIdentity.avatar).toBe('/icons/journal.svg')
    expect(profile.recommendations.items).toEqual([])
    expect(JSON.stringify(profile)).not.toMatch(/corpinot|jérémie/i)
  })
})

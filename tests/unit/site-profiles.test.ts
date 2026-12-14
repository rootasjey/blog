// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { resolveSiteProfile } from '../../shared/site-profiles'
import { DEFAULT_HOME_IDENTITY } from '../../shared/types/home-identity'

describe('Enéid site profiles', () => {
  it('keeps Corpinot as the unchanged default', () => {
    expect(resolveSiteProfile()).toMatchObject({
      id: 'corpinot',
      siteName: 'Corpinot',
      homeIdentity: DEFAULT_HOME_IDENTITY,
    })
    expect(resolveSiteProfile('unknown').id).toBe('corpinot')
  })

  it('starts the second blog with its own identity and a clean slate', () => {
    const profile = resolveSiteProfile('journal')
    expect(profile).toMatchObject({ id: 'journal', siteName: 'Meriwellness', icon: '/icons/journal.svg' })
    expect(profile.homeIdentity.avatar).toBe('/icons/journal.svg')
    expect(profile.recommendations.items).toEqual([])
    expect(JSON.stringify(profile)).not.toMatch(/corpinot|jérémie/i)
  })
})

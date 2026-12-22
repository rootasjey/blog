import corpinot from '../sites/corpinot'
import journal from '../sites/journal'

// Only Nuxt's build configuration imports the registry. The app imports #site-profile.
const profiles = [corpinot, journal]

export function resolveSiteProfile(id?: string) {
  return profiles.find(profile => profile.id === id) ?? corpinot
}

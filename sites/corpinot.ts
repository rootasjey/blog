import type { SiteProfile } from '../shared/types/site-profile'
import { DEFAULT_HOME_IDENTITY } from '../shared/types/home-identity'
import { DEFAULT_SITE_BRAND_NAME } from '../shared/types/site-settings'
import { DEFAULT_ABOUT_PAGE_CONTENT, DEFAULT_RECOMMENDATIONS_CONTENT } from '../shared/types/public-page-content'

const corpinot: SiteProfile = {
  id: 'corpinot',
  siteName: 'Corpinot',
  brandName: DEFAULT_SITE_BRAND_NAME,
  title: 'Corpinot - Personal Toughts, Shared Openly',
  description: 'Personal thoughts shared openly on Corpinot',
  archiveDescription: {
    fr: 'Essais, observations et notes de travail sur le design, la création et le langage des produits numériques. C’est ici que les idées prennent forme avant de devenir pratique.',
    en: 'Essays, observations, and process notes on design, creative work, and the evolving language of digital products. This is where ideas take shape before they become practice.',
  },
  themeColor: '#0BA6DF',
  homeIdentity: DEFAULT_HOME_IDENTITY,
  about: DEFAULT_ABOUT_PAGE_CONTENT,
  recommendations: DEFAULT_RECOMMENDATIONS_CONTENT,
  aboutCover: '/images/corpinot-cover.jpeg',
  footer: {
    name: 'Jérémie CORPINOT',
    url: 'https://github.com/rootasjey',
    repository: 'https://github.com/rootasjey/corpinot',
  },
  features: {
    newsletter: true,
    portfolio: true,
    donations: true,
    membership: true,
    sampleContent: true,
  },
  useDefaultSeo: true,
}

export default corpinot

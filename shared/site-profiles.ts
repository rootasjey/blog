import { DEFAULT_HOME_IDENTITY, type HomeIdentity } from './types/home-identity'
import { DEFAULT_SITE_BRAND_NAME } from './types/site-settings'
import { DEFAULT_ABOUT_PAGE_CONTENT, DEFAULT_RECOMMENDATIONS_CONTENT, type AboutPageContent, type RecommendationsContent } from './types/public-page-content'

const journalName = 'Meriwellness'
const journalIcon = '/icons/journal.svg'
const journalDescription = 'Un espace pour écrire et partager.'

const journalAbout: AboutPageContent = {
  fr: {
    heading: 'À propos', mainTitle: journalName, intro: journalDescription, description: '',
    openSourceHeading: 'Le site', openSourceText: 'Ce blog utilise le moteur Enéid.',
    faqHeading: 'Questions fréquentes', faq: [], contactHeading: 'Contact', contactText: '',
  },
  en: {
    heading: 'About', mainTitle: journalName, intro: 'A place to write and share.', description: '',
    openSourceHeading: 'The site', openSourceText: 'This blog runs on Enéid.',
    faqHeading: 'Frequently asked questions', faq: [], contactHeading: 'Contact', contactText: '',
  },
}

const journalHome: HomeIdentity = {
  avatar: journalIcon,
  fr: { name: journalName, description: journalDescription },
  en: { name: journalName, description: 'A place to write and share.' },
}

const journalRecommendations: RecommendationsContent = {
  fr: { title: 'Recommandations', description: '' },
  en: { title: 'Recommendations', description: '' },
  items: [],
}

const corpinot = {
  id: 'corpinot',
  siteName: 'Corpinot',
  brandName: DEFAULT_SITE_BRAND_NAME,
  title: 'Corpinot - Personal Toughts, Shared Openly',
  description: 'Personal thoughts shared openly on Corpinot',
  themeColor: '#0BA6DF',
  homeIdentity: DEFAULT_HOME_IDENTITY,
  about: DEFAULT_ABOUT_PAGE_CONTENT,
  recommendations: DEFAULT_RECOMMENDATIONS_CONTENT,
} as const

const journal = {
  id: 'journal',
  siteName: journalName,
  brandName: journalName,
  title: journalName,
  description: journalDescription,
  themeColor: '#795242',
  icon: journalIcon,
  homeIdentity: journalHome,
  about: journalAbout,
  recommendations: journalRecommendations,
} as const

export function resolveSiteProfile(id?: string) {
  return id === 'journal' ? journal : corpinot
}

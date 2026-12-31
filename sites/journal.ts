import type { SiteProfile } from '../shared/types/site-profile'
import type { HomeIdentity } from '../shared/types/home-identity'
import type { AboutPageContent, RecommendationsContent } from '../shared/types/public-page-content'

const journalName = 'Meriwellness'
const journalIcon = '/icons/journal.svg'
const journalDescription = 'Un espace pour écrire et partager.'

const journalAbout: AboutPageContent = {
  fr: {
    heading: 'À propos', mainTitle: journalName, intro: journalDescription, description: '',
    openSourceHeading: 'Le site', openSourceText: 'Ce blog utilise le moteur Énéide.',
    faqHeading: 'Questions fréquentes', faq: [], contactHeading: 'Contact', contactText: '',
  },
  en: {
    heading: 'About', mainTitle: journalName, intro: 'A place to write and share.', description: '',
    openSourceHeading: 'The site', openSourceText: 'This blog runs on Énéide.',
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

const journal: SiteProfile = {
  id: 'journal',
  siteName: journalName,
  brandName: journalName,
  title: journalName,
  description: journalDescription,
  archiveDescription: {
    fr: 'Les articles de Meriwellness.',
    en: 'Articles from Meriwellness.',
  },
  themeColor: '#795242',
  icon: journalIcon,
  homeIdentity: journalHome,
  about: journalAbout,
  recommendations: journalRecommendations,
  noIndex: true,
  footer: { name: journalName, tagline: 'Énéide' },
  features: {
    recipes: true,
    newsletter: false,
    portfolio: false,
    donations: false,
    membership: false,
    sampleContent: false,
  },
  useDefaultSeo: false,
}

export default journal

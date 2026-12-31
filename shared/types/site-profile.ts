import type { HomeIdentity } from './home-identity'
import type { AboutPageContent, LocalizedText, RecommendationsContent } from './public-page-content'

export interface SiteProfile {
  id: string
  siteName: string
  brandName: string
  title: string
  description: string
  archiveDescription: LocalizedText
  themeColor: string
  icon?: string
  aboutCover?: string
  noIndex?: boolean
  homeIdentity: HomeIdentity
  about: AboutPageContent
  recommendations: RecommendationsContent
  footer: { name: string; url?: string; tagline?: string; repository?: string }
  features: {
    recipes?: boolean
    newsletter: boolean
    portfolio: boolean
    donations: boolean
    membership: boolean
    sampleContent: boolean
  }
  useDefaultSeo: boolean
}

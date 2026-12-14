import { db, schema } from 'hub:db'
import { blob } from 'hub:blob'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import type { HomeIdentity } from '~~/shared/types/home-identity'
import { DEFAULT_HOME_POST_SECTIONS, type HomePostSectionsContent } from '~~/shared/types/home-post-sections'
import { resolveSiteProfile } from '~~/shared/site-profiles'
import { isSafeStaticRichTextHref, type StaticRichTextNode } from '~~/shared/types/static-rich-text'
import {
  type AboutPageContent,
  type RecommendationsContent,
} from '~~/shared/types/public-page-content'

export const SOCIALS_KEY = 'socials'
export const SITE_BRAND_NAME_KEY = 'siteBrandName'
export const HOME_IDENTITY_KEY = 'homeIdentity'
export const HOME_POST_SECTIONS_KEY = 'homePostSections'
export const RECOMMENDATIONS_CONTENT_KEY = 'recommendationsContent'
export const ABOUT_PAGE_CONTENT_KEY = 'aboutPageContent'
export const siteBrandNameSchema = z.string().trim().min(1).max(80)

function isValidStaticRichText(value: unknown, maxLength: number): value is StaticRichTextNode {
  if (!value || typeof value !== 'object') return false
  let textLength = 0
  let nodeCount = 0
  const visit = (node: unknown, depth: number): boolean => {
    if (!node || typeof node !== 'object' || depth > 12 || ++nodeCount > 200) return false
    const current = node as Record<string, unknown>
    const allowed = ['doc', 'paragraph', 'text', 'hardBreak', 'bulletList', 'orderedList', 'listItem']
    if (typeof current.type !== 'string' || !allowed.includes(current.type)) return false
    if (current.type === 'text') {
      if (typeof current.text !== 'string') return false
      textLength += current.text.length
      if (current.marks !== undefined) {
        if (!Array.isArray(current.marks)) return false
        for (const mark of current.marks) {
          if (!mark || typeof mark !== 'object') return false
          const typedMark = mark as Record<string, unknown>
          if (!['bold', 'italic', 'strike', 'link'].includes(String(typedMark.type))) return false
          if (typedMark.type === 'link' && (!typedMark.attrs || typeof typedMark.attrs !== 'object' || !isSafeStaticRichTextHref((typedMark.attrs as Record<string, unknown>).href))) return false
        }
      }
    }
    if (current.content !== undefined) {
      if (!Array.isArray(current.content) || !current.content.every(child => visit(child, depth + 1))) return false
    }
    return true
  }
  return (value as Record<string, unknown>).type === 'doc' && visit(value, 0) && textLength <= maxLength
}

function staticRichTextSchema(maxLength: number) {
  return z.union([
    z.string().max(maxLength),
    z.custom<StaticRichTextNode>(value => isValidStaticRichText(value, maxLength), 'Invalid rich text content'),
  ])
}

export const homeIdentitySchema = z.object({
  avatar: z.string().max(500).refine(value => value.startsWith('/') || /^https:\/\//i.test(value), 'Invalid avatar URL'),
  fr: z.object({ name: z.string().trim().min(1).max(100), description: staticRichTextSchema(4000) }),
  en: z.object({ name: z.string().trim().min(1).max(100), description: staticRichTextSchema(4000) }),
}).strict()

const homePostSectionSchema = z.object({
  title: z.object({ fr: z.string().trim().min(1).max(100), en: z.string().trim().min(1).max(100) }).strict(),
  includeTags: z.array(z.string().trim().min(1).max(100)).max(20),
  excludeTags: z.array(z.string().trim().min(1).max(100)).max(20),
  tagMatch: z.enum(['any', 'all']),
}).strict()

export const homePostSectionsSchema = z.object({
  featuredPosts: homePostSectionSchema,
  recentPosts: homePostSectionSchema,
}).strict()

const localizedTextSchema = z.object({
  fr: z.string().trim().min(1).max(1000),
  en: z.string().trim().min(1).max(1000),
}).strict()

const localizedRecommendationSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: staticRichTextSchema(2000),
}).strict()

const idSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,49}$/)
const imageSourceSchema = z.string().trim().min(1).max(500).refine(
  value => value.startsWith('/') || /^https:\/\//i.test(value),
  'Image must be a site path or HTTPS URL',
)

export const recommendationsContentSchema = z.object({
  fr: localizedRecommendationSchema,
  en: localizedRecommendationSchema,
  items: z.array(z.object({
    id: idSchema,
    name: localizedTextSchema,
    description: localizedTextSchema,
    href: z.string().url().max(500).refine(value => value.startsWith('https://'), 'Link must use HTTPS'),
    icon: imageSourceSchema,
  }).strict()).max(12),
}).strict().superRefine((value, context) => {
  const ids = value.items.map(item => item.id)
  if (new Set(ids).size !== ids.length) context.addIssue({ code: 'custom', path: ['items'], message: 'Recommendation IDs must be unique' })
})

const aboutLocaleSchema = z.object({
  heading: z.string().trim().min(1).max(120),
  mainTitle: z.string().trim().min(1).max(500),
  intro: staticRichTextSchema(4000),
  description: staticRichTextSchema(4000),
  openSourceHeading: z.string().trim().min(1).max(200),
  openSourceText: staticRichTextSchema(4000),
  faqHeading: z.string().trim().min(1).max(120),
  faq: z.array(z.object({
    id: idSchema,
    question: localizedTextSchema,
    answer: z.object({ fr: staticRichTextSchema(1000), en: staticRichTextSchema(1000) }).strict(),
  }).strict()).max(20),
  contactHeading: z.string().trim().min(1).max(200),
  contactText: staticRichTextSchema(2000),
}).strict()

export const aboutPageContentSchema = z.object({
  fr: aboutLocaleSchema,
  en: aboutLocaleSchema,
}).strict().superRefine((value, context) => {
  for (const locale of ['fr', 'en'] as const) {
    const ids = value[locale].faq.map(item => item.id)
    if (new Set(ids).size !== ids.length) context.addIssue({ code: 'custom', path: [locale, 'faq'], message: 'FAQ IDs must be unique' })
  }
})

type ParsedHomeIdentity = z.infer<typeof homeIdentitySchema>

export const socialLinkSchema = z.object({
  platform: z.string().min(1),
  url: z.string().url(),
  label: z.string().optional(),
  order: z.number().optional(),
  enabled: z.boolean().optional(),
})

export const socialsSchema = z.array(socialLinkSchema)

export type SocialLink = z.infer<typeof socialLinkSchema>

export async function getSettingValue<T = unknown>(key: string, fallback: T): Promise<T> {
  const existing = await db.query.site_settings.findFirst({ where: eq(schema.site_settings.key, key) })
  if (!existing?.value) return fallback
  try {
    return JSON.parse(existing.value) as T
  } catch (error) {
    console.error('Failed to parse site setting', key, error)
    return fallback
  }
}

export async function setSettingValue(key: string, value: unknown) {
  const serialized = JSON.stringify(value)
  const existing = await db.query.site_settings.findFirst({ where: eq(schema.site_settings.key, key) })

  if (existing) {
    await db
      .update(schema.site_settings)
      .set({ value: serialized, updated_at: new Date().toISOString() })
      .where(eq(schema.site_settings.id, existing.id))
      .run()
    return
  }

  await db
    .insert(schema.site_settings)
    .values({ key, value: serialized, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .run()
}

export async function getSocials(): Promise<SocialLink[]> {
  return getSettingValue<SocialLink[]>(SOCIALS_KEY, [])
}

export async function getSiteBrandName(): Promise<string> {
  const fallback = resolveSiteProfile(useRuntimeConfig().public.siteProfile).brandName
  const value = await getSettingValue<unknown>(SITE_BRAND_NAME_KEY, fallback)
  const parsed = siteBrandNameSchema.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export async function setSiteBrandName(name: string) {
  await setSettingValue(SITE_BRAND_NAME_KEY, siteBrandNameSchema.parse(name))
}

export async function setSocials(socials: SocialLink[]) {
  socialsSchema.parse(socials)
  await setSettingValue(SOCIALS_KEY, socials)
}

export async function getHomeIdentity(): Promise<HomeIdentity> {
  const fallback = resolveSiteProfile(useRuntimeConfig().public.siteProfile).homeIdentity
  const value = await getSettingValue<unknown>(HOME_IDENTITY_KEY, fallback)
  const parsed = homeIdentitySchema.safeParse(value)
  return parsed.success ? parsed.data : fallback
}

export async function setHomeIdentity(identity: ParsedHomeIdentity) {
  const parsed = homeIdentitySchema.parse(identity)
  const existing = await getHomeIdentity()
  await setSettingValue(HOME_IDENTITY_KEY, parsed)
  const previousPath = existing.avatar.replace(/^\/+/, '')
  if (existing.avatar !== parsed.avatar && previousPath.startsWith('site/home/identity/')) {
    try {
      await blob.del(previousPath)
    } catch (error) {
      console.warn('Failed to remove replaced home avatar', error)
    }
  }
}

export async function getHomePostSections(): Promise<HomePostSectionsContent> {
  const value = await getSettingValue<unknown>(HOME_POST_SECTIONS_KEY, DEFAULT_HOME_POST_SECTIONS)
  const parsed = homePostSectionsSchema.safeParse(value)
  return parsed.success ? parsed.data : DEFAULT_HOME_POST_SECTIONS
}

export async function setHomePostSections(content: HomePostSectionsContent) {
  await setSettingValue(HOME_POST_SECTIONS_KEY, homePostSectionsSchema.parse(content))
}

export async function getRecommendationsContent(): Promise<RecommendationsContent> {
  const fallback = resolveSiteProfile(useRuntimeConfig().public.siteProfile).recommendations
  const value = await getSettingValue<unknown>(RECOMMENDATIONS_CONTENT_KEY, fallback)
  const parsed = recommendationsContentSchema.safeParse(value)
  return parsed.success ? parsed.data as RecommendationsContent : fallback
}

export async function setRecommendationsContent(content: RecommendationsContent) {
  await setSettingValue(RECOMMENDATIONS_CONTENT_KEY, recommendationsContentSchema.parse(content))
}

export async function getAboutPageContent(): Promise<AboutPageContent> {
  const fallback = resolveSiteProfile(useRuntimeConfig().public.siteProfile).about
  const value = await getSettingValue<unknown>(ABOUT_PAGE_CONTENT_KEY, fallback)
  const parsed = aboutPageContentSchema.safeParse(value)
  return parsed.success ? parsed.data as AboutPageContent : fallback
}

export async function setAboutPageContent(content: AboutPageContent) {
  await setSettingValue(ABOUT_PAGE_CONTENT_KEY, aboutPageContentSchema.parse(content))
}

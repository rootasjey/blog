import type { Tag } from '../types/tags'

export const tagLanguages = ['en', 'fr', 'es', 'de', 'it'] as const
export type TagLanguage = typeof tagLanguages[number]
export type TagField = `${'title' | 'description'}_${TagLanguage}`
export type TagTranslations = Partial<Record<TagField, string>>

export function tagLanguage(locale: string): TagLanguage {
  return tagLanguages.find(code => code === locale) ?? 'en'
}

export function localizedTagTitle(tag: Tag, locale: string): string {
  return tag[`title_${tagLanguage(locale)}`]?.trim() || tag.title_en?.trim() || tag.title_fr?.trim() || tag.name
}

export function localizedTagDescription(tag: Tag, locale: string): string {
  return tag[`description_${tagLanguage(locale)}`]?.trim() || tag.description_en?.trim()
    || tag.description_fr?.trim() || tag.description || ''
}

// Keep links to merged topics working, including links in previously shared posts.
export function resolveTagName(name: string) {
  const key = name.trim().toLowerCase()
  if (key === 'ia') return 'ai'
  if (key === 'jeux vidéo') return 'video games'
  return name.trim()
}

export function tagSlug(title: string) {
  const normalized = resolveTagName(title).toLowerCase()
  // These names are also used as switches by the homepage.
  if (['featured post', 'featured project', 'top pinned'].includes(normalized)) return normalized
  return normalized.normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function tagTitles(tag: Tag) {
  return [tag.name, ...tagLanguages.map(code => tag[`title_${code}`]?.trim() || '')].filter(Boolean)
}

export function missingTagLanguages(tag: TagTranslations) {
  return tagLanguages.filter(code => !tag[`title_${code}`]?.trim()
    || (tag.description_en?.trim() && !tag[`description_${code}`]?.trim()))
}

export function tagTranslationFields(tag: TagTranslations, original?: TagTranslations) {
  const fields: TagTranslations = {}
  for (const code of tagLanguages) {
    for (const key of [`title_${code}`, `description_${code}`] as const) {
      if (typeof tag[key] !== 'string') continue
      // An unchanged empty field may already have been translated on the server.
      const value = tag[key].trim()
      if (value !== original?.[key]?.trim()) fields[key] = value
    }
  }
  return fields
}

export type TranslationTarget = Exclude<TagLanguage, 'en'>
export const targets = tagLanguages.filter(code => code !== 'en')

export function translationRequest(tag: TagTranslations, target: TranslationTarget, copied = false) {
  const request: { target: TranslationTarget; title?: string; description?: string } = { target }
  for (const kind of ['title', 'description'] as const) {
    const source = tag[`${kind}_en`]?.trim()
    const previous = tag[`${kind}_${target}`]?.trim()
    if (!source || (previous && (!copied || previous !== source))) continue
    request[kind] = source
  }
  return request.title || request.description ? request : null
}

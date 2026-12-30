import { tagLanguages, type TagLanguage, type TagTranslations } from '~~/shared/utils/tag-localization'
import type { ApiTag } from '~~/shared/types/tags'

export type TranslationTarget = Exclude<TagLanguage, 'en'>
export const targets = tagLanguages.filter(code => code !== 'en')
export const languageNames = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', it: 'Italiano' }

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

export function translationRows(tags: ApiTag[], copied: boolean) {
  return tags.flatMap(tag => targets.flatMap(target => {
    const request = translationRequest(tag, target, copied)
    if (!request) return []
    const fields = (['title', 'description'] as const).flatMap(kind => {
      const source = request[kind]
      if (!source) return []
      const key = `${kind}_${target}` as const
      return [{ kind, key, source, previous: tag[key] ?? '', value: '' }]
    })
    return [{
      id: tag.id, target, request, fields,
      name: tag.title_en || tag.name,
      selected: fields.every(field => !field.previous),
      error: '',
      ready: false,
      saved: false,
    }]
  }))
}

export function suggestTagTranslation(request: NonNullable<ReturnType<typeof translationRequest>>) {
  return $fetch<TagTranslations>('/api/tags/translate', { method: 'POST', body: request })
}

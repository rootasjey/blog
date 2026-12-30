import { targets, translationRequest, type TagTranslations } from '~~/shared/utils/tag-localization'
import type { ApiTag } from '~~/shared/types/tags'

export { targets, translationRequest }

export const languageNames = { en: 'English', fr: 'Français', es: 'Español', de: 'Deutsch', it: 'Italiano' }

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

import { describe, expect, it } from 'vitest'
import { localizedTagDescription, localizedTagTitle, missingTagLanguages, resolveTagName, tagSlug, tagTranslationFields } from '../../../shared/utils/tag-localization'
import { translationRequest, translationRows } from '../../../app/utils/tagTranslations'

const tag = {
  id: 1, name: 'books', category: 'general', created_at: '', updated_at: '', description: '',
  title_en: 'Books', title_fr: 'Livres', title_it: 'Libri', title_es: 'Libros', title_de: 'Bücher',
  description_en: 'Reading', description_fr: 'Lecture', description_it: 'Reading',
}

describe('tag localization', () => {
  it('uses the requested language then English', () => {
    expect(['en', 'fr', 'es', 'de', 'it'].map(code => localizedTagTitle(tag, code)))
      .toEqual(['Books', 'Livres', 'Libros', 'Bücher', 'Libri'])
    expect(localizedTagDescription(tag, 'de')).toBe('Reading')
    expect(localizedTagTitle({ ...tag, title_es: ' ' }, 'es')).toBe('Books')
  })

  it('keeps translations and only proposes copies on request', () => {
    expect(missingTagLanguages(tag)).toEqual(['es', 'de'])
    expect(translationRequest(tag, 'fr')).toBeNull()
    expect(translationRequest(tag, 'de')).toEqual({ target: 'de', description: 'Reading' })
    expect(translationRows([tag], false)).toHaveLength(2)
    expect(translationRows([tag], true).at(-1)).toMatchObject({ target: 'it', selected: false })
  })

  it('omits stale blank fields when editing a tag while keeping intentional removals', () => {
    const original = { title_en: 'Politics', title_fr: '', title_es: 'Política' }
    expect(tagTranslationFields({ ...original, title_es: '' }, original)).toEqual({ title_es: '' })
  })

  it('normalizes identifiers and keeps aliases for merged tags', () => {
    expect(tagSlug('  Café & C++ ')).toBe('cafe-c-plus-plus')
    expect(tagSlug('C#')).toBe('c-sharp')
    expect(tagSlug('Featured Project')).toBe('featured project')
    expect(resolveTagName('IA')).toBe('ai')
    expect(resolveTagName('Jeux vidéo')).toBe('video games')
  })
})

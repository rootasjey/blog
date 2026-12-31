export type BlogTheme = 'corpinot' | 'gastronomie'

export function isBlogTheme(value: unknown): value is BlogTheme {
  return value === 'corpinot' || value === 'gastronomie'
}

export function resolveBlogTheme(profileId: string, value?: unknown): BlogTheme {
  if (profileId !== 'journal') return 'corpinot'
  return isBlogTheme(value) ? value : 'gastronomie'
}

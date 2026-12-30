import { inArray, sql } from 'drizzle-orm'
import { schema } from 'hub:db'
import { resolveTagName, tagSlug } from '~~/shared/utils/tag-localization'

// Legacy URLs use names with spaces. Reuse those rows instead of creating slug variants.
export function matchTagName(title: string) {
  const name = tagSlug(title)
  const names = [...new Set([resolveTagName(title).toLowerCase(), name, name.replaceAll('-', ' ')])]
  return inArray(sql`lower(${schema.tags.name})`, names)
}

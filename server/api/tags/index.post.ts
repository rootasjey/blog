import { scheduleTagTranslations } from '~~/server/utils/tagTranslationJobs'
import { matchTagName } from '~~/server/utils/tagNames'
import { tagSlug, tagTranslationFields } from '~~/shared/utils/tag-localization'
// POST /api/tags
import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { isTablerTagIcon, isTagIconName, sanitizeTagIconBody } from '~~/shared/constants/tag-icons'
import { isTagColor } from '~~/shared/constants/tag-colors'
import { requireAdminSession } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  await requireAdminSession(event)
  const body = await readBody(event)
  const translations = tagTranslationFields(body ?? {})
  const title = translations.title_en || String(body?.name ?? '').trim()
  const name = tagSlug(title)
  if (!name) throw createError({ statusCode: 400, statusMessage: 'English title required' })
  const category = body.category?.trim() || 'general'
  const description = translations.description_en || String(body.description ?? '').trim()
  translations.title_en = title
  translations.description_en = description

  if (body.icon != null && body.icon !== '' && !isTagIconName(body.icon)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid tag icon' })
  }
  const icon_svg = isTablerTagIcon(body.icon) ? sanitizeTagIconBody(body.icon_svg) : null
  if (isTablerTagIcon(body.icon) && !icon_svg) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid Tabler icon data' })
  }
  if (body.color != null && body.color !== '' && !isTagColor(body.color)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid tag color' })
  }
  const icon = isTagIconName(body.icon) ? body.icon : null
  const color = isTagColor(body.color) ? body.color : null

  try {
    const exists = await db.query.tags.findFirst({
      where: matchTagName(title),
    })

    if (exists) {
      throw createError({ statusCode: 409, statusMessage: 'Tag already exists' })
    }

    const result = await db.insert(schema.tags).values({ name, ...translations, category, description, icon, icon_svg, color }).run()
    const insertedId = Number((result as any)?.lastInsertRowid ?? (result as any)?.meta?.last_row_id ?? 0)

    const tag = insertedId
      ? await db.query.tags.findFirst({ where: eq(schema.tags.id, insertedId) })
      : await db.query.tags.findFirst({ where: eq(schema.tags.name, name) })

    if (tag) scheduleTagTranslations(event, tag)
    return tag
  } catch (e: any) {
    if (e.statusCode) {
      throw e
    }
    if (e.message && e.message.includes('UNIQUE')) {
      throw createError({ statusCode: 409, statusMessage: 'Tag already exists' })
    }
    throw createError({ statusCode: 500, statusMessage: 'Failed to create tag' })
  }
})

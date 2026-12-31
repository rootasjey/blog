import { scheduleTagTranslations } from '~~/server/utils/tagTranslationJobs'
import { matchTagName } from '~~/server/utils/tagNames'
import { tagSlug, tagTranslationFields } from '~~/shared/utils/tag-localization'
import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { isTablerTagIcon, isTagIconName, sanitizeTagIconBody } from '~~/shared/constants/tag-icons'
import { isTagColor } from '~~/shared/constants/tag-colors'
import { getInsertedRowId, requireAdminSession } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  await requireAdminSession(event)
  try {
    const body = await readBody(event)

    const translations = tagTranslationFields(body ?? {})
    const title = translations.title_en || String(body?.name ?? '').trim()
    const name = tagSlug(title)
    if (!name) return apiError(event, 400, 'VALIDATION_ERROR', 'Tag name is required')
    const category = body.category?.trim() || 'general'
    const description = translations.description_en || String(body.description ?? '').trim()
    translations.title_en = title
    translations.description_en = description

    if (body?.icon != null && body.icon !== '' && !isTagIconName(body.icon)) {
      return apiError(event, 400, 'VALIDATION_ERROR', 'Invalid tag icon')
    }
    const icon_svg = isTablerTagIcon(body?.icon) ? sanitizeTagIconBody(body.icon_svg) : null
    if (isTablerTagIcon(body?.icon) && !icon_svg) {
      return apiError(event, 400, 'VALIDATION_ERROR', 'Invalid Tabler icon data')
    }
    if (body?.color != null && body.color !== '' && !isTagColor(body.color)) {
      return apiError(event, 400, 'VALIDATION_ERROR', 'Invalid tag color')
    }
    const icon = isTagIconName(body?.icon) ? body.icon : null
    const color = isTagColor(body?.color) ? body.color : null

    const exists = await db.query.tags.findFirst({
      where: matchTagName(title),
    })
    if (exists) return apiError(event, 409, 'CONFLICT', 'Tag already exists')

    const result = await db.insert(schema.tags).values({ name, ...translations, category, description, icon, icon_svg, color }).run()
    const insertedId = getInsertedRowId(result)

    const tag = insertedId
      ? await db.query.tags.findFirst({ where: eq(schema.tags.id, insertedId) })
      : await db.query.tags.findFirst({ where: eq(schema.tags.name, name) })

    if (tag) scheduleTagTranslations(event, tag)
    return apiCreated(event, tag)
  } catch (err: any) {
    if (err.message?.includes('UNIQUE')) return apiError(event, 409, 'CONFLICT', 'Tag already exists')
    console.error('[API v1] POST /tags error:', err?.message || err)
    return apiError(event, 500, 'INTERNAL_ERROR', 'Failed to create tag')
  }
})

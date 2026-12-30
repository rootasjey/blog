import { tagTranslationFields } from '~~/shared/utils/tag-localization'
// PUT /api/tags/:id
import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { isTablerTagIcon, isTagIconName, sanitizeTagIconBody } from '~~/shared/constants/tag-icons'
import { isTagColor } from '~~/shared/constants/tag-colors'
import { requireAdminSession } from '~~/server/utils/api'

export default defineEventHandler(async (event) => {
  await requireAdminSession(event)
  const idParam = event.context.params?.id
  const body = await readBody(event)
  if (!idParam || !body?.name) {
    throw createError({ statusCode: 400, statusMessage: 'Tag id and name are required' })
  }
  const id = Number(idParam)
  const name = body.name.trim()
  const category = body.category?.trim() || 'general'
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  if (body.icon != null && body.icon !== '' && !isTagIconName(body.icon)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid tag icon' })
  }
  if (body.color != null && body.color !== '' && !isTagColor(body.color)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid tag color' })
  }
  const iconSvg = isTablerTagIcon(body.icon) ? sanitizeTagIconBody(body.icon_svg) : null
  if (isTablerTagIcon(body.icon) && !iconSvg) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid Tabler icon data' })
  }
  const iconUpdate = body.icon === undefined ? {} : {
    icon: isTagIconName(body.icon) ? body.icon : null,
    icon_svg: iconSvg,
  }
  const colorUpdate = body.color === undefined ? {} : { color: isTagColor(body.color) ? body.color : null }

  const [tag] = await db.update(schema.tags).set({
    name,
    category,
    description,
    ...tagTranslationFields(body),
    ...iconUpdate,
    ...colorUpdate,
  }).where(eq(schema.tags.id, id)).returning()
  if (!tag) {
    throw createError({ statusCode: 404, statusMessage: 'Tag not found' })
  }

  return tag
})

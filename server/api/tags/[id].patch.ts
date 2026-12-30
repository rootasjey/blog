import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requireAdminSession } from '~~/server/utils/api'
import type { TagTranslations } from '~~/shared/utils/tag-localization'

const field = z.object({
  source: z.string().trim().min(1),
  previous: z.string(),
  value: z.string().trim().min(1).max(2500),
})
const patch = z.object({
  target: z.enum(['fr', 'es', 'de', 'it']),
  title: field.optional(),
  description: field.optional(),
}).refine(value => value.title || value.description)

export default defineEventHandler(async (event) => {
  await requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  const parsed = patch.safeParse(await readBody(event))
  if (!Number.isSafeInteger(id) || !parsed.success) {
    throw createError({ statusCode: 400, message: 'Invalid tag translation' })
  }

  const changes: TagTranslations = {}
  const checks = [eq(schema.tags.id, id)]
  for (const kind of ['title', 'description'] as const) {
    const edit = parsed.data[kind]
    if (!edit) continue
    const key = `${kind}_${parsed.data.target}` as const
    // Do not replace a translation or source changed since the preview.
    checks.push(eq(schema.tags[key], edit.previous), eq(schema.tags[`${kind}_en`], edit.source))
    changes[key] = edit.value
  }
  const [updated] = await db.update(schema.tags).set(changes).where(and(...checks)).returning()
  if (!updated) throw createError({ statusCode: 409, message: 'Tag changed since preview' })
  return updated
})

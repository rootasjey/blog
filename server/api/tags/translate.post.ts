import { z } from 'zod'
import { requireAdminSession } from '~~/server/utils/api'
import { translateWithWorkersAI, type WorkersAIBinding } from '~~/server/utils/ai'

const request = z.object({
  target: z.enum(['fr', 'es', 'de', 'it']),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(2000).optional(),
}).refine(value => value.title || value.description)

export default defineEventHandler(async (event) => {
  await requireAdminSession(event)
  const parsed = request.safeParse(await readBody(event))
  if (!parsed.success) throw createError({ statusCode: 400, message: 'Invalid translation request' })
  const binding: WorkersAIBinding | undefined = event.context.cloudflare?.env?.AI
  if (!binding) throw createError({ statusCode: 503, message: 'Workers AI unavailable' })

  const { target, title, description } = parsed.data
  const translate = (text: string) => translateWithWorkersAI(binding, {
    text,
    sourceLanguage: 'en',
    targetLanguage: target,
    signal: AbortSignal.timeout(20000),
  })
  try {
    const suggestions: Record<string, string> = {}
    if (title) suggestions[`title_${target}`] = (await translate(title)).trim()
    if (description) suggestions[`description_${target}`] = (await translate(description)).trim()
    return suggestions
  } catch {
    throw createError({ statusCode: 502, message: 'Tag translation failed' })
  }
})

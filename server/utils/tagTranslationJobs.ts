import type { H3Event } from 'h3'
import { and, eq } from 'drizzle-orm'
import { db, schema } from 'hub:db'
import { targets, translationRequest, type TagTranslations, type TranslationTarget } from '~~/shared/utils/tag-localization'
import { translateWithWorkersAI, type WorkersAIBinding } from './ai'

type NewTag = TagTranslations & { id: number }
type Job = {
  tagId: number
  target: TranslationTarget
  kind: 'title' | 'description'
  source: string
}

async function translateField(binding: WorkersAIBinding, job: Job, deadline: number) {
  const { tagId, target, kind, source } = job
  const key = `${kind}_${target}` as const
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) break
    try {
      const result = await translateWithWorkersAI(binding, {
        text: source,
        sourceLanguage: 'en',
        targetLanguage: target,
        signal: AbortSignal.timeout(Math.min(14000, remaining)),
      })
      const value = result.trim()
      if (!value || value.length > 2500) continue

      // The author may have edited either field while inference was running.
      await db.update(schema.tags).set({ [key]: value }).where(and(
        eq(schema.tags.id, tagId),
        eq(schema.tags[`${kind}_en`], source),
        eq(schema.tags[key], ''),
      )).run()
      return
    } catch {
      // Retry only this field. The manual review screen can fill any remaining gaps.
    }
  }
  console.warn('Tag translation incomplete', { tagId, key })
}

export function scheduleTagTranslations(event: H3Event, tag: NewTag) {
  const binding: WorkersAIBinding | undefined = event.context.cloudflare?.env?.AI
  if (!binding || !event.waitUntil) return

  // Share four concurrent slots across all tags in one import. Leave time for D1
  // before the Worker's 30-second post-response window ends.
  const slots: Promise<void>[] = event.context.tagTranslationSlots ??= []
  const deadline = Date.now() + 27000
  for (const kind of ['title', 'description'] as const) {
    for (const target of targets) {
      const source = translationRequest(tag, target)?.[kind]
      if (!source || source.length > (kind === 'title' ? 200 : 2000)) continue
      const previous = slots.length === 4 ? slots.shift() : undefined
      const next = Promise.resolve(previous).then(() =>
        translateField(binding, { tagId: tag.id, kind, target, source }, deadline))
      slots.push(next)
      event.waitUntil(next)
    }
  }
}

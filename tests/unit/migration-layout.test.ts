// @vitest-environment node
import { readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

it('keeps the SQL discovered by NuxtHub identical to the numbered installation sequence', () => {
  const root = new URL('../../server/db/migrations/', import.meta.url)
  const numbered = readdirSync(root).filter(name => /^\d{3,}_.+\.sql$/.test(name))
  const discovered = readdirSync(root, { recursive: true })
    .filter(name => name.endsWith('.sql'))
  expect(numbered).toContain('000_initial.sql')
  expect(discovered.sort()).toEqual(numbered.sort())
})

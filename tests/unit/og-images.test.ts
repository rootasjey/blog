// @vitest-environment node
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { readFileSync } from 'node:fs'
import type { H3Event } from 'h3'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { serveOgImage } from '../../server/lib/serveOgImage'

const { blob, profile } = vi.hoisted(() => ({
  blob: { head: vi.fn(), put: vi.fn(), serve: vi.fn() },
  profile: { id: 'corpinot', siteName: 'Corpinot' },
}))
vi.mock('#site-profile', () => ({ default: profile }))
vi.mock('hub:blob', () => ({ blob }))
vi.mock('hub:db', () => ({
  db: { select: () => ({ from: () => ({ where: () => [{ count: 2 }] }) }) },
}))

mockNuxtImport('useRuntimeConfig', () => () => ({ public: { siteUrl: 'https://example.test' } }))

const event = {} as H3Event
const browser = vi.fn()
const header = vi.fn()
const home = () => serveOgImage(event, 'home', 'default.png')

describe('OG images', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    profile.id = 'corpinot'
    vi.stubGlobal('useStorage', () => ({
      getItemRaw: (key: string) => readFileSync('server/assets/' + key),
    }))
    vi.stubGlobal('hubBrowser', browser)
    vi.stubGlobal('setHeader', header)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('serves fresh post images without a browser', async () => {
    blob.head.mockResolvedValue({ uploadedAt: new Date() })
    blob.serve.mockResolvedValue('cached')
    expect(await serveOgImage(event, 'post', 'example.png')).toBe('cached')
    expect(blob.serve).toHaveBeenCalledWith(event, 'og/corpinot/v1/post/example.png')
    expect(browser).not.toHaveBeenCalled()
  })

  it.each(['corpinot', 'journal'])('never caches the %s fallback, and retries rendering', async (id) => {
    profile.id = id
    blob.head.mockResolvedValue({ uploadedAt: new Date(0) })
    browser.mockRejectedValueOnce(new Error('Missing BROWSER'))
    const image = await home() as Buffer
    expect(image).toEqual(readFileSync(`server/assets/og-${id}.png`))
    expect(image.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630])
    expect(header).toHaveBeenCalledWith(event, 'Cache-Control', 'no-store')
    expect(blob.put).not.toHaveBeenCalled()

    const rendered = Buffer.from('rendered')
    browser.mockResolvedValue({ page: {
      setViewport: vi.fn(), setContent: vi.fn(), screenshot: () => rendered,
    } })
    blob.put.mockRejectedValue(new Error('Storage unavailable'))
    expect(await home()).toEqual(rendered)
    expect(blob.put).toHaveBeenCalledWith(`og/${id}/v1/home/default.png`, rendered, { contentType: 'image/png' })
  })
})

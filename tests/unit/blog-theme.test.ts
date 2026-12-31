// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import profile from '#site-profile'
import { resolveBlogTheme } from '../../shared/blog-theme'
import put from '../../server/api/admin/site-settings.put'
import get from '../../server/api/site-settings.get'

const { store, authorize } = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  authorize: vi.fn(),
}))
vi.mock('~~/server/utils/api', () => ({ requireAdminSession: authorize }))
vi.mock('h3', async (original) => ({
  ...await original<typeof import('h3')>(),
  readBody: async (event: unknown) => event,
}))
vi.mock('~~/server/utils/siteSettings', () => ({
  getSettingValue: (key: string, fallback: unknown) => store.get(key) ?? fallback,
  setSettingValue: (key: string, value: unknown) => store.set(key, value),
  getSocials: vi.fn(), getSiteBrandName: vi.fn(), getHomeIdentity: vi.fn(),
  getHomePostSections: vi.fn(), getRecommendationsContent: vi.fn(), getAboutPageContent: vi.fn(),
}))

describe('Blog theme', () => {
  it('keeps defaults separate and respects explicit selections', () => {
    expect(resolveBlogTheme('corpinot')).toBe('corpinot')
    expect(resolveBlogTheme('corpinot', 'gastronomie')).toBe('corpinot')
    expect(resolveBlogTheme('journal')).toBe('gastronomie')
    expect(resolveBlogTheme('unknown', 'invalid')).toBe('corpinot')
    expect(resolveBlogTheme('journal', 'corpinot')).toBe('corpinot')
  })

  it('saves and reads either theme, rejecting unknown and unauthorized changes', async () => {
    if (!profile.features.recipes) {
      store.set('blog_theme', 'gastronomie')
      expect(await get({} as never)).toMatchObject({blogTheme:'corpinot'})
      await expect(put({blogTheme:'gastronomie'} as never)).rejects.toMatchObject({statusCode:400})
      return
    }
    for (const blogTheme of ['gastronomie', 'corpinot']) {
      await put({ blogTheme } as never)
      expect(await get({} as never)).toMatchObject({ blogTheme })
    }
    await expect(put({ blogTheme: 'invalid' } as never)).rejects.toMatchObject({ statusCode: 400 })
    authorize.mockRejectedValueOnce(new Error('Unauthorized'))
    await expect(put({ blogTheme: 'gastronomie' } as never)).rejects.toThrow('Unauthorized')
    expect(store.get('blog_theme')).toBe('corpinot')
  })
})

it('requires an administrator and enables recipe examples only on the recipe profile', async () => {
  store.delete('show_recipe_examples')
  expect(await get({} as never)).toMatchObject({ showRecipeExamples: false })
  if (!profile.features.recipes) {
    await expect(put({showRecipeExamples:true} as never)).rejects.toMatchObject({statusCode:400})
    return
  }
  await expect(put({showRecipeExamples:'true'} as never)).rejects.toMatchObject({statusCode:400})
  authorize.mockRejectedValueOnce(new Error('Unauthorized'))
  await expect(put({showRecipeExamples:true} as never)).rejects.toThrow('Unauthorized')
  expect(store.has('show_recipe_examples')).toBe(false)
  await put({showRecipeExamples:true} as never)
  expect(await get({} as never)).toMatchObject({showRecipeExamples:true})
  await put({showRecipeExamples:false} as never)
  expect(await get({} as never)).toMatchObject({showRecipeExamples:false})
})

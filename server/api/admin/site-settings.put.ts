import profile from '#site-profile'
import { isBlogTheme } from '~~/shared/blog-theme'
import { eventHandler, readBody, createError } from 'h3'
import { requireAdminSession } from '~~/server/utils/api'
import {
  aboutPageContentSchema,
  homeIdentitySchema,
  homePostSectionsSchema,
  setHomePostSections,
  recommendationsContentSchema,
  siteBrandNameSchema,
  setAboutPageContent,
  setHomeIdentity,
  setRecommendationsContent,
  setSiteBrandName,
  setSocials,
  getSettingValue,
  setSettingValue,
  socialsSchema,
} from '~~/server/utils/siteSettings'

export default eventHandler(async (event) => {
  await requireAdminSession(event)

  const body = await readBody(event)
  if (body?.showRecipeExamples !== undefined && (!profile.features.recipes || typeof body.showRecipeExamples !== 'boolean')) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid recipe example setting' })
  }
  if (body?.blogTheme !== undefined) {
    if (!profile.features.recipes || !isBlogTheme(body.blogTheme)) throw createError({ statusCode: 400, statusMessage: 'Invalid blog theme' })
    await setSettingValue('blog_theme', body.blogTheme)
  }
  if (body?.showRecipeExamples !== undefined) {
    await setSettingValue('show_recipe_examples', body.showRecipeExamples)
  }
  let updatedSocials: unknown[] | undefined
  if (body?.socials !== undefined) {
    const parsed = socialsSchema.safeParse(body.socials)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid socials', data: parsed.error.flatten() })
    await setSocials(parsed.data)
    updatedSocials = parsed.data
  }
  if (body?.siteBrandName !== undefined) {
    const parsed = siteBrandNameSchema.safeParse(body.siteBrandName)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid site brand name', data: parsed.error.flatten() })
    await setSiteBrandName(parsed.data)
  }
  if (body?.homeIdentity !== undefined) {
    const parsed = homeIdentitySchema.safeParse(body.homeIdentity)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid home identity', data: parsed.error.flatten() })
    await setHomeIdentity(parsed.data)
  }
  if (body?.homePostSections !== undefined) {
    const parsed = homePostSectionsSchema.safeParse(body.homePostSections)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid home post sections', data: parsed.error.flatten() })
    await setHomePostSections(parsed.data)
  }
  if (body?.recommendationsContent !== undefined) {
    const parsed = recommendationsContentSchema.safeParse(body.recommendationsContent)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid recommendations content', data: parsed.error.flatten() })
    await setRecommendationsContent(parsed.data)
  }
  if (body?.aboutPageContent !== undefined) {
    const parsed = aboutPageContentSchema.safeParse(body.aboutPageContent)
    if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Invalid about page content', data: parsed.error.flatten() })
    await setAboutPageContent(parsed.data)
  }
  if (body?.editorsCanEditAllArticles !== undefined) {
    if (typeof body.editorsCanEditAllArticles !== 'boolean') throw createError({ statusCode: 400, statusMessage: 'Invalid editor permission setting' })
    await setSettingValue('editors_can_edit_all_articles', body.editorsCanEditAllArticles)
  }
  if (body?.showRecipeExamples === undefined && body?.blogTheme === undefined && body?.socials === undefined && body?.siteBrandName === undefined && body?.homeIdentity === undefined && body?.homePostSections === undefined && body?.recommendationsContent === undefined && body?.aboutPageContent === undefined && body?.editorsCanEditAllArticles === undefined) {
    throw createError({ statusCode: 400, statusMessage: 'No supported setting provided' })
  }

  return {
    message: 'Site settings updated',
    ...(updatedSocials ? { socials: updatedSocials } : {}),
    ...(body?.editorsCanEditAllArticles !== undefined ? { editorsCanEditAllArticles: await getSettingValue('editors_can_edit_all_articles', false) } : {}),
  }
})

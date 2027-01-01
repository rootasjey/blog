import profile from '#site-profile'
import { resolveBlogTheme } from '~~/shared/blog-theme'
import { eventHandler } from 'h3'
import { getAboutPageContent, getHomeIdentity, getHomePostSections, getRecommendationsContent, getSiteBrandName, getSettingValue, getSocials } from '~~/server/utils/siteSettings'

export default eventHandler(async () => {
  const [theme, showRecipeExamples, socials, siteBrandName, homeIdentity, homePostSections, recommendationsContent, aboutPageContent, editorsCanEditAllArticles] = await Promise.all([
    getSettingValue('blog_theme', null),
    getSettingValue('show_recipe_examples', false),
    getSocials(), getSiteBrandName(), getHomeIdentity(), getHomePostSections(), getRecommendationsContent(), getAboutPageContent(), getSettingValue('editors_can_edit_all_articles', false),
  ])
  return { showRecipeExamples: Boolean(profile.features.recipes) && showRecipeExamples === true, blogTheme: resolveBlogTheme(profile.id, theme), socials, siteBrandName, homeIdentity, homePostSections, recommendationsContent, aboutPageContent, editorsCanEditAllArticles }
})

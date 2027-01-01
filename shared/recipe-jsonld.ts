import type { Post } from './types/post'
import { formatRecipe, type Recipe } from './recipe'

type RecipePost = Pick<
  Post,
  | 'name'
  | 'description'
  | 'status'
  | 'language'
  | 'publishedAt'
  | 'updatedAt'
  | 'authors'
  | 'user'
>

// SQLite CURRENT_TIMESTAMP is UTC without an explicit zone.
function isoDate(value?: string) {
  if (!value) return
  const date = new Date(value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/, '$1T$2Z'))
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function recipeJsonLd(
  post: RecipePost,
  recipe: Recipe,
  url: string,
  image?: string,
  category?: string,
) {
  if (post.status !== 'published') return
  const authors = post.authors?.length
    ? post.authors.map((author) => author.name)
    : [post.user?.name]
  const author = authors
    .filter(Boolean)
    .map((name) => ({ '@type': 'Person', name }))
  const duration = (minutes: number) => (minutes ? `PT${minutes}M` : undefined)
  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: post.name,
    description: post.description || undefined,
    url,
    inLanguage: post.language,
    image,
    author: author.length ? author : undefined,
    datePublished: isoDate(post.publishedAt),
    dateModified: isoDate(post.updatedAt),
    recipeCategory: category,
    recipeYield: String(recipe.servings),
    prepTime: duration(recipe.prep),
    cookTime: duration(recipe.cook),
    totalTime: duration(recipe.prep + recipe.cook),
    recipeIngredient: formatRecipe(recipe).ingredients,
    recipeInstructions: recipe.steps.map(({ title, text }) => ({
      '@type': 'HowToStep',
      name: title,
      text,
    })),
  }
}

export function serializeJsonLd(value: object) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

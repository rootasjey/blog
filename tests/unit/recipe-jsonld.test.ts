import { expect, it } from 'vitest'
import { recipeJsonLd, serializeJsonLd } from '../../shared/recipe-jsonld'

const post = {
  name: 'Crêpes',
  description: 'Au citron',
  status: 'published',
  language: 'fr',
  updatedAt: '2026-01-01',
  user: { name: 'Meri' },
} as const
const recipe = {
  servings: 2,
  prep: 10,
  cook: 15,
  ingredients: [
    { name: 'de farine', quantity: 150, unit: 'g' },
    { name: 'Sel' },
  ],
  steps: [{ title: 'Mélanger', text: 'Fouetter.' }],
  note: '',
}
const url = 'https://example.org/fr/posts/crepes'
it('describes the published quantities and ordered instructions', () => {
  expect(
    recipeJsonLd(post, recipe, url, url + '.jpg', 'Desserts'),
  ).toMatchObject({
    '@type': 'Recipe',
    url,
    image: url + '.jpg',
    recipeYield: '2',
    recipeCategory: 'Desserts',
    prepTime: 'PT10M',
    cookTime: 'PT15M',
    totalTime: 'PT25M',
    recipeIngredient: ['150 g de farine', 'Sel'],
    recipeInstructions: [
      { '@type': 'HowToStep', name: 'Mélanger', text: 'Fouetter.' },
    ],
  })
})
it('skips drafts and omits unavailable metadata', () => {
  expect(
    recipeJsonLd({ ...post, status: 'draft' }, recipe, url),
  ).toBeUndefined()
  const data = recipeJsonLd(post, { ...recipe, prep: 0, cook: 0 }, url)
  expect(data?.image).toBeUndefined()
  expect(data?.totalTime).toBeUndefined()
})
it('keeps editorial text inside the JSON script', () => {
  const text = { name: '</script><em>Test</em>' }
  const encoded = serializeJsonLd(text)
  expect(encoded).not.toContain('<')
  expect(JSON.parse(encoded)).toEqual(text)
})

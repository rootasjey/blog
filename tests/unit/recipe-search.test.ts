import { expect, it } from 'vitest'
import { recipeIndex } from '../../shared/recipe-search'
const tartine = {
  title: 'Tartine à l’œuf',
  intro: 'Pain grillé',
  tags: ['Brunch', 'Été', 'Été'],
  ingredients: ['Avocat'],
}
const salad = {
  title: 'Salade',
  intro: '',
  tags: ['Été'],
  ingredients: ['Avocat'],
}
const index = recipeIndex([tartine, salad])
it('matches multiple terms across fields without accents or ligatures', () => {
  expect(index.search('AVOCAT oeuf grille')).toEqual([tartine])
  expect(index.search('ete')).toEqual([tartine, salad])
  expect(index.search('miel')).toEqual([])
})
it('counts each recipe once per tag and scopes queries', () => {
  expect(index.categories.map((c) => c.count)).toEqual([2, 1, 2])
  expect(index.search('avocat', 'Brunch')).toEqual([tartine])
  expect(index.search('', 'Été')).toEqual([tartine, salad])
})

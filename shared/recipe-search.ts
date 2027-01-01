interface Card {
  title: string
  intro: string
  tags: string[]
  ingredients: string[]
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('œ', 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function recipeIndex<T extends Card>(cards: readonly T[]) {
  const entries = cards.map((card) => ({
    card,
    text: normalize(
      [card.title, card.intro, ...card.tags, ...card.ingredients].join(' '),
    ),
  }))
  const counts = new Map<string, number>()
  for (const card of cards) {
    for (const tag of new Set(card.tags))
      counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  const categories = [
    { value: '', label: 'Toutes les recettes', count: cards.length },
    ...Array.from(counts, ([value, count]) => ({ value, label: value, count })),
  ]
  function search(query: string, category = '') {
    const words = normalize(query).split(' ').filter(Boolean)
    return entries
      .filter(
        ({ card, text }) =>
          (!category || card.tags.includes(category)) &&
          words.every((word) => text.includes(word)),
      )
      .map(({ card }) => card)
  }
  return { categories, search }
}

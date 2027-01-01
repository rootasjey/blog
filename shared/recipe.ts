import { z } from 'zod'

const ingredient = z.object({
  quantity: z.number().positive().max(1000000).optional(),
  unit: z.string().max(40).optional(),
  name: z.string().trim().min(1).max(240),
})
export const recipeSchema = z.object({
  servings: z.number().int().positive().max(10000),
  prep: z.number().int().nonnegative().max(525600),
  cook: z.number().int().nonnegative().max(525600),
  ingredients: z.array(ingredient).min(1).max(200),
  steps: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        text: z.string().trim().min(1).max(5000),
      }),
    )
    .min(1)
    .max(100),
  note: z.string().max(2000).default(''),
})
export type Recipe = z.infer<typeof recipeSchema>
type PortionSource = {
  servings: number
  ingredients: (Recipe['ingredients'][number] & { plural?: string })[]
}

export function quantityLabel(value: number) {
  const whole = Math.floor(value)
  const fraction = new Map([
    [0.25, '¼'],
    [0.5, '½'],
    [0.75, '¾'],
    [1 / 3, '⅓'],
    [2 / 3, '⅔'],
  ])
  for (const [part, label] of fraction) {
    if (
      (!whole || part === 1 / 3 || part === 2 / 3) &&
      Math.abs(value - whole - part) < 1e-10
    )
      return whole ? whole + ' ' + label : label
  }
  return value.toLocaleString(
    'fr-FR',
    value < 0.01
      ? { maximumSignificantDigits: 3 }
      : { maximumFractionDigits: 3 },
  )
}

export function formatPortions(source: PortionSource, count = source.servings) {
  return {
    servings: count + (count === 1 ? ' personne' : ' personnes'),
    ingredients: source.ingredients.map(({ quantity, unit, name, plural }) => {
      const amount =
        quantity == null ? undefined : (quantity * count) / source.servings
      return [
        amount == null ? undefined : quantityLabel(amount),
        unit,
        amount != null && amount >= 2 && plural ? plural : name,
      ]
        .filter(Boolean)
        .join(' ')
    }),
  }
}

export function formatRecipe(data: Recipe) {
  return {
    ...formatPortions(data),
    time: data.prep || data.cook ? data.prep + data.cook + ' min' : '',
    steps: data.steps.map((s) => [s.title, s.text]),
    note: data.note,
  }
}
export function recipeBlocks(doc: unknown): unknown[] {
  const blocks: unknown[] = []
  function visit(node: any) {
    if (node?.type === 'recipe') blocks.push(node.attrs?.recipe)
    else if (Array.isArray(node?.content)) node.content.forEach(visit)
  }
  visit(doc)
  return blocks
}

// Keep surrounding editorial blocks in their original reading order.
export function splitRecipeArticle(article: unknown) {
  const nodes = (
    article as {
      content?: { type: string; attrs?: { recipe?: unknown } }[]
    } | null
  )?.content
  if (!Array.isArray(nodes)) return
  const index = nodes.findIndex((node) => node.type === 'recipe')
  const parsed = recipeSchema.safeParse(nodes[index]?.attrs?.recipe)
  if (!parsed.success) return
  const doc = (content: typeof nodes) =>
    content.length ? { type: 'doc', content } : undefined
  return {
    ...formatRecipe(parsed.data),
    source: parsed.data,
    before: doc(nodes.slice(0, index)),
    after: doc(nodes.slice(index + 1)),
  }
}

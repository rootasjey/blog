export const coverRatios = { landscape: 16 / 9, square: 1, portrait: 4 / 5 }
export type CoverLayout = {
  format: keyof typeof coverRatios
  wide: boolean
  x: number
  y: number
}

export const defaultCoverLayout: CoverLayout = {
  format: 'landscape',
  wide: false,
  x: 50,
  y: 50,
}

function isPercentage(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 100
}

export function parseCoverLayout(value: unknown): CoverLayout | null {
  if (!value || typeof value !== 'object') return null
  const { format, wide, x, y } = value as Partial<CoverLayout>
  if (typeof format !== 'string' || !Object.hasOwn(coverRatios, format)) return null
  if (typeof wide !== 'boolean' || !isPercentage(x) || !isPercentage(y)) return null
  return { format, wide, x, y }
}

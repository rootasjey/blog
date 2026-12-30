import { coverRatios, defaultCoverLayout, type CoverLayout } from '~~/shared/utils/cover-layout'

export function coverStyles(layout: CoverLayout = defaultCoverLayout) {
  const ratio = coverRatios[layout.format]
  const maxWidth = layout.wide ? '1120px' : '720px'
  const availableWidth = layout.wide ? '100%' : '100% - 32px'
  // Reserve room for the masthead and the floating editor toolbar.
  return {
    container: { width: `min(${maxWidth}, ${availableWidth}, max(80px, 100svh - 160px) * ${ratio})` },
    frame: { aspectRatio: String(ratio), height: 'auto', maxHeight: 'none' },
    image: { objectPosition: `${layout.x}% ${layout.y}%` },
  }
}

export function coverOverflow(image: HTMLImageElement) {
  const { naturalWidth, naturalHeight, clientWidth, clientHeight } = image
  if (!naturalWidth || !naturalHeight) return { x: 0, y: 0 }
  const scale = Math.max(clientWidth / naturalWidth, clientHeight / naturalHeight)
  return {
    x: Math.max(0, naturalWidth * scale - clientWidth),
    y: Math.max(0, naturalHeight * scale - clientHeight),
  }
}

export function moveCover(start: number, distance: number, overflow: number) {
  if (overflow < 1) return start
  return Math.min(100, Math.max(0, start - distance * 100 / overflow))
}

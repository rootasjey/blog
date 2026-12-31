import { describe, expect, it } from 'vitest'
import { coverOverflow, coverStyles, moveCover } from '../../../../app/utils/coverLayout'

describe('cover framing', () => {
  it('defaults to the original centered landscape frame', () => {
    const styles = coverStyles()
    expect(styles.frame.aspectRatio).toBe(String(16 / 9))
    expect(styles.image.objectPosition).toBe('50% 50%')
  })

  it('moves a portrait image vertically by the actual drag distance', () => {
    const image = document.createElement('img')
    Object.defineProperties(image, {
      naturalWidth: { value: 800 }, naturalHeight: { value: 1000 },
      clientWidth: { value: 720 }, clientHeight: { value: 405 },
    })
    const overflow = coverOverflow(image)
    expect(overflow).toEqual({ x: 0, y: 495 })
    expect(moveCover(50, 80, overflow.x)).toBe(50)
    expect(moveCover(50, 99, overflow.y)).toBe(30)
    expect(moveCover(50, -900, overflow.y)).toBe(100)
    expect(moveCover(50, 900, overflow.y)).toBe(0)
  })
})

import { describe, expect, it } from 'vitest'
import { fromYCbCr, toYCbCr } from './color'
import { rgbImage } from './rgb-image'

describe('YCbCr', () => {
  it('round-trips every 8-bit RGB value exactly', () => {
    // all 256 values of each channel, in a 256-pixel image... padded to a square
    const size = 16
    const rgb = new Uint8Array(size * size * 3)
    for (let i = 0; i < size * size; i++) {
      rgb[3 * i] = i
      rgb[3 * i + 1] = (i * 7) % 256
      rgb[3 * i + 2] = 255 - i
    }
    const image = rgbImage(size, rgb)
    expect([...fromYCbCr(toYCbCr(image), size).rgb]).toEqual([...rgb])
  })

  it('maps greys to Cb = Cr = 128', () => {
    const { y, cb, cr } = toYCbCr(rgbImage(1, Uint8Array.of(77, 77, 77)))
    expect(y[0]).toBeCloseTo(77, 9)
    expect(cb[0]).toBeCloseTo(128, 9)
    expect(cr[0]).toBeCloseTo(128, 9)
  })

  it('keeps all channels within 0..255.5 for the corners of the RGB cube', () => {
    for (const [r, g, b] of [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [0, 255, 255],
      [255, 0, 255],
    ]) {
      const planes = toYCbCr(rgbImage(1, Uint8Array.of(r, g, b)))
      for (const value of [planes.y[0], planes.cb[0], planes.cr[0]]) {
        expect(value).toBeGreaterThanOrEqual(-1e-9)
        // pure blue gives Cb = 128 + 0.5 · 255 = 255.5, pure red the same Cr
        expect(value).toBeLessThanOrEqual(255.5 + 1e-9)
      }
    }
  })

  it('rounds and clamps on the way back', () => {
    const planes = { y: Float64Array.of(300), cb: Float64Array.of(128), cr: Float64Array.of(128) }
    expect([...fromYCbCr(planes, 1).rgb]).toEqual([255, 255, 255])
  })
})

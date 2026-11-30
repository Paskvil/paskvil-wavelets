import { describe, expect, it } from 'vitest'
import { rgbImage } from '../image/rgb-image'
import { formatPercent, keepFraction, keepPosition, KEEP_STEPS } from './controls'
import { centreSquare } from './load-image'
import {
  coefficientsToRgba,
  errorToRgba,
  frequencyTileEdges,
  groupByFrequency,
  pyramidEdges,
  rgbToRgba,
} from './views'

describe('the keep slider', () => {
  it('spans 0.1% to 100%', () => {
    expect(keepFraction(0)).toBeCloseTo(0.001, 12)
    expect(keepFraction(KEEP_STEPS)).toBeCloseTo(1, 12)
  })

  it('is logarithmic - every 100 steps is a factor of 10', () => {
    expect(keepFraction(100)).toBeCloseTo(0.01, 12)
    expect(keepFraction(200)).toBeCloseTo(0.1, 12)
  })

  it('maps fractions back to positions', () => {
    expect(keepPosition(0.01)).toBe(100)
    expect(keepPosition(keepFraction(137))).toBe(137)
  })

  it.each([
    [0.001, '0.10%'],
    [0.005, '0.50%'],
    [0.0234, '2.3%'],
    [0.5, '50%'],
    [1, '100%'],
  ])('formats %f as %s', (fraction, text) => {
    expect(formatPercent(fraction)).toBe(text)
  })
})

describe('views', () => {
  const a = rgbImage(1, Uint8Array.of(100, 100, 100))
  const b = rgbImage(1, Uint8Array.of(110, 90, 100))

  it('turns RGB into opaque RGBA', () => {
    expect([...rgbToRgba(a)]).toEqual([100, 100, 100, 255])
  })

  it('shows the signed error around mid-grey, amplified', () => {
    expect([...errorToRgba(a, b, 4)]).toEqual([168, 88, 128, 255])
  })

  it('clamps a large error', () => {
    const white = rgbImage(1, Uint8Array.of(255, 255, 255))
    const black = rgbImage(1, Uint8Array.of(0, 0, 0))
    expect([...errorToRgba(black, white, 4)].slice(0, 3)).toEqual([255, 255, 255])
  })

  describe('coefficients', () => {
    const palette = {
      background: [0, 0, 0],
      kept: [200, 200, 200],
      dropped: [50, 50, 50],
      rule: [9, 9, 9],
    }
    // 4×4, 1 level: LL is the top-left 2×2
    const coefficients = new Float64Array(16)
    coefficients[0] = 100 // LL, kept
    coefficients[15] = 100 // HH corner, dropped
    const kept = new Float64Array(16)
    kept[0] = 100
    const edges = pyramidEdges(4, 1)
    const rgba = coefficientsToRgba(
      coefficients,
      new Float64Array(16).fill(1),
      kept,
      4,
      edges,
      palette,
    )
    const pixel = (x: number, y: number) => [...rgba.slice(4 * (y * 4 + x), 4 * (y * 4 + x) + 3)]

    it('shows the largest kept coefficient in the kept colour', () => {
      expect(pixel(0, 0)).toEqual([200, 200, 200])
    })

    it('shows an equally large dropped one in the dropped colour', () => {
      expect(pixel(3, 3)).toEqual([50, 50, 50])
    })

    it('never shows a kept coefficient darker than the floor', () => {
      const tiny = new Float64Array(16)
      tiny[0] = 100
      tiny[5] = 0.001 // kept, but next to nothing
      const image = coefficientsToRgba(tiny, new Float64Array(16).fill(1), tiny, 4, edges, palette)
      expect(image[4 * 5]).toBeGreaterThanOrEqual(0.4 * 200 - 1)
    })

    it('shows zero as background', () => {
      expect(pixel(1, 1)).toEqual([0, 0, 0])
    })

    it('draws the subband edges', () => {
      expect(pixel(2, 0)).toEqual([9, 9, 9])
      expect(pixel(0, 2)).toEqual([9, 9, 9])
    })
  })
})

describe('groupByFrequency', () => {
  // 16×16 = 2×2 blocks of 8×8 -> 64 tiles of 2×2
  const size = 16
  const coefficients = new Float64Array(size * size)
  for (let i = 0; i < coefficients.length; i++) coefficients[i] = i

  it('puts every DC term into the top-left tile, in block order', () => {
    const grouped = groupByFrequency(coefficients, size)
    // the DC terms sit at (0, 0), (8, 0), (0, 8), (8, 8)
    expect([grouped[0], grouped[1], grouped[size], grouped[size + 1]]).toEqual([
      0,
      8,
      8 * size,
      8 * size + 8,
    ])
  })

  it('puts block coefficient (u, v) into tile (u, v)', () => {
    const grouped = groupByFrequency(coefficients, size)
    // block (1, 0), coefficient (u, v) = (3, 5): stored at (8 + 3, 5)
    // tile (3, 5) starts at (6, 10), block (1, 0) is offset (1, 0) inside it
    expect(grouped[10 * size + 7]).toBe(5 * size + 11)
  })

  it('draws lines between the tiles', () => {
    const edges = frequencyTileEdges(size)
    expect(edges(2, 0)).toBe(true)
    expect(edges(0, 4)).toBe(true)
    expect(edges(1, 1)).toBe(false)
    expect(edges(0, 0)).toBe(false)
  })
})

describe('centreSquare', () => {
  it.each([
    [800, 600, { x: 100, y: 0, side: 600 }],
    [600, 800, { x: 0, y: 100, side: 600 }],
    [512, 512, { x: 0, y: 0, side: 512 }],
    [801, 600, { x: 100, y: 0, side: 600 }],
  ])('%i × %i -> %o', (width, height, expected) => {
    expect(centreSquare(width, height)).toEqual(expected)
  })
})

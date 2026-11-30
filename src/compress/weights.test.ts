import { describe, expect, it } from 'vitest'
import { WAVELETS } from '../wavelets/families'
import { inverse2d } from '../wavelets/pyramid'
import { energy } from '../wavelets/test-signals'
import { bandOf, weightMap } from './weights'

describe('bandOf', () => {
  // 8×8, 2 levels: level 1 bands are 4×4, level 2 bands 2×2, LL 2×2
  it.each([
    [0, 0, 2, 'LL'],
    [1, 1, 2, 'LL'],
    [2, 0, 2, 'HL'],
    [0, 3, 2, 'LH'],
    [3, 3, 2, 'HH'],
    [4, 0, 1, 'HL'],
    [0, 4, 1, 'LH'],
    [7, 7, 1, 'HH'],
    [5, 2, 1, 'HL'],
  ])('(%i, %i) is level %i %s', (x, y, level, band) => {
    expect(bandOf(x, y, 8, 2)).toEqual({ level, band })
  })
})

describe('weightMap', () => {
  it.each(['haar', 'd4'])('is 1 everywhere for %s (orthonormal)', (name) => {
    const weights = weightMap(WAVELETS[name], 64, 4)
    expect(weights.every((w) => Math.abs(w - 1) < 1e-9)).toBe(true)
  })

  // the shortcut - 1D norms multiplied - against the real thing: a 2D impulse in the middle of
  // each band, through the full 2D inverse
  it.each(['cdf53', 'cdf97'])('matches 2D impulses for %s', (name) => {
    const wavelet = WAVELETS[name]
    const size = 64
    const levels = 3
    const weights = weightMap(wavelet, size, levels)
    for (let level = 1; level <= levels; level++) {
      const half = size / 2 ** level
      const middle = Math.floor(half / 2)
      const spots = [
        [half + middle, middle], // HL
        [middle, half + middle], // LH
        [half + middle, half + middle], // HH
      ]
      if (level === levels) spots.push([middle, middle]) // LL
      for (const [x, y] of spots) {
        const impulse = new Float64Array(size * size)
        impulse[y * size + x] = 1
        const norm = Math.sqrt(energy(inverse2d(impulse, size, wavelet, levels)))
        expect(weights[y * size + x]).toBeCloseTo(norm, 9)
      }
    }
  })

  // the point of the weights: 5/3's raw magnitudes aren't comparable across levels, 9/7's
  // nearly are
  it('spreads widely for cdf53, stays near 1 for cdf97', () => {
    const spread = (name: string) => {
      const weights = weightMap(WAVELETS[name], 512, 6)
      let max = 0
      let min = Infinity
      for (const w of weights) {
        max = Math.max(max, w)
        min = Math.min(min, w)
      }
      return max / min
    }
    expect(spread('cdf53')).toBeGreaterThan(4)
    expect(spread('cdf97')).toBeLessThan(1.5)
  })
})

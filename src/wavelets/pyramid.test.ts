import { describe, expect, it } from 'vitest'
import { WAVELETS } from './families'
import { forward2d, inverse2d } from './pyramid'
import { energy, integerSignal, maxAbsDifference, randomSignal } from './test-signals'

const LEVELS = [1, 2, 3, 4, 5, 6]

/** a size × size image with value(x, y) at every pixel */
function image(size: number, value: (x: number, y: number) => number): Float64Array {
  const out = new Float64Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      out[y * size + x] = value(x, y)
    }
  }
  return out
}

/** the largest |value| in the w × h block at (x0, y0) */
function maxInBlock(
  data: Float64Array,
  size: number,
  x0: number,
  y0: number,
  w: number,
  h: number,
): number {
  let max = 0
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      max = Math.max(max, Math.abs(data[y * size + x]))
    }
  }
  return max
}

describe.each(Object.entries(WAVELETS))('%s', (name, wavelet) => {
  const size = 64
  const random = name === 'cdf53-integer' ? integerSignal(size * size) : randomSignal(size * size)

  it.each(LEVELS)('reconstructs a random image, %i levels', (levels) => {
    const c = forward2d(random, size, wavelet, levels)
    expect(maxAbsDifference(inverse2d(c, size, wavelet, levels), random)).toBeLessThan(1e-9)
  })

  it.each(LEVELS)('keeps a constant image in LL only, %i levels', (levels) => {
    const c = forward2d(
      image(size, () => 100),
      size,
      wavelet,
      levels,
    )
    const ll = size / 2 ** levels
    expect(maxInBlock(c, size, 0, 0, ll, ll)).toBeGreaterThan(1)
    // everything outside the LL corner: the full right strip, and below LL on the left
    expect(maxInBlock(c, size, ll, 0, size - ll, size)).toBeLessThan(1e-9)
    expect(maxInBlock(c, size, 0, ll, ll, size - ll)).toBeLessThan(1e-9)
  })
})

describe('the subband layout', () => {
  // vertical stripes vary along the rows only: row details (HL, top right) but no column
  // details (LH bottom left, HH bottom right)
  it('puts vertical stripes into HL', () => {
    const c = forward2d(
      image(64, (x) => (x % 3) * 50),
      64,
      WAVELETS.haar,
      1,
    )
    expect(maxInBlock(c, 64, 32, 0, 32, 32)).toBeGreaterThan(1)
    expect(maxInBlock(c, 64, 0, 32, 32, 32)).toBeLessThan(1e-9)
    expect(maxInBlock(c, 64, 32, 32, 32, 32)).toBeLessThan(1e-9)
  })
})

describe('the full 512×512 image', () => {
  const random = randomSignal(512 * 512, 11)

  it.each(['haar', 'cdf97', 'd4'])('%s reconstructs it at 6 levels', (name) => {
    const c = forward2d(random, 512, WAVELETS[name], 6)
    expect(maxAbsDifference(inverse2d(c, 512, WAVELETS[name], 6), random)).toBeLessThan(1e-9)
  })

  it.each(['haar', 'd4'])('%s preserves energy (orthonormal)', (name) => {
    const c = forward2d(random, 512, WAVELETS[name], 6)
    expect(energy(c) / energy(random)).toBeCloseTo(1, 10)
  })
})

describe('sizes', () => {
  it('rejects a size not divisible by 2^levels', () => {
    expect(() => forward2d(new Float64Array(48 * 48), 48, WAVELETS.haar, 5)).toThrow(/divisible/)
  })

  it('rejects a buffer of the wrong length', () => {
    expect(() => forward2d(new Float64Array(10), 4, WAVELETS.haar, 1)).toThrow(/4×4/)
  })
})

import { describe, expect, it } from 'vitest'
import { energy, maxAbsDifference, randomSignal } from '../wavelets/test-signals'
import { BLOCK, DCT_MATRIX, dct1d, forwardDct, idct1d, inverseDct } from './dct'

describe('the DCT matrix', () => {
  it('has orthonormal rows', () => {
    for (let u = 0; u < BLOCK; u++) {
      for (let v = 0; v < BLOCK; v++) {
        let dot = 0
        for (let x = 0; x < BLOCK; x++) dot += DCT_MATRIX[u][x] * DCT_MATRIX[v][x]
        expect(dot).toBeCloseTo(u === v ? 1 : 0, 12)
      }
    }
  })
})

describe('1D', () => {
  it('round-trips', () => {
    const x = randomSignal(BLOCK)
    expect(maxAbsDifference(idct1d(dct1d(x)), x)).toBeLessThan(1e-12)
  })

  it('turns a constant into the DC term alone', () => {
    const c = dct1d(new Float64Array(BLOCK).fill(5))
    expect(c[0]).toBeCloseTo(5 * Math.sqrt(BLOCK), 12)
    expect(maxAbsDifference(c.subarray(1), new Float64Array(BLOCK - 1))).toBeLessThan(1e-12)
  })
})

describe('2D, block by block', () => {
  const size = 64
  const plane = randomSignal(size * size, 9)

  it('round-trips', () => {
    expect(maxAbsDifference(inverseDct(forwardDct(plane, size), size), plane)).toBeLessThan(1e-10)
  })

  it('preserves energy (orthonormal)', () => {
    expect(energy(forwardDct(plane, size)) / energy(plane)).toBeCloseTo(1, 12)
  })

  // a constant block has one non-zero coefficient - its DC term, 8 × the value
  it('gives a constant block a single coefficient', () => {
    const constant = new Float64Array(size * size).fill(3)
    const c = forwardDct(constant, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isDc = x % BLOCK === 0 && y % BLOCK === 0
        expect(c[y * size + x]).toBeCloseTo(isDc ? 3 * BLOCK : 0, 10)
      }
    }
  })

  // the blocks are independent: changing one pixel changes only its own block
  it('keeps the blocks independent', () => {
    const changed = plane.slice()
    changed[10 * size + 20] += 50 // block (2, 1)
    const before = forwardDct(plane, size)
    const after = forwardDct(changed, size)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const inBlock = Math.floor(x / BLOCK) === 2 && Math.floor(y / BLOCK) === 1
        if (!inBlock) expect(after[y * size + x]).toBe(before[y * size + x])
      }
    }
  })
})

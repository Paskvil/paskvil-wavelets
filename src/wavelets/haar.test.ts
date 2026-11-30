import { describe, expect, it } from 'vitest'
import { haar } from './haar'
import { energy, maxAbsDifference, polynomialSignal, randomSignal } from './test-signals'

const LENGTHS = [2, 4, 8, 64, 512]

describe('haar', () => {
  it('computes scaled pair sums and differences', () => {
    const c = haar.forward(Float64Array.of(1, 3, 10, 6))
    const expected = [4 / Math.SQRT2, 16 / Math.SQRT2, 2 / Math.SQRT2, -4 / Math.SQRT2]
    expect(maxAbsDifference(c, Float64Array.from(expected))).toBeLessThan(1e-12)
  })

  it.each(LENGTHS)('reconstructs a random signal of length %i', (n) => {
    const x = randomSignal(n)
    expect(maxAbsDifference(haar.inverse(haar.forward(x)), x)).toBeLessThan(1e-12)
  })

  it('does not modify its input', () => {
    const x = randomSignal(8)
    const copy = x.slice()
    haar.inverse(haar.forward(x))
    expect([...x]).toEqual([...copy])
  })

  // one vanishing moment: a constant leaves no detail at all
  it('turns a constant into zero detail', () => {
    const c = haar.forward(polynomialSignal(64, [42]))
    expect(maxAbsDifference(c.subarray(32), new Float64Array(32))).toBe(0)
  })

  // ... but a line already does - the next families do better
  it('leaves detail for a line', () => {
    const c = haar.forward(polynomialSignal(64, [0, 1]))
    expect(Math.abs(c[32])).toBeGreaterThan(0.5)
  })

  it.each(LENGTHS)('preserves energy at length %i (orthonormal)', (n) => {
    const x = randomSignal(n, 7)
    expect(energy(haar.forward(x)) / energy(x)).toBeCloseTo(1, 12)
  })
})

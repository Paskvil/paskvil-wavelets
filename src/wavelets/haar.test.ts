import { describe, expect, it } from 'vitest'
import { haar } from './haar'
import { maxAbsDifference } from './test-signals'

// round trips, vanishing moments, energy: families.test.ts, for every family

describe('haar', () => {
  it('computes scaled pair sums and differences', () => {
    const c = haar.forward(Float64Array.of(1, 3, 10, 6))
    const expected = [4 / Math.SQRT2, 16 / Math.SQRT2, 2 / Math.SQRT2, -4 / Math.SQRT2]
    expect(maxAbsDifference(c, Float64Array.from(expected))).toBeLessThan(1e-12)
  })
})

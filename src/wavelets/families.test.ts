import { describe, expect, it } from 'vitest'
import { cdf53, cdf53Integer } from './cdf53'
import { cdf97 } from './cdf97'
import { d4 } from './d4'
import { VANISHING_MOMENTS, WAVELETS } from './families'
import {
  energy,
  integerSignal,
  maxAbsDifference,
  polynomialSignal,
  randomSignal,
} from './test-signals'

const FAMILIES = Object.entries(WAVELETS)
const LENGTHS = [2, 4, 8, 64, 512]

/** the largest detail coefficient, skipping `margin` at both ends - where the boundary extension is in play */
function maxInteriorDetail(coefficients: Float64Array, margin: number): number {
  const half = coefficients.length / 2
  let max = 0
  for (let i = half + margin; i < coefficients.length - margin; i++) {
    max = Math.max(max, Math.abs(coefficients[i]))
  }
  return max
}

describe.each(FAMILIES)('%s', (name, wavelet) => {
  // the integer version needs integer input, the rest takes anything
  const signal = (n: number, seed?: number) =>
    name === 'cdf53-integer' ? integerSignal(n, seed) : randomSignal(n, seed)

  it.each(LENGTHS)('reconstructs a random signal of length %i', (n) => {
    const x = signal(n)
    expect(maxAbsDifference(wavelet.inverse(wavelet.forward(x)), x)).toBeLessThan(1e-10)
  })

  it('does not modify its input', () => {
    const x = signal(16)
    const copy = x.slice()
    wavelet.forward(x)
    wavelet.inverse(x)
    expect([...x]).toEqual([...copy])
  })

  // the vanishing moments: a polynomial below that degree is predicted exactly - no detail,
  // at least away from the ends
  const moments = VANISHING_MOMENTS[name]
  const belowDegree = [7, 2, -3, 1].slice(0, moments)
  const atDegree = [...new Array<number>(moments).fill(0), 1]

  it(`turns a polynomial of degree ${moments - 1} into zero detail`, () => {
    const x = polynomialSignal(64, belowDegree)
    const largest = Math.max(...x.map(Math.abs))
    expect(maxInteriorDetail(wavelet.forward(x), 3)).toBeLessThan(1e-10 * largest)
  })

  it(`leaves detail for a polynomial of degree ${moments}`, () => {
    const x = polynomialSignal(64, atDegree)
    expect(maxInteriorDetail(wavelet.forward(x), 3)).toBeGreaterThan(0.1)
  })
})

describe('orthonormal families', () => {
  it.each(['haar', 'd4'])('%s preserves energy', (name) => {
    const x = randomSignal(512, 3)
    expect(energy(WAVELETS[name].forward(x)) / energy(x)).toBeCloseTo(1, 12)
  })
})

describe('boundaries', () => {
  // a ramp, slope 1: inside, every detail of 5/3, 9/7 and D4 is zero (one degree below their
  // moments). at the ends it depends on the extension
  const ramp = polynomialSignal(64, [0, 1])

  it.each([cdf53, cdf97])('$name: symmetric extension keeps the edge details small', (wavelet) => {
    expect(maxInteriorDetail(wavelet.forward(ramp), 0)).toBeLessThan(2)
  })

  // the periodic extension joins 63 back to 0 - a jump of 63, and a big detail coefficient
  // that has nothing to do with the image
  it('d4: periodic extension sees a jump where the ends meet', () => {
    expect(maxInteriorDetail(d4.forward(ramp), 0)).toBeGreaterThan(10)
  })
})

describe('cdf53Integer', () => {
  const x = integerSignal(512, 5)

  it('gives integer coefficients and an exact round trip', () => {
    const c = cdf53Integer.forward(x)
    expect(c.every(Number.isInteger)).toBe(true)
    expect([...cdf53Integer.inverse(c)]).toEqual([...x])
  })

  it('stays within rounding of the float 5/3', () => {
    expect(maxAbsDifference(cdf53Integer.forward(x), cdf53.forward(x))).toBeLessThanOrEqual(1)
  })
})

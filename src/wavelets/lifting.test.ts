import { describe, expect, it } from 'vitest'
import { concat, halves, merge, split } from './lifting'

describe('split / merge', () => {
  it('splits into even and odd samples', () => {
    const { even, odd } = split(Float64Array.of(0, 1, 2, 3, 4, 5))
    expect([...even]).toEqual([0, 2, 4])
    expect([...odd]).toEqual([1, 3, 5])
  })

  it('merge undoes split', () => {
    const x = Float64Array.of(7, -1, 3.5, 2, 0, 9)
    const { even, odd } = split(x)
    expect([...merge(even, odd)]).toEqual([...x])
  })

  it('rejects an odd length', () => {
    expect(() => split(Float64Array.of(1, 2, 3))).toThrow(/even/)
  })
})

describe('concat / halves', () => {
  it('halves undoes concat', () => {
    const { approximation, detail } = halves(concat(Float64Array.of(1, 2), Float64Array.of(3, 4)))
    expect([...approximation]).toEqual([1, 2])
    expect([...detail]).toEqual([3, 4])
  })
})

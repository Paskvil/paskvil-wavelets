import { describe, expect, it } from 'vitest'
import { keepTop, keptPerChannel, rank } from './threshold'

describe('rank', () => {
  it('orders by |c| · weight, over all channels', () => {
    const channels = [Float64Array.of(1, -5, 2), Float64Array.of(-4, 0, 3)]
    const weights = Float64Array.of(1, 1, 1)
    // channel 0 at 0..2, channel 1 at 3..5
    expect([...rank({ channels, weights })].slice(0, 4)).toEqual([1, 3, 5, 2])
  })

  it('lets a weight beat a bigger magnitude', () => {
    const channels = [Float64Array.of(10, 3)]
    expect([...rank({ channels, weights: Float64Array.of(1, 5) })]).toEqual([1, 0])
  })
})

describe('keepTop', () => {
  const channels = [Float64Array.of(1, -5, 2), Float64Array.of(-4, 0, 3)]
  const order = rank({ channels, weights: Float64Array.of(1, 1, 1) })

  it('keeps the first N of the ranking and zeroes the rest', () => {
    const kept = keepTop(channels, order, 3)
    expect([...kept[0]]).toEqual([0, -5, 0])
    expect([...kept[1]]).toEqual([-4, 0, 3])
  })

  it('does not modify the input', () => {
    keepTop(channels, order, 1)
    expect([...channels[0]]).toEqual([1, -5, 2])
  })

  it('counts the kept coefficients per channel', () => {
    expect(keptPerChannel(order, 3, 2)).toEqual([1, 2])
  })
})

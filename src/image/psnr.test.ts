import { describe, expect, it } from 'vitest'
import { psnr } from './psnr'
import { rgbImage } from './rgb-image'

describe('psnr', () => {
  const grey = rgbImage(2, new Uint8Array(12).fill(100))

  it('is infinite for identical images', () => {
    expect(psnr(grey, grey)).toBe(Infinity)
  })

  it('is 20 · log10(255) ≈ 48.13 dB when every value is off by one', () => {
    const offByOne = rgbImage(2, new Uint8Array(12).fill(101))
    expect(psnr(grey, offByOne)).toBeCloseTo(20 * Math.log10(255), 9)
  })
})

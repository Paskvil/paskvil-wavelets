import type { RgbImage } from './rgb-image'

/**
 * peak signal-to-noise ratio in dB, over all three RGB channels of two 8-bit images
 *
 * 10 · log10(255² / mean squared error) - higher is better, Infinity for identical images.
 * a rough guide: below ~25 dB the damage is obvious, above ~40 dB hard to see
 */
export function psnr(a: RgbImage, b: RgbImage): number {
  if (a.size !== b.size) {
    throw new Error(`psnr: sizes differ, ${a.size} and ${b.size}`)
  }
  let sumOfSquares = 0
  for (let i = 0; i < a.rgb.length; i++) {
    const difference = a.rgb[i] - b.rgb[i]
    sumOfSquares += difference * difference
  }
  const meanSquaredError = sumOfSquares / a.rgb.length
  return 10 * Math.log10((255 * 255) / meanSquaredError)
}

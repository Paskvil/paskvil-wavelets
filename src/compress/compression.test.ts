import { describe, expect, it } from 'vitest'
import { psnr } from '../image/psnr'
import { rgbImage, type RgbImage } from '../image/rgb-image'
import { WAVELETS } from '../wavelets/families'
import { analyze, coefficientBudget, reconstruct } from './compression'
import { dctTransform, waveletTransform, type Transform2d } from './transforms'

/** a 64×64 test picture: smooth colour gradients, a sharp-edged disc, and some fine stripes */
function testImage(): RgbImage {
  const size = 64
  const rgb = new Uint8Array(size * size * 3)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inDisc = (x - 40) ** 2 + (y - 24) ** 2 < 12 ** 2
      const stripes = y > 48 && x % 4 < 2 ? 60 : 0
      const i = 3 * (y * size + x)
      rgb[i] = inDisc ? 230 : 40 + 2 * x
      rgb[i + 1] = inDisc ? 60 : 30 + 3 * y - stripes / 2
      rgb[i + 2] = inDisc ? 50 : 200 - x - y + stripes
    }
  }
  return rgbImage(size, rgb)
}

const TRANSFORMS: [string, Transform2d][] = [
  ...['haar', 'cdf53', 'cdf97', 'd4'].map((name): [string, Transform2d] => [
    name,
    waveletTransform(WAVELETS[name], 3),
  ]),
  ['dct', dctTransform],
]

describe.each(TRANSFORMS)('%s', (_name, transform) => {
  const image = testImage()
  const analysis = analyze(image, transform)

  it('reconstructs the image exactly from all coefficients', () => {
    const all = reconstruct(analysis, analysis.order.length)
    expect(psnr(image, all.image)).toBe(Infinity)
  })

  it('gets better with a bigger budget', () => {
    const results = [0.01, 0.05, 0.2].map((fraction) =>
      psnr(image, reconstruct(analysis, coefficientBudget(analysis, fraction)).image),
    )
    expect(results[0]).toBeLessThan(results[1])
    expect(results[1]).toBeLessThan(results[2])
  })

  it('reports the kept coefficients per channel', () => {
    const { kept } = reconstruct(analysis, 500)
    expect(kept.total).toBe(500)
    expect(kept.y + kept.cb + kept.cr).toBe(500)
  })

  it('gives a flat grey from no coefficients', () => {
    const { image: empty } = reconstruct(analysis, 0)
    expect(new Set(empty.rgb)).toEqual(new Set([128]))
  })
})

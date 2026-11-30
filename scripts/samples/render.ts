/**
 * writes sample reconstructions of the default image as PNGs, for a sanity look -
 * `npm run samples [-- --out <dir>]` (default dist/samples)
 *
 * every lossy family at 5 levels and the 8×8 DCT, at a few budgets, plus a table of PSNR and
 * how the kept coefficients split between Y, Cb and Cr. also compares the weighted ranking
 * against plain magnitude - the weights should win for 5/3 and change little for the others
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { rank } from '../../src/compress/threshold'
import { analyze, coefficientBudget, reconstruct } from '../../src/compress/compression'
import { dctTransform, waveletTransform, type Transform2d } from '../../src/compress/transforms'
import { psnr } from '../../src/image/psnr'
import { rgbImage } from '../../src/image/rgb-image'
import { WAVELETS } from '../../src/wavelets/families'
import { decodePng, encodePng } from './png'

const FAMILIES = ['haar', 'cdf53', 'cdf97', 'd4']
const BUDGETS = [0.005, 0.01, 0.02, 0.05, 0.1]
const LEVELS = 5

const outIndex = process.argv.indexOf('--out')
const outDir = outIndex >= 0 ? process.argv[outIndex + 1] : 'dist/samples'
mkdirSync(outDir, { recursive: true })

const png = decodePng(readFileSync('assets/kodim23-512.png'))
const original = rgbImage(png.width, png.rgb)
writeFileSync(join(outDir, 'original.png'), encodePng(original.size, original.size, original.rgb))

console.log(`family  keep    PSNR dB   Y / Cb / Cr share   (unweighted PSNR)`)
const TRANSFORMS: [string, Transform2d][] = [
  ...FAMILIES.map((name): [string, Transform2d] => [
    name,
    waveletTransform(WAVELETS[name], LEVELS),
  ]),
  ['dct', dctTransform],
]

for (const [name, transform] of TRANSFORMS) {
  const start = performance.now()
  const analysis = analyze(original, transform)
  const analyzeMs = performance.now() - start
  // the same coefficients ranked by plain magnitude - all weights 1
  const unweighted = {
    ...analysis,
    order: rank({
      ...analysis.coefficients,
      weights: new Float64Array(analysis.size ** 2).fill(1),
    }),
  }

  let reconstructMs = 0
  for (const fraction of BUDGETS) {
    const count = coefficientBudget(analysis, fraction)
    const reconstructStart = performance.now()
    const result = reconstruct(analysis, count)
    reconstructMs = performance.now() - reconstructStart
    const quality = psnr(original, result.image)
    const plain = psnr(original, reconstruct(unweighted, count).image)
    const share = (n: number) => `${((100 * n) / count).toFixed(0)}%`.padStart(4)
    console.log(
      `${name.padEnd(7)} ${`${(100 * fraction).toFixed(1)}%`.padStart(5)}  ${quality.toFixed(2).padStart(7)}` +
        `   ${share(result.kept.y)} / ${share(result.kept.cb)} / ${share(result.kept.cr)}` +
        `      (${plain.toFixed(2)})`,
    )
    const levels = transform.kind === 'wavelet' ? `-${LEVELS}levels` : ''
    const file = `${name}${levels}-${(100 * fraction).toFixed(1)}pct.png`
    writeFileSync(join(outDir, file), encodePng(analysis.size, analysis.size, result.image.rgb))
  }
  console.log(
    `        (analyze: ${analyzeMs.toFixed(0)} ms, reconstruct: ${reconstructMs.toFixed(0)} ms)`,
  )
}
console.log(`\nPNGs in ${outDir}`)

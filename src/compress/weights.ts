// how much each coefficient matters - the compression weights
//
// dropping coefficient c (setting it to 0) changes the reconstruction by c times its
// *synthesis function* - the picture the inverse transform paints for a lone 1 at that spot.
// the damage, as energy (sum of squares), is c² · ‖synthesis function‖². so the coefficients
// to keep are the ones with the largest |c| · ‖synthesis function‖, not simply the largest |c|
//
// - orthonormal wavelets (Haar, D4): every synthesis function has norm 1 - the weights are 1
//   and plain magnitude is right
// - CDF 5/3 (unscaled): the norms differ per level and band, a lot
// - CDF 9/7 (nearly orthonormal scaling): close to 1, but not exactly
//
// the norm only depends on the level and the band, so it's computed once per band: put a 1 in
// the middle of the band (away from the boundaries), run the inverse, measure. and since the
// 2D transform is separable, a 2D synthesis function is a product of two 1D ones - row × column
// - so is its norm, and 1D impulses are enough
//
// the integer 5/3 isn't linear (the rounding), so it has no synthesis functions - it's not
// used for compression (not in the UI, see PLAN.md)

import type { Wavelet } from '../wavelets/lifting'

export type Band = 'LL' | 'HL' | 'LH' | 'HH'

/** which subband a coefficient at (x, y) of a Mallat pyramid is in, and at which level (1 = finest) */
export function bandOf(
  x: number,
  y: number,
  size: number,
  levels: number,
): { level: number; band: Band } {
  for (let level = 1; level <= levels; level++) {
    const half = size / 2 ** level
    if (x >= half || y >= half) {
      const band = x >= half && y >= half ? 'HH' : x >= half ? 'HL' : 'LH'
      return { level, band }
    }
  }
  return { level: levels, band: 'LL' }
}

/**
 * the 1D synthesis norms, per level (index 0 = level 1): of an approximation coefficient after
 * that many levels, and of a detail coefficient of that level
 */
export function synthesisNorms1d(
  wavelet: Wavelet,
  size: number,
  levels: number,
): { approximation: number[]; detail: number[] } {
  const approximation: number[] = []
  const detail: number[] = []
  for (let level = 1; level <= levels; level++) {
    const bandLength = size / 2 ** level
    // approximation band: [0, bandLength), detail band: [bandLength, 2 · bandLength)
    approximation.push(impulseNorm(wavelet, size, level, Math.floor(bandLength / 2)))
    detail.push(impulseNorm(wavelet, size, level, bandLength + Math.floor(bandLength / 2)))
  }
  return { approximation, detail }
}

/** the norm of what the inverse paints for a lone 1 at `position`, in a `level`-level 1D pyramid */
function impulseNorm(wavelet: Wavelet, size: number, level: number, position: number): number {
  let signal = new Float64Array(size)
  signal[position] = 1
  // the 1D pyramid backwards: each level inverts the first `length` values
  for (let l = level; l >= 1; l--) {
    const length = size / 2 ** (l - 1)
    const restored = wavelet.inverse(signal.subarray(0, length))
    signal = signal.slice()
    signal.set(restored, 0)
  }
  let sumOfSquares = 0
  for (let i = 0; i < size; i++) {
    sumOfSquares += signal[i] * signal[i]
  }
  return Math.sqrt(sumOfSquares)
}

/** the weight of every coefficient of a size × size pyramid, in the same layout */
export function weightMap(wavelet: Wavelet, size: number, levels: number): Float64Array {
  const norms = synthesisNorms1d(wavelet, size, levels)
  // the 1D norm along one direction, for a band of a level: the high side is the detail,
  // the low side the approximation of the same level
  const rowNorm = (band: Band, level: number) =>
    band === 'HL' || band === 'HH' ? norms.detail[level - 1] : norms.approximation[level - 1]
  const columnNorm = (band: Band, level: number) =>
    band === 'LH' || band === 'HH' ? norms.detail[level - 1] : norms.approximation[level - 1]

  const weights = new Float64Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const { level, band } = bandOf(x, y, size, levels)
      weights[y * size + x] = rowNorm(band, level) * columnNorm(band, level)
    }
  }
  return weights
}

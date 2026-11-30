// the whole wavelet pipeline, in two halves:
//
//   analyze     (slow, once per image / wavelet / levels)
//     RGB -> YCbCr -> level shift (-128) -> 2D wavelet transform per channel -> ranking
//   reconstruct (fast, once per budget - every move of the slider)
//     keep the top N of the ranking -> inverse transform -> +128 -> RGB
//
// the level shift centres every channel on 0, as JPEG does. without it the LL band carries a
// huge constant offset - always kept, so harmless for the result, but it would skew the
// ranking (and the coefficient view) for no reason

import { fromYCbCr, toYCbCr } from '../image/color'
import type { RgbImage } from '../image/rgb-image'
import type { Wavelet } from '../wavelets/lifting'
import { forward2d, inverse2d } from '../wavelets/pyramid'
import { keepTop, keptPerChannel, rank, type WeightedCoefficients } from './threshold'
import { weightMap } from './weights'

export interface WaveletAnalysis {
  readonly size: number
  readonly wavelet: Wavelet
  readonly levels: number
  /** Y, Cb, Cr coefficients (Mallat layout) and the weights */
  readonly coefficients: WeightedCoefficients
  /** all coefficients of all three channels, most important first (see `rank`) */
  readonly order: Uint32Array
}

export interface Reconstruction {
  readonly image: RgbImage
  /** Y, Cb, Cr coefficients with the dropped ones zeroed - for the coefficient view */
  readonly keptCoefficients: readonly Float64Array[]
  /** how many coefficients were kept, in total and per channel */
  readonly kept: {
    readonly total: number
    readonly y: number
    readonly cb: number
    readonly cr: number
  }
}

export function analyze(image: RgbImage, wavelet: Wavelet, levels: number): WaveletAnalysis {
  const planes = toYCbCr(image)
  const channels = [planes.y, planes.cb, planes.cr].map((plane) =>
    forward2d(shifted(plane, -128), image.size, wavelet, levels),
  )
  const coefficients = { channels, weights: weightMap(wavelet, image.size, levels) }
  return { size: image.size, wavelet, levels, coefficients, order: rank(coefficients) }
}

/** the image rebuilt from only the `count` most important coefficients */
export function reconstruct(analysis: WaveletAnalysis, count: number): Reconstruction {
  const { size, wavelet, levels, coefficients, order } = analysis
  const kept = keepTop(coefficients.channels, order, count)
  const [y, cb, cr] = kept.map((channel) =>
    shifted(inverse2d(channel, size, wavelet, levels), +128),
  )
  const [keptY, keptCb, keptCr] = keptPerChannel(order, count, 3)
  return {
    image: fromYCbCr({ y, cb, cr }, size),
    keptCoefficients: kept,
    kept: { total: keptY + keptCb + keptCr, y: keptY, cb: keptCb, cr: keptCr },
  }
}

/** a budget as a fraction of all coefficients (0..1) -> a coefficient count */
export function coefficientBudget(analysis: WaveletAnalysis, fraction: number): number {
  return Math.round(fraction * analysis.order.length)
}

/** a copy with `offset` added to every value */
function shifted(plane: Float64Array, offset: number): Float64Array {
  const out = new Float64Array(plane.length)
  for (let i = 0; i < plane.length; i++) {
    out[i] = plane[i] + offset
  }
  return out
}

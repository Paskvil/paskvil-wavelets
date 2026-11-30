// the 2D transforms the compression can run on - a wavelet pyramid, or JPEG's 8×8 DCT.
// both turn a plane into the same number of coefficients and back, and say how much each
// coefficient matters (its weight), so one compression pipeline serves both

import { BLOCK, forwardDct, inverseDct } from '../dct/dct'
import type { Wavelet } from '../wavelets/lifting'
import { forward2d, inverse2d } from '../wavelets/pyramid'
import { weightMap } from './weights'

interface TransformBase {
  /** the same key = the same coefficients - an analysis can be reused */
  readonly key: string
  forward(plane: Float64Array, size: number): Float64Array
  inverse(coefficients: Float64Array, size: number): Float64Array
  /** one weight per coefficient: the norm of its synthesis function (see weights.ts) */
  weights(size: number): Float64Array
}

export interface WaveletTransform extends TransformBase {
  readonly kind: 'wavelet'
  readonly wavelet: Wavelet
  readonly levels: number
}

export interface DctTransform extends TransformBase {
  readonly kind: 'dct'
}

export type Transform2d = WaveletTransform | DctTransform

export function waveletTransform(wavelet: Wavelet, levels: number): WaveletTransform {
  return {
    kind: 'wavelet',
    key: `${wavelet.name}/${levels}`,
    wavelet,
    levels,
    forward: (plane, size) => forward2d(plane, size, wavelet, levels),
    inverse: (coefficients, size) => inverse2d(coefficients, size, wavelet, levels),
    weights: (size) => weightMap(wavelet, size, levels),
  }
}

export const dctTransform: DctTransform = {
  kind: 'dct',
  key: `dct${BLOCK}`,
  forward: forwardDct,
  inverse: inverseDct,
  // orthonormal - every cosine pattern has norm 1
  weights: (size) => new Float64Array(size * size).fill(1),
}

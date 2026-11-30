// the lifting scheme, the parts every wavelet family shares
//
// a one-level transform of a signal x (even length n):
//   1. split   - even samples x[0], x[2], ... and odd samples x[1], x[3], ...
//   2. predict - odd[i] -= (a guess of odd[i] from the even neighbours)
//                what's left of odd is the *detail*: how far the signal is from the guess
//   3. update  - even[i] += (a correction from the details around it)
//                so even becomes a smoothed, half-length version of x: the *approximation*
//   4. scale   - (optional) multiply both halves by constants, e.g. to make the transform
//                orthonormal
//
// every step is trivially invertible - run them backwards with the signs flipped - so the
// whole transform is, no matter what the predict / update functions are

/** one level of a wavelet transform, by lifting */
export interface Wavelet {
  readonly name: string
  /** x (even length) -> [approximation (n/2) | detail (n/2)] */
  forward(x: Float64Array): Float64Array
  /** [approximation | detail] -> x, the exact inverse of `forward` */
  inverse(coefficients: Float64Array): Float64Array
}

/** step 1: x -> even and odd samples, each half as long */
export function split(x: Float64Array): { even: Float64Array; odd: Float64Array } {
  if (x.length % 2 !== 0) {
    throw new Error(`split: the signal length must be even, got ${x.length}`)
  }
  const half = x.length / 2
  const even = new Float64Array(half)
  const odd = new Float64Array(half)
  for (let i = 0; i < half; i++) {
    even[i] = x[2 * i]
    odd[i] = x[2 * i + 1]
  }
  return { even, odd }
}

/** the inverse of `split`: interleave the even and odd samples back into one signal */
export function merge(even: Float64Array, odd: Float64Array): Float64Array {
  if (even.length !== odd.length) {
    throw new Error(`merge: halves of different lengths, ${even.length} and ${odd.length}`)
  }
  const x = new Float64Array(2 * even.length)
  for (let i = 0; i < even.length; i++) {
    x[2 * i] = even[i]
    x[2 * i + 1] = odd[i]
  }
  return x
}

/** [approximation | detail] in one array - the layout `forward` returns */
export function concat(approximation: Float64Array, detail: Float64Array): Float64Array {
  const out = new Float64Array(approximation.length + detail.length)
  out.set(approximation, 0)
  out.set(detail, approximation.length)
  return out
}

/** the inverse of `concat`: copies of the two halves */
export function halves(coefficients: Float64Array): {
  approximation: Float64Array
  detail: Float64Array
} {
  if (coefficients.length % 2 !== 0) {
    throw new Error(`halves: the length must be even, got ${coefficients.length}`)
  }
  const half = coefficients.length / 2
  return {
    approximation: coefficients.slice(0, half),
    detail: coefficients.slice(half),
  }
}

// CDF 9/7 - the wavelet of lossy JPEG 2000
//
// two rounds of predict + update, then scaling. each step has the 5/3 shape - look at the two
// neighbours, add a multiple of their sum - just with other weights:
//   predict 1: odd[i]  += α (even[i] + even[i+1])
//   update 1:  even[i] += β (odd[i-1] + odd[i])
//   predict 2: odd[i]  += γ (even[i] + even[i+1])
//   update 2:  even[i] += δ (odd[i-1] + odd[i])
//   scale:     even *= ζ, odd /= ζ
//
// α..δ come from factoring the 9- and 7-tap filters into lifting steps (Daubechies & Sweldens,
// 1998). the result predicts cubics exactly: 4 vanishing moments, so smooth image regions
// leave almost no detail
//
// scaling: ζ = √2 / K, with K = the lowpass gain of the unscaled steps. that gives both halves
// the gain of an orthonormal transform (√2), so 9/7 is *nearly* orthonormal - the compression
// weights (synthesis norms, see PLAN.md) come out close to 1, but not exactly
//
// boundaries: whole-sample symmetric (see boundaries.ts)

import { evenSymmetric, oddSymmetric } from './boundaries'
import { concat, halves, merge, split, type Wavelet } from './lifting'

const ALPHA = -1.586134342059924
const BETA = -0.052980118572961
const GAMMA = 0.882911075530934
const DELTA = 0.443506852043971
const K = 1.230174104914001
const ZETA = Math.SQRT2 / K

export const cdf97: Wavelet = {
  name: 'cdf97',

  forward(x) {
    const { even, odd } = split(x)
    const n = even.length

    for (let i = 0; i < n; i++) {
      odd[i] += ALPHA * (even[i] + evenSymmetric(even, i + 1))
    }
    for (let i = 0; i < n; i++) {
      even[i] += BETA * (oddSymmetric(odd, i - 1) + odd[i])
    }
    for (let i = 0; i < n; i++) {
      odd[i] += GAMMA * (even[i] + evenSymmetric(even, i + 1))
    }
    for (let i = 0; i < n; i++) {
      even[i] += DELTA * (oddSymmetric(odd, i - 1) + odd[i])
    }
    for (let i = 0; i < n; i++) {
      even[i] *= ZETA
      odd[i] /= ZETA
    }

    return concat(even, odd)
  },

  inverse(coefficients) {
    const { approximation: even, detail: odd } = halves(coefficients)
    const n = even.length

    for (let i = 0; i < n; i++) {
      even[i] /= ZETA
      odd[i] *= ZETA
    }
    for (let i = 0; i < n; i++) {
      even[i] -= DELTA * (oddSymmetric(odd, i - 1) + odd[i])
    }
    for (let i = 0; i < n; i++) {
      odd[i] -= GAMMA * (even[i] + evenSymmetric(even, i + 1))
    }
    for (let i = 0; i < n; i++) {
      even[i] -= BETA * (oddSymmetric(odd, i - 1) + odd[i])
    }
    for (let i = 0; i < n; i++) {
      odd[i] -= ALPHA * (even[i] + evenSymmetric(even, i + 1))
    }

    return merge(even, odd)
  },
}

// Daubechies D4 - orthogonal, for contrast with the biorthogonal CDF pair
//
// the lifting factorization (Daubechies & Sweldens, 1998) - it starts with an update, not a
// predict: lifting steps can come in either order, as long as the inverse undoes them backwards
//   update 1:  s[i]  = even[i] + √3 odd[i]
//   predict:   d[i]  = odd[i] - (√3/4) s[i] - ((√3 - 2)/4) s[i-1]
//   update 2:  s[i] -= d[i+1]
//   scale:     s *= (√3 - 1)/√2, d *= (√3 + 1)/√2
//
// orthonormal like Haar, but with 2 vanishing moments (lines leave no detail) like 5/3.
// the price: its filters aren't symmetric, so its basis functions are lopsided - and
// symmetric boundary extension would cost it its orthonormality
//
// boundaries: periodic (see boundaries.ts)

import { periodic } from './boundaries'
import { concat, halves, merge, split, type Wavelet } from './lifting'

const SQRT3 = Math.sqrt(3)
const SCALE_EVEN = (SQRT3 - 1) / Math.SQRT2
const SCALE_ODD = (SQRT3 + 1) / Math.SQRT2

export const d4: Wavelet = {
  name: 'd4',

  forward(x) {
    const { even, odd } = split(x)
    const n = even.length

    for (let i = 0; i < n; i++) {
      even[i] += SQRT3 * odd[i]
    }
    for (let i = 0; i < n; i++) {
      odd[i] -= (SQRT3 / 4) * even[i] + ((SQRT3 - 2) / 4) * periodic(even, i - 1)
    }
    for (let i = 0; i < n; i++) {
      even[i] -= periodic(odd, i + 1)
    }
    for (let i = 0; i < n; i++) {
      even[i] *= SCALE_EVEN
      odd[i] *= SCALE_ODD
    }

    return concat(even, odd)
  },

  inverse(coefficients) {
    const { approximation: even, detail: odd } = halves(coefficients)
    const n = even.length

    for (let i = 0; i < n; i++) {
      even[i] /= SCALE_EVEN
      odd[i] /= SCALE_ODD
    }
    for (let i = 0; i < n; i++) {
      even[i] += periodic(odd, i + 1)
    }
    for (let i = 0; i < n; i++) {
      odd[i] += (SQRT3 / 4) * even[i] + ((SQRT3 - 2) / 4) * periodic(even, i - 1)
    }
    for (let i = 0; i < n; i++) {
      even[i] -= SQRT3 * odd[i]
    }

    return merge(even, odd)
  },
}

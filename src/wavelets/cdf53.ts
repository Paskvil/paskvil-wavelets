// CDF 5/3, a.k.a. LeGall 5/3 - the wavelet of lossless JPEG 2000
//
// one predict, one update, both looking at the two neighbours:
//   predict: an odd sample is guessed as the average of its even neighbours (a straight line
//            through them)                      -> d[i] = odd[i] - (even[i] + even[i+1]) / 2
//   update:  even[i] += (d[i-1] + d[i]) / 4     -> keeps the signal's mean in the approximation
//
// a straight line is predicted exactly, so lines leave no detail (2 vanishing moments - Haar
// has 1, constants only). the names: the analysis lowpass filter has 5 taps, the highpass 3
//
// no scaling, as in JPEG 2000 - so it's not orthonormal, and compression weighs each
// coefficient by its subband's synthesis norm instead (see PLAN.md)
//
// boundaries: whole-sample symmetric (see boundaries.ts)
//
// cdf53Integer is the same with the predictions rounded down to integers: integers in,
// integers out, exactly invertible - what lossless JPEG 2000 stores

import { evenSymmetric, oddSymmetric } from './boundaries'
import { concat, halves, merge, split, type Wavelet } from './lifting'

export const cdf53: Wavelet = {
  name: 'cdf53',

  forward(x) {
    const { even, odd } = split(x)
    const n = even.length

    // predict: the line through the two even neighbours
    for (let i = 0; i < n; i++) {
      odd[i] -= (even[i] + evenSymmetric(even, i + 1)) / 2
    }
    // update: a quarter of the neighbouring details
    for (let i = 0; i < n; i++) {
      even[i] += (oddSymmetric(odd, i - 1) + odd[i]) / 4
    }

    return concat(even, odd)
  },

  inverse(coefficients) {
    const { approximation: even, detail: odd } = halves(coefficients)
    const n = even.length

    for (let i = 0; i < n; i++) {
      even[i] -= (oddSymmetric(odd, i - 1) + odd[i]) / 4
    }
    for (let i = 0; i < n; i++) {
      odd[i] += (even[i] + evenSymmetric(even, i + 1)) / 2
    }

    return merge(even, odd)
  },
}

/** integer-to-integer CDF 5/3: integer input gives integer coefficients and an exact round trip */
export const cdf53Integer: Wavelet = {
  name: 'cdf53-integer',

  forward(x) {
    const { even, odd } = split(x)
    const n = even.length

    // the same steps, each correction rounded down - the inverse computes the very same
    // rounded value from the very same inputs, and subtracts it back
    for (let i = 0; i < n; i++) {
      odd[i] -= Math.floor((even[i] + evenSymmetric(even, i + 1)) / 2)
    }
    for (let i = 0; i < n; i++) {
      even[i] += Math.floor((oddSymmetric(odd, i - 1) + odd[i] + 2) / 4)
    }

    return concat(even, odd)
  },

  inverse(coefficients) {
    const { approximation: even, detail: odd } = halves(coefficients)
    const n = even.length

    for (let i = 0; i < n; i++) {
      even[i] -= Math.floor((oddSymmetric(odd, i - 1) + odd[i] + 2) / 4)
    }
    for (let i = 0; i < n; i++) {
      odd[i] += Math.floor((even[i] + evenSymmetric(even, i + 1)) / 2)
    }

    return merge(even, odd)
  },
}

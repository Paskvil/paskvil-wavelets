// the Haar wavelet - the simplest one, and the baseline
//
// it looks at disjoint pairs (a, b) = (x[2i], x[2i+1]):
//   predict: b is guessed to equal a           -> d = b - a
//   update:  a becomes the pair's average      -> s = a + d/2 = (a + b) / 2
//   scale:   s *= √2, d /= √2                  -> s = (a + b) / √2, d = (b - a) / √2
//
// the scaled version is orthonormal: the energy (sum of squares) of the coefficients equals
// the signal's, and dropping a coefficient costs exactly its square in the reconstruction
//
// boundaries: none needed - the pairs never reach past the signal's ends

import { concat, halves, merge, split, type Wavelet } from './lifting'

const SQRT2 = Math.SQRT2

export const haar: Wavelet = {
  name: 'haar',

  forward(x) {
    const { even, odd } = split(x)
    const n = even.length

    // predict: each odd sample is guessed to equal its even neighbour
    for (let i = 0; i < n; i++) {
      odd[i] -= even[i]
    }
    // update: each even sample becomes the average of its pair
    for (let i = 0; i < n; i++) {
      even[i] += odd[i] / 2
    }
    // scale to orthonormal
    for (let i = 0; i < n; i++) {
      even[i] *= SQRT2
      odd[i] /= SQRT2
    }

    return concat(even, odd)
  },

  inverse(coefficients) {
    const { approximation: even, detail: odd } = halves(coefficients)
    const n = even.length

    // the same steps backwards, signs flipped
    for (let i = 0; i < n; i++) {
      even[i] /= SQRT2
      odd[i] *= SQRT2
    }
    for (let i = 0; i < n; i++) {
      even[i] -= odd[i] / 2
    }
    for (let i = 0; i < n; i++) {
      odd[i] += even[i]
    }

    return merge(even, odd)
  },
}

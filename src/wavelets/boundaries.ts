// what a lifting step sees past the ends of the signal
//
// a predict step at the last odd sample wants the even sample *after* it, an update step at
// the first even sample wants the odd sample *before* it - neither exists, so the signal is
// extended. how matters: a bad extension creates a jump at the edge, the jump creates big
// detail coefficients, and when those get dropped the edge smears - artifacts that look
// just like compression artifacts, but aren't
//
// the steps here only ever reach one sample past an end, so only those two cases are covered
//
// and one rule for any extension: a lifting step corrects one half (even or odd) using only
// the *other* half - that's what makes it invertible, the inverse recomputes the very same
// correction and subtracts it. so an extended even sample must come from the even samples,
// an extended odd one from the odd samples

/**
 * whole-sample symmetric extension, the even samples' right end: x[N] = x[N-2], i.e.
 * even[n] = even[n-1]. mirrors around the last sample without repeating it
 *
 * for the CDF wavelets (5/3, 9/7): a mirror has no jump at the edge, and their filters are
 * symmetric, so an edge looks like any other place in the signal. whole-sample, because it
 * maps even to even and odd to odd. half-sample (repeating the edge sample, x[N] = x[N-1])
 * would take the odd sample that's being corrected in the same step - not invertible
 */
export function evenSymmetric(even: Float64Array, i: number): number {
  return i < even.length ? even[i] : even[2 * even.length - 1 - i]
}

/** whole-sample symmetric extension, the odd samples' left end: x[-1] = x[1], i.e. odd[-1] = odd[0] */
export function oddSymmetric(odd: Float64Array, i: number): number {
  return i >= 0 ? odd[i] : odd[-1 - i]
}

/**
 * periodic extension - the signal repeats, so past the right end is the left end again
 *
 * for D4: periodic keeps it exactly orthonormal (energy preserved), at the price of a jump
 * where the ends meet. symmetric would be invertible too, but D4's filters aren't symmetric,
 * so it stops being orthonormal (~3% energy off on a random signal)
 */
export function periodic(samples: Float64Array, i: number): number {
  const n = samples.length
  return samples[((i % n) + n) % n]
}

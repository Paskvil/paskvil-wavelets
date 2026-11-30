// signals and checks shared by the wavelet tests - not part of the bundle

/** a reproducible "random" signal in [-128, 128) - a tiny LCG, so every run sees the same data */
export function randomSignal(length: number, seed = 1): Float64Array {
  const x = new Float64Array(length)
  let state = seed >>> 0
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    x[i] = (state / 2 ** 32) * 256 - 128
  }
  return x
}

/** `randomSignal` rounded to integers - for the integer 5/3 (`+ 0` turns -0 into 0, which `toEqual` tells apart) */
export function integerSignal(length: number, seed = 1): Float64Array {
  return randomSignal(length, seed).map((value) => Math.round(value) + 0)
}

/** samples of a polynomial c0 + c1·i + c2·i² + ... at i = 0 .. length-1 */
export function polynomialSignal(length: number, coefficients: readonly number[]): Float64Array {
  const x = new Float64Array(length)
  for (let i = 0; i < length; i++) {
    let value = 0
    for (let power = 0; power < coefficients.length; power++) {
      value += coefficients[power] * i ** power
    }
    x[i] = value
  }
  return x
}

export function maxAbsDifference(a: Float64Array, b: Float64Array): number {
  if (a.length !== b.length) {
    throw new Error(`maxAbsDifference: lengths differ, ${a.length} and ${b.length}`)
  }
  let max = 0
  for (let i = 0; i < a.length; i++) {
    max = Math.max(max, Math.abs(a[i] - b[i]))
  }
  return max
}

/** sum of squares */
export function energy(x: Float64Array): number {
  let sum = 0
  for (let i = 0; i < x.length; i++) {
    sum += x[i] * x[i]
  }
  return sum
}

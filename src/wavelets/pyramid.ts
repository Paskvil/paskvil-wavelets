// the 2D transform: the Mallat pyramid
//
// one level transforms every row, then every column, of the current square:
//
//   +-------+-------+      LL - approximation in both directions: a half-size image
//   |  LL   |  HL   |      HL - detail along the rows: vertical edges
//   +-------+-------+      LH - detail along the columns: horizontal edges
//   |  LH   |  HH   |      HH - detail in both: diagonals, texture, noise
//   +-------+-------+
//
// the next level does the same to LL only, so the squares shrink: 512, 256, 128, ...
// (separable - one 1D transform per direction, which is how JPEG 2000 does it too)
//
// images are square, size × size, row-major in one Float64Array

import type { Wavelet } from './lifting'

export function forward2d(
  image: Float64Array,
  size: number,
  wavelet: Wavelet,
  levels: number,
): Float64Array {
  checkSizes(image, size, levels)
  const out = image.slice()
  let current = size
  for (let level = 0; level < levels; level++) {
    for (let y = 0; y < current; y++) {
      setRow(out, size, y, wavelet.forward(getRow(out, size, y, current)))
    }
    for (let x = 0; x < current; x++) {
      setColumn(out, size, x, wavelet.forward(getColumn(out, size, x, current)))
    }
    current /= 2
  }
  return out
}

/** the exact inverse of `forward2d` - the levels backwards, columns before rows */
export function inverse2d(
  coefficients: Float64Array,
  size: number,
  wavelet: Wavelet,
  levels: number,
): Float64Array {
  checkSizes(coefficients, size, levels)
  const out = coefficients.slice()
  let current = size / 2 ** (levels - 1)
  for (let level = 0; level < levels; level++) {
    for (let x = 0; x < current; x++) {
      setColumn(out, size, x, wavelet.inverse(getColumn(out, size, x, current)))
    }
    for (let y = 0; y < current; y++) {
      setRow(out, size, y, wavelet.inverse(getRow(out, size, y, current)))
    }
    current *= 2
  }
  return out
}

function checkSizes(image: Float64Array, size: number, levels: number): void {
  if (image.length !== size * size) {
    throw new Error(`expected a ${size}×${size} image, got ${image.length} values`)
  }
  if (!Number.isInteger(levels) || levels < 1 || size % 2 ** levels !== 0) {
    throw new Error(`${levels} levels need a size divisible by ${2 ** levels}, got ${size}`)
  }
}

/** the first `length` values of row y */
function getRow(image: Float64Array, size: number, y: number, length: number): Float64Array {
  const row = new Float64Array(length)
  for (let x = 0; x < length; x++) {
    row[x] = image[y * size + x]
  }
  return row
}

function setRow(image: Float64Array, size: number, y: number, row: Float64Array): void {
  for (let x = 0; x < row.length; x++) {
    image[y * size + x] = row[x]
  }
}

/** the first `length` values of column x */
function getColumn(image: Float64Array, size: number, x: number, length: number): Float64Array {
  const column = new Float64Array(length)
  for (let y = 0; y < length; y++) {
    column[y] = image[y * size + x]
  }
  return column
}

function setColumn(image: Float64Array, size: number, x: number, column: Float64Array): void {
  for (let y = 0; y < column.length; y++) {
    image[y * size + x] = column[y]
  }
}

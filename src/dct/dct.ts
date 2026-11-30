// the 8×8 DCT of JPEG - the comparison the wavelets are up against
//
// JPEG cuts the image into 8×8 blocks and transforms each on its own with the discrete
// cosine transform (DCT-II): a block becomes 64 weights of 64 fixed cosine patterns, from flat
// (the DC term, top left) to the finest checkerboard (bottom right). like the wavelets, smooth
// blocks end up with a few big coefficients and many near-zero ones
//
// the difference: the blocks know nothing of each other. drop coefficients and each block
// goes wrong in its own way - the seams show up as a grid ("blocking"). the wavelets' basis
// functions overlap and come in all sizes, so they blur and ring instead
//
// orthonormal scaling: dropping a coefficient costs exactly its square, so the weights are 1
// and the same top-N rule as for the wavelets is fair

export const BLOCK = 8

/**
 * the DCT-II basis as a matrix: row u is the cosine pattern of frequency u, sampled at the 8
 * positions - scaled so the rows are orthonormal (the matrix's inverse is its transpose)
 */
export const DCT_MATRIX: readonly Float64Array[] = Array.from({ length: BLOCK }, (_, u) => {
  const row = new Float64Array(BLOCK)
  const scale = u === 0 ? Math.sqrt(1 / BLOCK) : Math.sqrt(2 / BLOCK)
  for (let x = 0; x < BLOCK; x++) {
    row[x] = scale * Math.cos(((2 * x + 1) * u * Math.PI) / (2 * BLOCK))
  }
  return row
})

/** 1D DCT of 8 values: how much of each cosine pattern is in them */
export function dct1d(values: Float64Array): Float64Array {
  const out = new Float64Array(BLOCK)
  for (let u = 0; u < BLOCK; u++) {
    let sum = 0
    for (let x = 0; x < BLOCK; x++) {
      sum += DCT_MATRIX[u][x] * values[x]
    }
    out[u] = sum
  }
  return out
}

/** the inverse: add up the cosine patterns, each times its coefficient */
export function idct1d(coefficients: Float64Array): Float64Array {
  const out = new Float64Array(BLOCK)
  for (let x = 0; x < BLOCK; x++) {
    let sum = 0
    for (let u = 0; u < BLOCK; u++) {
      sum += DCT_MATRIX[u][x] * coefficients[u]
    }
    out[x] = sum
  }
  return out
}

/**
 * the whole plane, block by block: each 8×8 block is replaced by its coefficients, in place -
 * so the coefficient at (u, v) of the block at (bx, by) is at (8·bx + u, 8·by + v)
 */
export function forwardDct(plane: Float64Array, size: number): Float64Array {
  return eachBlock(plane, size, dct1d)
}

export function inverseDct(coefficients: Float64Array, size: number): Float64Array {
  return eachBlock(coefficients, size, idct1d)
}

/** applies a 1D transform to every row, then every column, of every 8×8 block */
function eachBlock(
  plane: Float64Array,
  size: number,
  transform: (values: Float64Array) => Float64Array,
): Float64Array {
  if (plane.length !== size * size || size % BLOCK !== 0) {
    throw new Error(`expected a ${size}×${size} plane, size divisible by ${BLOCK}`)
  }
  const out = plane.slice()
  const line = new Float64Array(BLOCK)
  for (let by = 0; by < size; by += BLOCK) {
    for (let bx = 0; bx < size; bx += BLOCK) {
      for (let y = by; y < by + BLOCK; y++) {
        for (let x = 0; x < BLOCK; x++) line[x] = out[y * size + bx + x]
        const transformed = transform(line)
        for (let x = 0; x < BLOCK; x++) out[y * size + bx + x] = transformed[x]
      }
      for (let x = bx; x < bx + BLOCK; x++) {
        for (let y = 0; y < BLOCK; y++) line[y] = out[(by + y) * size + x]
        const transformed = transform(line)
        for (let y = 0; y < BLOCK; y++) out[(by + y) * size + x] = transformed[y]
      }
    }
  }
  return out
}

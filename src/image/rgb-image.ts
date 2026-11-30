/** a square 8-bit RGB image, row-major, 3 bytes per pixel */
export interface RgbImage {
  readonly size: number
  readonly rgb: Uint8Array
}

export function rgbImage(size: number, rgb: Uint8Array): RgbImage {
  if (rgb.length !== size * size * 3) {
    throw new Error(`expected ${size}×${size}×3 bytes, got ${rgb.length}`)
  }
  return { size, rgb }
}

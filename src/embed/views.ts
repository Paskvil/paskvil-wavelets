// what the canvas shows - each view as RGBA pixels, ready for `putImageData`. no DOM here, so
// it's testable in Node

import { bandOf } from '../compress/weights'
import { BLOCK } from '../dct/dct'
import type { RgbImage } from '../image/rgb-image'

/** colours of the coefficient view, as [r, g, b] - set from the theme by the element */
export interface CoefficientPalette {
  /** zero, and the background */
  readonly background: readonly number[]
  /** the largest kept coefficient */
  readonly kept: readonly number[]
  /** the largest dropped coefficient */
  readonly dropped: readonly number[]
  /** the lines between subbands */
  readonly rule: readonly number[]
}

/** an RGB image as RGBA, fully opaque */
export function rgbToRgba(image: RgbImage): Uint8ClampedArray {
  const pixels = image.size * image.size
  const rgba = new Uint8ClampedArray(pixels * 4)
  for (let i = 0; i < pixels; i++) {
    rgba[4 * i] = image.rgb[3 * i]
    rgba[4 * i + 1] = image.rgb[3 * i + 1]
    rgba[4 * i + 2] = image.rgb[3 * i + 2]
    rgba[4 * i + 3] = 255
  }
  return rgba
}

/**
 * the signed error, per channel: mid-grey where the two agree, lighter where the compressed
 * image is brighter, darker where it's darker - amplified by `gain`, small errors would be
 * invisible otherwise
 */
export function errorToRgba(
  original: RgbImage,
  compressed: RgbImage,
  gain: number,
): Uint8ClampedArray {
  const pixels = original.size * original.size
  const rgba = new Uint8ClampedArray(pixels * 4)
  for (let i = 0; i < pixels; i++) {
    for (let c = 0; c < 3; c++) {
      const difference = compressed.rgb[3 * i + c] - original.rgb[3 * i + c]
      rgba[4 * i + c] = 128 + gain * difference // Uint8ClampedArray clamps and rounds
    }
    rgba[4 * i + 3] = 255
  }
  return rgba
}

/** kept coefficients start at this brightness, so even the smallest survivor stands out */
const KEPT_FLOOR = 0.4

/**
 * one channel's coefficients as a picture of the pyramid: brightness = importance
 * (|c| · weight), log-scaled - the values span many orders of magnitude, and linear would show
 * the LL corner and nothing else. kept coefficients in `kept` (never darker than KEPT_FLOOR),
 * dropped ones in `dropped`, thin lines between the subbands
 */
export function coefficientsToRgba(
  coefficients: Float64Array,
  weights: Float64Array,
  kept: Float64Array,
  size: number,
  isEdge: (x: number, y: number) => boolean,
  palette: CoefficientPalette,
): Uint8ClampedArray {
  const importance = new Float64Array(coefficients.length)
  let largest = 0
  for (let i = 0; i < coefficients.length; i++) {
    importance[i] = Math.abs(coefficients[i]) * weights[i]
    largest = Math.max(largest, importance[i])
  }
  const scale = Math.log1p(largest)

  const rgba = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const brightness = scale > 0 ? Math.log1p(importance[i]) / scale : 0
      const colour = isEdge(x, y)
        ? palette.rule
        : kept[i] !== 0
          ? mix(palette.background, palette.kept, KEPT_FLOOR + (1 - KEPT_FLOOR) * brightness)
          : mix(palette.background, palette.dropped, brightness)
      rgba[4 * i] = colour[0]
      rgba[4 * i + 1] = colour[1]
      rgba[4 * i + 2] = colour[2]
      rgba[4 * i + 3] = 255
    }
  }
  return rgba
}

/** the subband edges of a wavelet pyramid: the first row / column of every detail band */
export function pyramidEdges(size: number, levels: number): (x: number, y: number) => boolean {
  return (x, y) => {
    const { level, band } = bandOf(x, y, size, levels)
    if (band === 'LL') return false
    const half = size / 2 ** level
    return (x === half && y < 2 * half) || (y === half && x < 2 * half)
  }
}

/** the tile edges of regrouped DCT coefficients (see `groupByFrequency`) */
export function frequencyTileEdges(size: number): (x: number, y: number) => boolean {
  const tile = size / BLOCK
  return (x, y) => (x > 0 && x % tile === 0) || (y > 0 && y % tile === 0)
}

/**
 * DCT coefficients rearranged for viewing: stored block by block, they'd look like a grid of
 * dots. grouped by frequency instead - every block's (u, v) coefficient into tile (u, v) - the
 * DC terms form a small copy of the image (top left) and the other 63 tiles show where each
 * cosine pattern is needed: 64 "subbands", comparable to the wavelet pyramid
 */
export function groupByFrequency(coefficients: Float64Array, size: number): Float64Array {
  const tile = size / BLOCK
  const out = new Float64Array(coefficients.length)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x % BLOCK
      const v = y % BLOCK
      const blockX = Math.floor(x / BLOCK)
      const blockY = Math.floor(y / BLOCK)
      out[(v * tile + blockY) * size + u * tile + blockX] = coefficients[y * size + x]
    }
  }
  return out
}

function mix(from: readonly number[], to: readonly number[], t: number): readonly number[] {
  return [0, 1, 2].map((c) => from[c] + (to[c] - from[c]) * t)
}

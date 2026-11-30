// RGB <-> YCbCr, the colour transform of JPEG and JPEG 2000 (BT.601, full range)
//
// Y is the brightness, Cb and Cr how blue / red the colour is compared to a grey of the same
// brightness. eyes are much sharper for brightness than for colour - and natural images have
// most of their detail in Y, so Cb and Cr compress far better than R, G, B would
//
// all three come out in about 0..255 (Cb, Cr centred on 128, exactly 0.5..255.5), so their
// coefficients are comparable and one global cutoff over all channels is fair: the inverse
// matrix's columns have norms Y ≈ 1.73, Cb ≈ 1.81, Cr ≈ 1.57 - within ~15%, close enough
// without weights. no chroma subsampling (see PLAN.md)

import { rgbImage, type RgbImage } from './rgb-image'

/** the three channels as planes of size × size, values in 0..255 */
export interface YCbCrPlanes {
  readonly y: Float64Array
  readonly cb: Float64Array
  readonly cr: Float64Array
}

export function toYCbCr(image: RgbImage): YCbCrPlanes {
  const pixels = image.size * image.size
  const y = new Float64Array(pixels)
  const cb = new Float64Array(pixels)
  const cr = new Float64Array(pixels)
  for (let i = 0; i < pixels; i++) {
    const r = image.rgb[3 * i]
    const g = image.rgb[3 * i + 1]
    const b = image.rgb[3 * i + 2]
    y[i] = 0.299 * r + 0.587 * g + 0.114 * b
    cb[i] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr[i] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
  }
  return { y, cb, cr }
}

/** back to 8-bit RGB - rounded and clamped, i.e. what you'd actually see */
export function fromYCbCr(planes: YCbCrPlanes, size: number): RgbImage {
  const pixels = size * size
  const rgb = new Uint8Array(pixels * 3)
  for (let i = 0; i < pixels; i++) {
    const y = planes.y[i]
    const cb = planes.cb[i] - 128
    const cr = planes.cr[i] - 128
    rgb[3 * i] = toByte(y + 1.402 * cr)
    rgb[3 * i + 1] = toByte(y - 0.344136 * cb - 0.714136 * cr)
    rgb[3 * i + 2] = toByte(y + 1.772 * cb)
  }
  return rgbImage(size, rgb)
}

function toByte(value: number): number {
  return Math.min(255, Math.max(0, Math.round(value)))
}

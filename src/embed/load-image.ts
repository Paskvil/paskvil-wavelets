import { rgbImage, type RgbImage } from '../image/rgb-image'

/** the centred square of a width × height image - the part that's kept */
export function centreSquare(
  width: number,
  height: number,
): { x: number; y: number; side: number } {
  const side = Math.min(width, height)
  return { x: Math.floor((width - side) / 2), y: Math.floor((height - side) / 2), side }
}

/**
 * decodes an image (a URL - the inlined default is a data URL - or a file the user picked)
 * into a size × size RGB image: the centred square, scaled to size. browser only, and it
 * never leaves the page
 *
 * a big photo is halved step by step on the way down: one big jump makes the canvas skip
 * pixels (aliasing), and the false fine detail that leaves behind would be just what the
 * demo is about - coefficients that the image doesn't really have
 */
export async function loadImage(source: string | Blob, size: number): Promise<RgbImage> {
  const url = typeof source === 'string' ? source : URL.createObjectURL(source)
  const image = new Image()
  image.src = url
  try {
    await image.decode()
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(url)
  }

  const { x, y, side } = centreSquare(image.naturalWidth, image.naturalHeight)
  let current = drawSquare(image, x, y, side, side)
  while (current.width >= 2 * size) {
    current = drawSquare(current, 0, 0, current.width, Math.floor(current.width / 2))
  }
  const rgba = drawSquare(current, 0, 0, current.width, size)
    .getContext('2d')
    ?.getImageData(0, 0, size, size).data
  if (!rgba) throw new Error('<wavelet-demo>: no 2D canvas context')

  const rgb = new Uint8Array(size * size * 3)
  for (let i = 0; i < size * size; i++) {
    rgb[3 * i] = rgba[4 * i]
    rgb[3 * i + 1] = rgba[4 * i + 1]
    rgb[3 * i + 2] = rgba[4 * i + 2]
  }
  return rgbImage(size, rgb)
}

/** a side × side square of `source` at (x, y), drawn onto a new target × target canvas */
function drawSquare(
  source: CanvasImageSource,
  x: number,
  y: number,
  side: number,
  target: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = target
  canvas.height = target
  const context = canvas.getContext('2d')
  if (!context) throw new Error('<wavelet-demo>: no 2D canvas context')
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, x, y, side, side, 0, 0, target, target)
  return canvas
}

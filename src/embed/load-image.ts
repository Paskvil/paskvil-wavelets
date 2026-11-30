import { rgbImage, type RgbImage } from '../image/rgb-image'

/**
 * decodes an image URL (the inlined default is a data URL) into a square RGB image, via a
 * canvas. browser only
 */
export async function loadImage(url: string, size: number): Promise<RgbImage> {
  const image = new Image()
  image.src = url
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('<wavelet-demo>: no 2D canvas context')
  context.drawImage(image, 0, 0, size, size)
  const rgba = context.getImageData(0, 0, size, size).data

  const rgb = new Uint8Array(size * size * 3)
  for (let i = 0; i < size * size; i++) {
    rgb[3 * i] = rgba[4 * i]
    rgb[3 * i + 1] = rgba[4 * i + 1]
    rgb[3 * i + 2] = rgba[4 * i + 2]
  }
  return rgbImage(size, rgb)
}

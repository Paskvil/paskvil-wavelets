/** colours and font for the snapshot - the element's theme */
export interface SnapshotStyle {
  background: string
  text: string
  textDim: string
  font: string
}

/** one image of the snapshot, with its lines of text for the strip under it */
export interface SnapshotPart {
  canvas: HTMLCanvasElement
  lines: string[]
}

const GAP = 8
const FONT_SIZE = 12
const LINE_HEIGHT = 18
const PADDING = 10

/**
 * the images side by side, and - when `withStrip` - a strip of text under each: a caption
 * (dimmer) and the stats (brighter). the images themselves stay untouched
 */
export function composeSnapshot(
  parts: SnapshotPart[],
  withStrip: boolean,
  style: SnapshotStyle,
): HTMLCanvasElement {
  const width = parts.reduce((sum, part) => sum + part.canvas.width, 0) + GAP * (parts.length - 1)
  const imageHeight = Math.max(...parts.map((part) => part.canvas.height))
  const lineCount = withStrip ? Math.max(...parts.map((part) => part.lines.length)) : 0
  const stripHeight = withStrip ? 2 * PADDING + lineCount * LINE_HEIGHT : 0

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = imageHeight + stripHeight
  const context = canvas.getContext('2d')
  if (!context) return parts[0].canvas

  context.fillStyle = style.background
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.font = `${FONT_SIZE}px ${style.font}`
  context.textBaseline = 'top'

  let x = 0
  for (const part of parts) {
    context.drawImage(part.canvas, x, 0)
    if (withStrip) {
      part.lines.forEach((line, index) => {
        // the first line (what's shown) dimmer, the stats brighter
        context.fillStyle = index === 0 ? style.textDim : style.text
        context.fillText(line, x + PADDING, imageHeight + PADDING + index * LINE_HEIGHT)
      })
    }
    x += part.canvas.width + GAP
  }
  return canvas
}

/** saves a canvas as a PNG through a temporary download link */
export function downloadPng(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}

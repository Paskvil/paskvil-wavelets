import {
  analyze,
  coefficientBudget,
  reconstruct,
  type Analysis,
  type Reconstruction,
} from '../compress/compression'
import type { Transform2d } from '../compress/transforms'
import { psnr } from '../image/psnr'
import type { RgbImage } from '../image/rgb-image'
import { CHANNELS, ERROR_GAIN, type Channel, type View } from './controls'
import {
  coefficientsToRgba,
  errorToRgba,
  frequencyTileEdges,
  groupByFrequency,
  pyramidEdges,
  rgbToRgba,
  type CoefficientPalette,
} from './views'

/**
 * one image of the demo - the wavelet's, or the DCT's next to it. keeps its analysis and the
 * current reconstruction, so only what changed gets recomputed
 */
export class Panel {
  readonly canvas: HTMLCanvasElement
  private readonly caption: HTMLElement
  private readonly statsList: HTMLElement
  private analysis: Analysis | null = null
  private reconstruction: Reconstruction | null = null
  private reconstructedCount = -1

  constructor(readonly root: HTMLElement) {
    this.canvas = requireElement<HTMLCanvasElement>(root, 'canvas')
    this.caption = requireElement<HTMLElement>(root, 'figcaption')
    this.statsList = requireElement<HTMLElement>(root, '.stats')
  }

  setCaption(text: string): void {
    this.caption.textContent = text
  }

  /** a new transform means a new analysis - the slow part */
  needsAnalysis(transform: Transform2d): boolean {
    return this.analysis?.transform.key !== transform.key
  }

  /** brings the analysis and reconstruction up to date - each only if it changed */
  update(original: RgbImage, transform: Transform2d, keep: number): void {
    if (this.needsAnalysis(transform)) {
      this.analysis = analyze(original, transform)
      this.reconstructedCount = -1
    }
    if (!this.analysis) return
    const count = coefficientBudget(this.analysis, keep)
    if (count !== this.reconstructedCount) {
      this.reconstruction = reconstruct(this.analysis, count)
      this.reconstructedCount = count
    }
  }

  /** after a new image - everything is stale */
  reset(): void {
    this.analysis = null
    this.reconstruction = null
    this.reconstructedCount = -1
  }

  draw(original: RgbImage, view: View, channel: Channel, palette: CoefficientPalette): void {
    const { analysis, reconstruction } = this
    if (!analysis || !reconstruction) return
    const context = this.canvas.getContext('2d')
    if (!context) return
    const size = analysis.size

    let rgba: Uint8ClampedArray
    switch (view) {
      case 'original':
        rgba = rgbToRgba(original)
        break
      case 'compressed':
        rgba = rgbToRgba(reconstruction.image)
        break
      case 'error':
        rgba = errorToRgba(original, reconstruction.image, ERROR_GAIN)
        break
      case 'coefficients':
        rgba = this.coefficientView(analysis, reconstruction, CHANNELS.indexOf(channel), palette)
        break
    }
    context.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, size), 0, 0)
    this.showStats(original)
  }

  private coefficientView(
    analysis: Analysis,
    reconstruction: Reconstruction,
    channel: number,
    palette: CoefficientPalette,
  ): Uint8ClampedArray {
    const { size, transform, coefficients } = analysis
    const all = coefficients.channels[channel]
    const kept = reconstruction.keptCoefficients[channel]
    if (transform.kind === 'wavelet') {
      const edges = pyramidEdges(size, transform.levels)
      return coefficientsToRgba(all, coefficients.weights, kept, size, edges, palette)
    }
    // the DCT's weights are all 1, so they need no regrouping
    return coefficientsToRgba(
      groupByFrequency(all, size),
      coefficients.weights,
      groupByFrequency(kept, size),
      size,
      frequencyTileEdges(size),
      palette,
    )
  }

  /** label, value and hover text of each stat */
  stats(original: RgbImage): [label: string, value: string, title: string][] {
    const { analysis, reconstruction } = this
    if (!analysis || !reconstruction) return []
    const quality = psnr(original, reconstruction.image)
    const { total, y, cb, cr } = reconstruction.kept
    const share = (n: number) => (total > 0 ? Math.round((100 * n) / total) : 0)
    return [
      [
        'psnr',
        Number.isFinite(quality) ? `${quality.toFixed(2)} dB` : '∞ (exact)',
        'peak signal-to-noise ratio, on 8-bit RGB - higher is better',
      ],
      [
        'kept',
        `${total.toLocaleString('en')} of ${analysis.order.length.toLocaleString('en')}`,
        'coefficients kept, over all three channels',
      ],
      [
        'y/cb/cr',
        `${share(y)}/${share(cb)}/${share(cr)}%`,
        'how the kept coefficients split between brightness and the two colour channels',
      ],
    ]
  }

  private showStats(original: RgbImage): void {
    this.statsList.replaceChildren(
      ...this.stats(original).map(([label, value, title]) => {
        const row = document.createElement('div')
        row.title = title
        const term = document.createElement('dt')
        term.textContent = label
        const definition = document.createElement('dd')
        definition.textContent = value
        row.append(term, definition)
        return row
      }),
    )
  }
}

export function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error(`<wavelet-demo>: missing ${selector} in template`)
  return element
}

import tokens from 'paskvil-design/tokens.css?inline'
import defaultImageUrl from '../../assets/kodim23-512.png?inline'
import {
  analyze,
  coefficientBudget,
  reconstruct,
  type Reconstruction,
  type WaveletAnalysis,
} from '../compress/wavelet-compression'
import { psnr } from '../image/psnr'
import type { RgbImage } from '../image/rgb-image'
import { WAVELETS } from '../wavelets/families'
import { CHANNELS, ERROR_GAIN, formatPercent, readControls, type DemoControls } from './controls'
import { loadImage } from './load-image'
import { IMAGE_SIZE, TEMPLATE } from './template'
import { coefficientsToRgba, errorToRgba, rgbToRgba, type CoefficientPalette } from './views'
import styles from './wavelet-demo.css?inline'

/**
 * `<wavelet-demo>` - the embeddable demo: the image on the left, controls on the right
 *
 * two speeds: a new wavelet or level count re-runs the analysis (transform + ranking, a few
 * hundred ms), a new budget or view only reconstructs / redraws (tens of ms) - so the keep
 * slider updates live while dragging
 */
export class WaveletDemoElement extends HTMLElement {
  readonly canvas: HTMLCanvasElement
  readonly form: HTMLFormElement
  private readonly statsList: HTMLElement
  private controls: DemoControls
  private original: RgbImage | null = null
  private analysis: WaveletAnalysis | null = null
  private reconstruction: Reconstruction | null = null
  private reconstructedCount = -1
  private updatePending = false

  constructor() {
    super()
    const shadow = this.attachShadow({ mode: 'open' })
    shadow.adoptedStyleSheets = [sheet(tokens.replace(':root', ':host')), sheet(styles)]
    shadow.innerHTML = TEMPLATE

    this.canvas = requireElement<HTMLCanvasElement>(shadow, 'canvas')
    this.form = requireElement<HTMLFormElement>(shadow, 'form')
    this.statsList = requireElement<HTMLElement>(shadow, '.stats')
    this.controls = readControls(this.form)
    this.form.addEventListener('input', this.onInput)
  }

  connectedCallback(): void {
    if (this.original) return
    loadImage(defaultImageUrl, IMAGE_SIZE)
      .then((image) => {
        this.original = image
        this.scheduleUpdate()
      })
      .catch((error: unknown) => {
        console.error('<wavelet-demo>: loading the image failed', error)
      })
  }

  private readonly onInput = (): void => {
    this.controls = readControls(this.form)
    setOutput(this.form, 'levels-value', String(this.controls.levels))
    setOutput(this.form, 'keep-value', formatPercent(this.controls.keep))
    this.scheduleUpdate()
  }

  /** at most one update per frame - slider input comes faster than that */
  private scheduleUpdate(): void {
    if (this.updatePending) return
    this.updatePending = true
    if (this.needsAnalysis()) {
      // a slow step ahead: dim the image first, and let that paint before blocking
      this.toggleAttribute('busy', true)
      requestAnimationFrame(() => setTimeout(this.update, 0))
    } else {
      requestAnimationFrame(this.update)
    }
  }

  private needsAnalysis(): boolean {
    const { family, levels } = this.controls
    return this.analysis?.wavelet !== WAVELETS[family] || this.analysis.levels !== levels
  }

  private readonly update = (): void => {
    this.updatePending = false
    if (!this.original) return
    const { family, levels, keep } = this.controls

    if (this.needsAnalysis()) {
      this.analysis = analyze(this.original, WAVELETS[family], levels)
      this.reconstructedCount = -1
      this.toggleAttribute('busy', false)
    }
    const analysis = this.analysis
    if (!analysis) return

    const count = coefficientBudget(analysis, keep)
    if (count !== this.reconstructedCount) {
      this.reconstruction = reconstruct(analysis, count)
      this.reconstructedCount = count
    }
    this.draw()
  }

  private draw(): void {
    const { original, analysis, reconstruction } = this
    if (!original || !analysis || !reconstruction) return
    const context = this.canvas.getContext('2d')
    if (!context) return

    let rgba: Uint8ClampedArray
    switch (this.controls.view) {
      case 'original':
        rgba = rgbToRgba(original)
        break
      case 'compressed':
        rgba = rgbToRgba(reconstruction.image)
        break
      case 'error':
        rgba = errorToRgba(original, reconstruction.image, ERROR_GAIN)
        break
      case 'coefficients': {
        const channel = CHANNELS.indexOf(this.controls.channel)
        rgba = coefficientsToRgba(
          analysis.coefficients.channels[channel],
          analysis.coefficients.weights,
          reconstruction.keptCoefficients[channel],
          IMAGE_SIZE,
          analysis.levels,
          this.palette(),
        )
        break
      }
    }
    context.putImageData(new ImageData(rgba as Uint8ClampedArray<ArrayBuffer>, IMAGE_SIZE), 0, 0)
    this.showStats(psnr(original, reconstruction.image), reconstruction, analysis)
  }

  private showStats(quality: number, reconstruction: Reconstruction, analysis: WaveletAnalysis) {
    const { total, y, cb, cr } = reconstruction.kept
    const share = (n: number) => (total > 0 ? Math.round((100 * n) / total) : 0)
    const stats: [label: string, value: string, title: string][] = [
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
    this.statsList.replaceChildren(
      ...stats.map(([label, value, title]) => {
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

  /** the coefficient view's colours, from the theme tokens */
  private palette(): CoefficientPalette {
    const style = getComputedStyle(this)
    const token = (name: string, fallback: number[]) =>
      parseHex(style.getPropertyValue(`--${name}`).trim()) ?? fallback
    return {
      background: token('prussian-deep', [0, 10, 18]),
      kept: token('text-strong', [224, 231, 245]),
      dropped: token('rule', [22, 50, 74]),
      rule: token('text-dim', [102, 128, 191]),
    }
  }
}

function sheet(css: string): CSSStyleSheet {
  const result = new CSSStyleSheet()
  result.replaceSync(css)
  return result
}

function setOutput(form: HTMLFormElement, name: string, text: string): void {
  const output = form.querySelector(`output[name="${name}"]`)
  if (output) output.textContent = text
}

/** "#rrggbb" or "#rgb" -> [r, g, b], anything else -> null */
export function parseHex(colour: string): number[] | null {
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(colour)
  if (short) return short.slice(1).map((digit) => parseInt(digit + digit, 16))
  const long = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(colour)
  if (long) return long.slice(1).map((pair) => parseInt(pair, 16))
  return null
}

function requireElement<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector)
  if (!element) throw new Error(`<wavelet-demo>: missing ${selector} in template`)
  return element
}

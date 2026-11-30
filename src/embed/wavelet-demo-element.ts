import tokens from 'paskvil-design/tokens.css?inline'
import defaultImageUrl from '../../assets/kodim23-512.png?inline'
import { dctTransform, waveletTransform, type Transform2d } from '../compress/transforms'
import type { RgbImage } from '../image/rgb-image'
import { WAVELETS } from '../wavelets/families'
import {
  DCT_CAPTION,
  describeWavelet,
  formatPercent,
  readControls,
  snapshotFilename,
  type DemoControls,
} from './controls'
import { composeSnapshot, downloadPng, type SnapshotStyle } from './download'
import { loadImage } from './load-image'
import { Panel, requireElement } from './panel'
import { IMAGE_SIZE, TEMPLATE } from './template'
import type { CoefficientPalette } from './views'
import styles from './wavelet-demo.css?inline'

/**
 * `<wavelet-demo>` - the embeddable demo: the wavelet's image, optionally JPEG's 8×8 DCT next
 * to it, and the controls
 *
 * two speeds: a new wavelet or level count re-runs the analysis (transform + ranking, a few
 * hundred ms), a new budget or view only reconstructs / redraws (tens of ms) - so the keep
 * slider updates live while dragging
 */
export class WaveletDemoElement extends HTMLElement {
  readonly form: HTMLFormElement
  readonly wavelet: Panel
  readonly dct: Panel
  private controls: DemoControls
  private original: RgbImage | null = null
  private updatePending = false

  constructor() {
    super()
    const shadow = this.attachShadow({ mode: 'open' })
    shadow.adoptedStyleSheets = [sheet(tokens.replace(':root', ':host')), sheet(styles)]
    shadow.innerHTML = TEMPLATE

    this.form = requireElement<HTMLFormElement>(shadow, 'form')
    this.wavelet = new Panel(requireElement(shadow, '[data-panel="wavelet"]'))
    this.dct = new Panel(requireElement(shadow, '[data-panel="dct"]'))
    this.controls = readControls(this.form)
    this.wavelet.setCaption(describeWavelet(this.controls))
    this.form.addEventListener('input', this.onInput)
    requireElement(shadow, 'button[name="download"]').addEventListener('click', this.onDownload)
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
    this.wavelet.setCaption(describeWavelet(this.controls))
    this.scheduleUpdate()
  }

  /** the panels on screen, each with its transform - the DCT only when comparing */
  private activePanels(): [Panel, Transform2d][] {
    const { family, levels, compare } = this.controls
    const panels: [Panel, Transform2d][] = [
      [this.wavelet, waveletTransform(WAVELETS[family], levels)],
    ]
    if (compare) panels.push([this.dct, dctTransform])
    return panels
  }

  /** at most one update per frame - slider input comes faster than that */
  private scheduleUpdate(): void {
    if (this.updatePending) return
    this.updatePending = true
    const slow = this.activePanels().some(([panel, transform]) => panel.needsAnalysis(transform))
    if (slow) {
      // a slow step ahead: dim the images first, and let that paint before blocking
      this.toggleAttribute('busy', true)
      requestAnimationFrame(() => setTimeout(this.update, 0))
    } else {
      requestAnimationFrame(this.update)
    }
  }

  private readonly update = (): void => {
    this.updatePending = false
    const original = this.original
    if (!original) return
    const { keep, view, channel } = this.controls
    const palette = this.palette()
    for (const [panel, transform] of this.activePanels()) {
      panel.update(original, transform, keep)
      panel.draw(original, view, channel, palette)
    }
    this.toggleAttribute('busy', false)
  }

  private readonly onDownload = (): void => {
    const original = this.original
    if (!original) return
    const settings = `keep ${formatPercent(this.controls.keep)} · ${this.controls.view}`
    const parts = this.activePanels().map(([panel, transform]) => {
      const caption = transform.kind === 'wavelet' ? describeWavelet(this.controls) : DCT_CAPTION
      const stats = panel
        .stats(original)
        .map(([label, value]) => `${label} ${value}`)
        .join(' · ')
      return { canvas: panel.canvas, lines: [`${caption} · ${settings}`, stats] }
    })
    const snapshot = composeSnapshot(parts, this.controls.pngWithStats, this.snapshotStyle())
    downloadPng(snapshot, snapshotFilename(this.controls))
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

  private snapshotStyle(): SnapshotStyle {
    const style = getComputedStyle(this)
    const token = (name: string) => style.getPropertyValue(`--${name}`).trim()
    return {
      background: token('prussian-deep'),
      text: token('text-strong'),
      textDim: token('text-dim'),
      font: token('mono'),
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

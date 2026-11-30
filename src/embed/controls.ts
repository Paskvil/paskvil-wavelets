// the control panel's state - read from the form in one go (`readControls`), like the bdpt demo

/** the families in the UI, in chip order - the integer 5/3 is deliberately not one (PLAN.md) */
export const FAMILY_NAMES = {
  haar: { short: 'haar', full: 'Haar - the simplest wavelet, blocky when compressed' },
  cdf53: { short: '5/3', full: 'CDF 5/3 (LeGall) - lossless JPEG 2000' },
  cdf97: { short: '9/7', full: 'CDF 9/7 - lossy JPEG 2000' },
  d4: { short: 'd4', full: 'Daubechies D4 - orthogonal, lopsided basis functions' },
} as const

export type Family = keyof typeof FAMILY_NAMES

export const VIEWS = ['original', 'compressed', 'error', 'coefficients'] as const
export type View = (typeof VIEWS)[number]

export const CHANNELS = ['y', 'cb', 'cr'] as const
export type Channel = (typeof CHANNELS)[number]

export const LEVELS = { min: 1, max: 6, initial: 5 }

/** how much the error view amplifies the difference - small errors are invisible otherwise */
export const ERROR_GAIN = 4

/**
 * the keep slider is logarithmic: the interesting range is 0.5-10%, and each step should feel
 * like the same change. position 0..KEEP_STEPS maps to 0.1%..100%, so 100 steps per decade
 */
export const KEEP_STEPS = 300
const KEEP_MIN = 0.001

export function keepFraction(position: number): number {
  return KEEP_MIN * 10 ** ((3 * position) / KEEP_STEPS)
}

export function keepPosition(fraction: number): number {
  return Math.round((KEEP_STEPS * Math.log10(fraction / KEEP_MIN)) / 3)
}

/** what's shown, in words - the caption of the wavelet image and the downloaded PNG's strip */
export function describeWavelet(controls: DemoControls): string {
  return `${FAMILY_NAMES[controls.family].short} wavelet, ${controls.levels} levels`
}

export const DCT_CAPTION = '8×8 dct (jpeg)'

/** e.g. `wavelets-cdf97-5levels-1.0pct-compressed-vs-dct.png` */
export function snapshotFilename(controls: DemoControls): string {
  const keep = formatPercent(controls.keep).replace('%', 'pct')
  const view = controls.view === 'coefficients' ? `coefficients-${controls.channel}` : controls.view
  const compare = controls.compare ? '-vs-dct' : ''
  return `wavelets-${controls.family}-${controls.levels}levels-${keep}-${view}${compare}.png`
}

/** 0.001 -> "0.10%", 0.0234 -> "2.3%", 0.5 -> "50%" */
export function formatPercent(fraction: number): string {
  const percent = 100 * fraction
  if (percent >= 10) return `${Math.round(percent)}%`
  if (percent >= 1) return `${percent.toFixed(1)}%`
  return `${percent.toFixed(2)}%`
}

export interface DemoControls {
  family: Family
  levels: number
  /** the coefficient budget, 0..1 of all coefficients */
  keep: number
  view: View
  /** which channel the coefficient view shows */
  channel: Channel
  /** show the 8×8 DCT next to the wavelet, at the same budget */
  compare: boolean
  /** add a strip with the settings and stats under the downloaded PNG */
  pngWithStats: boolean
}

export const INITIAL_KEEP = 0.01

/** the form's current state - field names are the ones in template.ts */
export function readControls(form: HTMLFormElement): DemoControls {
  const data = new FormData(form)
  return {
    family: oneOf(data.get('family'), Object.keys(FAMILY_NAMES) as Family[]),
    levels: Number(data.get('levels')),
    keep: keepFraction(Number(data.get('keep'))),
    view: oneOf(data.get('view'), VIEWS),
    channel: oneOf(data.get('channel'), CHANNELS),
    compare: data.has('compare'),
    pngWithStats: data.has('png-with-stats'),
  }
}

function oneOf<T extends string>(value: FormDataEntryValue | null, allowed: readonly T[]): T {
  const match = allowed.find((option) => option === value)
  if (!match) throw new Error(`<wavelet-demo>: unexpected form value ${String(value)}`)
  return match
}

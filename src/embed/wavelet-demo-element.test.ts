// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { INITIAL_KEEP, readControls, snapshotFilename } from './controls'
import { IMAGE_SIZE } from './template'
import { parseHex, type WaveletDemoElement } from './wavelet-demo-element'
import '../index'

function createElement(): WaveletDemoElement {
  return document.createElement('wavelet-demo') as WaveletDemoElement
}

function input(element: WaveletDemoElement, selector: string): HTMLInputElement {
  const found = element.form.querySelector<HTMLInputElement>(selector)
  if (!found) throw new Error(`no ${selector} in the form`)
  return found
}

describe('<wavelet-demo>', () => {
  it('renders a fixed-size canvas for the wavelet and one for the DCT', () => {
    const { wavelet, dct } = createElement()
    for (const { canvas } of [wavelet, dct]) {
      expect(canvas.width).toBe(IMAGE_SIZE)
      expect(canvas.height).toBe(IMAGE_SIZE)
    }
  })

  it('starts with 9/7, 5 levels, 1% kept, the compressed view, no DCT', () => {
    const controls = readControls(createElement().form)
    expect(controls).toEqual({
      family: 'cdf97',
      levels: 5,
      keep: controls.keep,
      view: 'compressed',
      channel: 'y',
      compare: false,
      pngWithStats: true,
    })
    expect(controls.keep).toBeCloseTo(INITIAL_KEEP, 9)
  })

  it('reads the controls as set', () => {
    const element = createElement()
    input(element, 'input[name="family"][value="haar"]').checked = true
    input(element, 'input[name="levels"]').value = '3'
    input(element, 'input[name="keep"]').value = '200'
    input(element, 'input[name="view"][value="coefficients"]').checked = true
    input(element, 'input[name="channel"][value="cr"]').checked = true
    input(element, 'input[name="compare"]').checked = true
    input(element, 'input[name="png-with-stats"]').checked = false

    const controls = readControls(element.form)
    expect(controls).toEqual({
      family: 'haar',
      levels: 3,
      keep: controls.keep,
      view: 'coefficients',
      channel: 'cr',
      compare: true,
      pngWithStats: false,
    })
    expect(controls.keep).toBeCloseTo(0.1, 9)
  })

  it('offers no integer 5/3 chip', () => {
    const families = [...createElement().form.querySelectorAll('input[name="family"]')].map(
      (chip) => (chip as HTMLInputElement).value,
    )
    expect(families).toEqual(['haar', 'cdf53', 'cdf97', 'd4'])
  })
})

describe('snapshotFilename', () => {
  const controls = {
    family: 'cdf97',
    levels: 5,
    keep: 0.01,
    view: 'compressed',
    channel: 'y',
    compare: false,
    pngWithStats: true,
  } as const

  it('names the settings', () => {
    expect(snapshotFilename(controls)).toBe('wavelets-cdf97-5levels-1.0pct-compressed.png')
  })

  it('names the channel of a coefficient view, and the comparison', () => {
    expect(
      snapshotFilename({ ...controls, view: 'coefficients', channel: 'cb', compare: true }),
    ).toBe('wavelets-cdf97-5levels-1.0pct-coefficients-cb-vs-dct.png')
  })
})

describe('parseHex', () => {
  it.each([
    ['#000a12', [0, 10, 18]],
    ['#FFF', [255, 255, 255]],
    ['rgb(1 2 3)', null],
  ])('%s -> %o', (colour, expected) => {
    expect(parseHex(colour)).toEqual(expected)
  })
})

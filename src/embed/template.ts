import {
  CHANNELS,
  ERROR_GAIN,
  FAMILY_NAMES,
  INITIAL_KEEP,
  KEEP_STEPS,
  LEVELS,
  VIEWS,
  formatPercent,
  keepPosition,
} from './controls'

export const IMAGE_SIZE = 512

const VIEW_DESCRIPTIONS: Record<(typeof VIEWS)[number], string> = {
  original: 'the image as it came in',
  compressed: 'rebuilt from the kept coefficients only',
  error: `compressed minus original, ×${ERROR_GAIN} - grey where they agree`,
  coefficients:
    'the subband pyramid - brightness = how much a coefficient matters (log scale), dim = dropped',
}

const CHANNEL_DESCRIPTIONS: Record<(typeof CHANNELS)[number], string> = {
  y: 'brightness',
  cb: 'blue difference',
  cr: 'red difference',
}

/**
 * the element's markup: the image on the left, a plain `<form>` of controls on the right
 *
 * radios are real inputs (keyboard, screen readers, `FormData`), styled as chips
 */
export const TEMPLATE = `
  <div class="layout">
    <div class="viewport">
      <canvas width="${IMAGE_SIZE}" height="${IMAGE_SIZE}"></canvas>
      <dl class="stats"></dl>
    </div>
    <form class="controls">
      ${choices(
        'wavelet',
        'family',
        Object.entries(FAMILY_NAMES).map(([value, name]) => [
          value,
          name.short,
          value === 'cdf97',
          name.full,
        ]),
      )}
      <label class="field">
        <span class="legend">levels <output name="levels-value">${LEVELS.initial}</output></span>
        <input type="range" name="levels" min="${LEVELS.min}" max="${LEVELS.max}" value="${LEVELS.initial}" />
      </label>
      <label class="field">
        <span class="legend">keep <output name="keep-value">${formatPercent(INITIAL_KEEP)}</output> of the coefficients</span>
        <input type="range" name="keep" min="0" max="${KEEP_STEPS}" value="${keepPosition(INITIAL_KEEP)}" />
      </label>
      ${choices(
        'show',
        'view',
        VIEWS.map((view) => [view, view, view === 'compressed', VIEW_DESCRIPTIONS[view]]),
      )}
      <div class="channel">
        ${choices(
          'channel',
          'channel',
          CHANNELS.map((channel) => [
            channel,
            channel,
            channel === 'y',
            CHANNEL_DESCRIPTIONS[channel],
          ]),
        )}
      </div>
    </form>
  </div>
`

/** a group of radio chips - `[value, label, checked, hover description?]` per option */
function choices(
  legend: string,
  name: string,
  options: [value: string, label: string, checked: boolean, title?: string][],
): string {
  const chips = options.map(
    ([value, label, checked, title]) => `
      <label class="chip"${title ? ` title="${title}"` : ''}>
        <input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''} />
        <span>${label}</span>
      </label>`,
  )
  return `
    <fieldset>
      <legend class="legend">${legend}</legend>
      <div class="chips">${chips.join('')}</div>
    </fieldset>`
}

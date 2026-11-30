import {
  CHANNELS,
  DCT_CAPTION,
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
    'brightness = how much a coefficient matters (log scale), dim = dropped. the dct coefficients are grouped by frequency: all blocks’ DC terms top left',
}

const CHANNEL_DESCRIPTIONS: Record<(typeof CHANNELS)[number], string> = {
  y: 'brightness',
  cb: 'blue difference',
  cr: 'red difference',
}

const UPLOAD_DESCRIPTION =
  'any photo - its centred square is scaled to 512×512. it stays in your browser, nothing is uploaded anywhere'

const COMPARE_DESCRIPTION =
  'JPEG’s 8×8 discrete cosine transform next to the wavelet - same coefficient budget, same rule'

/**
 * the element's markup: the image(s) on the left, a plain `<form>` of controls on the right -
 * or under the images, when the DCT is shown next to the wavelet
 *
 * radios and checkboxes are real inputs (keyboard, screen readers, `FormData`), styled as chips
 */
export const TEMPLATE = `
  <div class="layout">
    <div class="views">
      ${panel('wavelet')}
      ${panel('dct', DCT_CAPTION)}
    </div>
    <form class="controls">
      ${choices(
        'wavelet',
        'radio',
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
      ${choices('compare with', 'checkbox', 'compare', [['on', DCT_CAPTION, false, COMPARE_DESCRIPTION]])}
      ${choices(
        'show',
        'radio',
        'view',
        VIEWS.map((view) => [view, view, view === 'compressed', VIEW_DESCRIPTIONS[view]]),
      )}
      <div class="channel">
        ${choices(
          'channel',
          'radio',
          'channel',
          CHANNELS.map((channel) => [
            channel,
            channel,
            channel === 'y',
            CHANNEL_DESCRIPTIONS[channel],
          ]),
        )}
      </div>
      <div class="actions">
        <label class="button" title="${UPLOAD_DESCRIPTION}">
          your own image
          <input type="file" name="image" accept="image/*" />
        </label>
        <button type="button" name="default-image">back to the parrots</button>
        <button type="button" name="download">download png</button>
        <label class="chip">
          <input type="checkbox" name="png-with-stats" checked />
          <span>with stats</span>
        </label>
        <p class="message" role="status"></p>
      </div>
    </form>
  </div>
`

/** one image: a caption (shown when comparing), the canvas, the stats over its corner */
function panel(name: string, caption = ''): string {
  return `
    <figure class="panel" data-panel="${name}">
      <figcaption>${caption}</figcaption>
      <div class="viewport">
        <canvas width="${IMAGE_SIZE}" height="${IMAGE_SIZE}"></canvas>
        <dl class="stats"></dl>
      </div>
    </figure>`
}

/** a group of chips of one field - `[value, label, checked, hover description?]` per option */
function choices(
  legend: string,
  type: 'radio' | 'checkbox',
  name: string,
  options: [value: string, label: string, checked: boolean, title?: string][],
): string {
  const chips = options.map(
    ([value, label, checked, title]) => `
      <label class="chip"${title ? ` title="${title}"` : ''}>
        <input type="${type}" name="${name}" value="${value}"${checked ? ' checked' : ''} />
        <span>${label}</span>
      </label>`,
  )
  return `
    <fieldset>
      <legend class="legend">${legend}</legend>
      <div class="chips">${chips.join('')}</div>
    </fieldset>`
}

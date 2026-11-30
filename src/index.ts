import { WaveletDemoElement } from './embed/wavelet-demo-element'

export { WaveletDemoElement }

export const TAG_NAME = 'wavelet-demo'

// guard - the bundle may end up included twice on a page
if (!customElements.get(TAG_NAME)) {
  customElements.define(TAG_NAME, WaveletDemoElement)
}

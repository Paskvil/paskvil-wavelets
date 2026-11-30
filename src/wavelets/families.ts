import { cdf53, cdf53Integer } from './cdf53'
import { cdf97 } from './cdf97'
import { d4 } from './d4'
import { haar } from './haar'
import type { Wavelet } from './lifting'

/** every wavelet, by name - cdf53-integer is in code and tests only, not in the UI (see PLAN.md) */
export const WAVELETS: Readonly<Record<string, Wavelet>> = {
  haar,
  cdf53,
  'cdf53-integer': cdf53Integer,
  cdf97,
  d4,
}

/** how many vanishing moments: polynomials below this degree leave no detail */
export const VANISHING_MOMENTS: Readonly<Record<string, number>> = {
  haar: 1,
  cdf53: 2,
  'cdf53-integer': 2,
  cdf97: 4,
  d4: 2,
}

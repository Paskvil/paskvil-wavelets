# paskvil-wavelets

wavelet image compression in plain TypeScript, as an embeddable `<wavelet-demo>` element - pick a wavelet and how many coefficients to keep, and see the image, the error and the coefficients change as you drag the slider. JPEG's 8×8 DCT can sit next to it, at the same budget

written to be read - readability over speed, no GPU, no frameworks. every lifting step is a short loop that maps line by line onto its formula. the long version, with the demo running live: [paskvil.com/projects/wavelets](https://www.paskvil.com/projects/wavelets/) - and a walk through the code, step by step: [wiki.paskvil.com/wavelets](https://wiki.paskvil.com/wavelets/)

## embedding

```html
<script src="wavelets.iife.js"></script>
<wavelet-demo></wavelet-demo>
```

or, as an ES module: `<script type="module" src="wavelets.js"></script>`

one file, ~510 kB - almost all of it the default image (inlined, so there are no asset paths to get right). "your own image" decodes a photo in the browser; it never leaves the page

### theming

the look comes from [paskvil-design](https://github.com/Paskvil/paskvil-design): its tokens are the element's defaults. override any of them on the element:

```css
wavelet-demo {
  --prussian-deep: #000a12; /* background */
  --rule: #16324a; /* borders, dropped coefficients */
  --text: #88aaff;
  --text-dim: #6680bf; /* labels, subband lines */
  --text-strong: #e0e7f5; /* values, kept coefficients */
  --gold: #d6a84a; /* selected controls, focus */
  --mono: 'Martian Mono', ui-monospace, monospace;
}
```

fonts aren't bundled - load them on the page (as `@font-face`), or the fallbacks are used

## how it works, in short

- **the lifting scheme**: split a signal into even and odd samples, _predict_ each odd sample from its even neighbours and keep only the miss (the detail), then _update_ the even samples so they become a smooth half-size version (the approximation). every step is undone by running it backwards with the sign flipped - so the transform is invertible whatever the predict and update are
- **four wavelets**, all as lifting steps
  - **Haar** - predict "same as the neighbour". blocky when compressed
  - **CDF 5/3** - predict the line through both neighbours. lossless JPEG 2000 (there's an integer-to-integer version in the code too, with an exact round trip)
  - **CDF 9/7** - two rounds of predict + update, cubics come out exact. lossy JPEG 2000, and the default
  - **Daubechies D4** - orthogonal, but lopsided basis functions - smears when compressed
- **2D**: every row, then every column, then the same again on the top-left quarter (the Mallat pyramid). 1-6 levels
- **colour**: RGB -> YCbCr (the JPEG transform), each channel transformed on its own, no chroma subsampling
- **compression**: keep the N most important coefficients over _all_ subbands of _all_ three channels, zero the rest. "important" is `|c| · ‖synthesis function‖` - what dropping `c` would cost. for orthonormal wavelets (Haar, D4) that's plain magnitude; for 5/3 it isn't, and ranking it by magnitude loses 5-7 dB
  - one global cutoff means Cb and Cr - with little detail - go first: a bit of what chroma subsampling does, for free. the stats show the split
- **the DCT side**: 8×8 blocks, orthonormal DCT-II, the same rule and budget. below ~1.6% it falls apart - a block's DC term alone is 1/64 of the coefficients, so some blocks lose even that and go flat grey. above ~5% it's within 1-2 dB of 9/7, but blocky where 9/7 blurs
- **quality**: PSNR on the 8-bit RGB result. the budget is a coefficient count, not bits - there's no quantizer or entropy coder, so this isn't a codec

### where to look in the code

|                                                              |                                                                   |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| [`src/wavelets/lifting.ts`](src/wavelets/lifting.ts)         | split, merge - the parts every wavelet shares                     |
| [`src/wavelets/haar.ts`](src/wavelets/haar.ts)               | Haar - one predict, one update, scaling                           |
| [`src/wavelets/cdf53.ts`](src/wavelets/cdf53.ts)             | CDF 5/3, float and integer-to-integer                             |
| [`src/wavelets/cdf97.ts`](src/wavelets/cdf97.ts)             | CDF 9/7 - two rounds, nearly orthonormal scaling                  |
| [`src/wavelets/d4.ts`](src/wavelets/d4.ts)                   | Daubechies D4 - starts with an update                             |
| [`src/wavelets/boundaries.ts`](src/wavelets/boundaries.ts)   | what a step sees past the ends: symmetric (CDF) or periodic (D4)  |
| [`src/wavelets/pyramid.ts`](src/wavelets/pyramid.ts)         | the 2D Mallat pyramid                                             |
| [`src/compress/weights.ts`](src/compress/weights.ts)         | how much a coefficient matters - synthesis norms from 1D impulses |
| [`src/compress/threshold.ts`](src/compress/threshold.ts)     | the global ranking, keep the top N                                |
| [`src/compress/compression.ts`](src/compress/compression.ts) | the pipeline: YCbCr, transform, rank / keep, inverse              |
| [`src/dct/dct.ts`](src/dct/dct.ts)                           | JPEG's 8×8 DCT                                                    |
| [`src/image/color.ts`](src/image/color.ts)                   | RGB <-> YCbCr                                                     |
| [`src/embed/`](src/embed/)                                   | the `<wavelet-demo>` element, its controls and views              |

### gotchas

the things that cost time - or would have, with no tests to catch them:

- **lifting inverts anything** - so a round-trip test can't catch a wrong constant. the vanishing-moment tests can (a polynomial below the wavelet's degree must leave zero detail). checked by sabotage: nudge a 9/7 constant, the round trips still pass, the moment tests fail
- **D4's lifting factorization starts with an update**, not a predict - with the roles swapped it still inverts perfectly, only the constant-image and energy tests caught it
- **boundaries: an extended sample must come from the other half.** a lifting step corrects one half from the other only, that's what makes it invertible. whole-sample mirroring (`x[-1] = x[1]`) maps even to even and odd to odd; half-sample mirroring (`x[N] = x[N-1]`) reads the very sample being corrected and breaks the round trip
- **D4 is periodic** - symmetric extension would still invert, but D4 would stop being orthonormal (~3% energy off)
- **raw magnitude isn't importance** for a biorthogonal wavelet - weigh by the synthesis norm (see above). the 2D norm is the product of two 1D norms (separable), so 1D impulses are enough
- **no special cases for the low-low band or the DC terms**: "LL is tiny" only holds at deep levels (25% of the coefficients at 1 level), and the DCT's DC terms are always 1/64 - forcing them in would break a 0.5% budget, and favour one side
- **level shift** (−128, as JPEG) before the transform, or the low frequencies carry a huge offset that skews the ranking and the coefficient view
- **downscale a big photo step by step** - one big `drawImage` jump skips pixels, and the false fine detail it leaves is exactly what the demo measures
- **full-range YCbCr isn't 0..255**: pure blue gives Cb = 255.5

### references

- Wim Sweldens, [_The lifting scheme: a construction of second generation wavelets_](https://doi.org/10.1137/S0036141095289051), SIAM J. Math. Anal., 1998
- Ingrid Daubechies, Wim Sweldens, [_Factoring wavelet transforms into lifting steps_](https://doi.org/10.1007/BF02476026), J. Fourier Anal. Appl., 1998 - the 9/7 and D4 factorizations used here
- Stéphane Mallat, [_A theory for multiresolution signal decomposition: the wavelet representation_](https://doi.org/10.1109/34.192463), IEEE PAMI, 1989 - the pyramid
- the default image: [Kodak lossless true colour image suite](https://r0k.us/graphics/kodak/), image 23, cropped - released for unrestricted use

## development

```sh
npm install
npm run dev        # demo page at http://localhost:5181/demo/
npm test           # vitest
npm run lint       # eslint
npm run typecheck  # tsc
npm run build      # dist/wavelets.js + dist/wavelets.iife.js

npm run samples                    # sample PNGs + a PSNR table -> dist/samples/
npm run samples -- --out <dir>     # ... into <dir>
```

see [PLAN.md](PLAN.md) for the design decisions and roadmap

# PLAN

Wavelet image compression demo in plain TypeScript, shipped as an embeddable bundle (`<wavelet-demo>` custom element).

Status: **planned** - nothing built yet, milestone 1 is next.

## goals

- show *why* wavelet compression works: most coefficients are near zero, drop them and the image barely changes - until it suddenly does
- interactive: pick a wavelet family and how many coefficients to keep, see the result, the error and the coefficients live
- compare with JPEG-style 8×8 DCT at the same coefficient budget - blocking vs blur/ringing, i.e. why JPEG 2000 exists
- readable code over speed - loop-based lifting steps that map line by line onto the formulas; the code is part of the demo
- one embeddable artifact: a `<script>` + a tag, no framework

## non-goals (for now)

- a real codec: no quantization tables, no entropy coding, no file format - "kept coefficients" is the budget, PSNR the measure (an entropy *estimate* may come later, see milestone 7)
- WebGL/WebGPU - a 512×512 transform is milliseconds on the CPU
- video, 3D, wavelet packets, denoising

## image

- default: Kodak test set image 23 (the parrots), center crop 512×512 - the Kodak set is released for unrestricted use. the commonly used "Lena" image is deliberately *not* used
- "upload your own": decoded in the browser, center-cropped and downscaled to 512×512 (or the largest size divisible by `2^levels`), never leaves the page
- colour: convert to YCbCr (the JPEG/JPEG 2000 transform) and transform each channel
  - **no chroma subsampling** (decided) - it keeps the code and the principle clean; real codecs' subsampling gets a note in the write-up instead

## wavelets

all via the **lifting scheme** - split into even/odd, then alternating *predict* (odd -= f(even)) and *update* (even += g(odd)) steps, then scaling. every step is a short explicit loop over a `Float32Array`, no slicing tricks

- **Haar** - 1 predict + 1 update; the baseline, blocky at high compression
- **CDF 5/3** (LeGall) - JPEG 2000 lossless; also as the integer-to-integer version (the successor of the integer Haar on the old wiki page)
- **CDF 9/7** - JPEG 2000 lossy; 2 predict + 2 update + scaling
- **Daubechies D4** - orthogonal, for contrast with the biorthogonal CDF pair

2D: separable, rows then columns, recursive on the low-low quadrant (Mallat pyramid), levels selectable (1-6)

boundaries: symmetric extension for the CDF family (periodic causes edge artifacts that would look like compression artifacts), periodic for Haar/D4 - document the choice in the code

## compression

- keep the top N% of coefficients by magnitude, across all subbands *and all three channels* (one global threshold, decided), zero the rest
  - per-band / per-channel budgets are rate allocation - an optimization on top, like subsampling, so left out
  - side effect worth showing: Cb/Cr carry little detail, so the global cutoff drops them first - a bit of what subsampling does, for free. show how the kept coefficients split between Y, Cb and Cr
  - needs comparable scales: orthonormal wavelet scaling across levels, and YCbCr channels in the same 8-bit range (not strictly orthonormal, close enough - note it)
  - the low-low band is always kept (it's tiny, and dropping it is not what compression does)
  - with orthonormal scaling, magnitude = energy contribution, so "largest coefficients" is the right choice - the 9/7 and 5/3 scalings need a note (they're only near-orthogonal)
- metrics: PSNR (on RGB, 8-bit), the kept count / ratio; SSIM maybe later
- DCT side: 8×8 blocks, orthonormal DCT-II, same global top-N% rule over all blocks and channels - the fairest "same budget" comparison without inventing a quantizer

## UI (`<wavelet-demo>`)

- views: original / reconstructed / error (amplified, signed) / coefficients (subband pyramid, log-scaled magnitude, dropped coefficients greyed)
- controls: family chips, levels, keep-% slider (log scale - the interesting range is 0.5-10%), wavelet vs DCT side by side
- a plain `<form>` read in one go, like the bdpt demo - no framework
- look follows the paskvil design system (see the README theming section once it exists)

## architecture

```
src/
  image/       load/crop/resize, RGB <-> YCbCr, PSNR
  wavelets/    lifting steps per family, 1D transform, 2D pyramid
  dct/         8×8 DCT-II / inverse
  compress/    global top-N% thresholding, budget accounting
  embed/       custom element, controls, canvas views
demo/          dev page (Vite) - not in the bundle
```

`wavelets/`, `dct/`, `compress/` have no DOM - unit-testable in Node

## tooling

TypeScript (strict), Vite (dev + library build), Vitest, ESLint + Prettier - same setup as paskvil-bdpt. single-file bundle

## tests that matter

- perfect reconstruction: inverse(forward(x)) == x for every family, level count and odd/even sizes the UI allows (exact for integer 5/3)
- vanishing moments: Haar kills constants, 5/3 linear, 9/7 and D4 up to cubic/linear - a polynomial signal must give zero detail coefficients away from the boundaries
- orthonormal families preserve energy (Parseval)
- DCT round trip, and a constant block has one non-zero coefficient

## milestones

1. scaffold (Vite, TS, Vitest, ESLint, Prettier), the Kodak crop as an asset, 1D Haar lifting + tests
2. all four families in 1D, 2D pyramid, boundary handling, the reconstruction / moment tests
3. compression + PSNR, YCbCr pipeline, a node script that writes sample PNGs for a sanity look
4. `<wavelet-demo>` element: views, controls, live update
5. DCT comparison side by side
6. upload your own image
7. maybe: entropy estimate (bits per pixel after uniform quantization) for a fairer "compression ratio"
8. docs: README, the write-up, the code walkthrough (see below)

## docs

- the demo + long write-up go on a project page (like bdpt)
- the old wiki wavelets page becomes a **code walkthrough**: the steps (split, predict, update, 2D, threshold) as short snippets, each linking to the real code at a *tagged* commit (permalinks to `main` drift as lines move)

## gotchas (collected for the docs)

- (none yet)

# PLAN

Wavelet image compression demo in plain TypeScript, shipped as an embeddable bundle (`<wavelet-demo>` custom element).

Status: **done (v1.0.0)** - live at https://www.paskvil.com/projects/wavelets/ , code walkthrough at https://wiki.paskvil.com/wavelets/ (linked to the v1.0.0 tag). milestone 7 (entropy estimate) deferred

## goals

- show _why_ wavelet compression works: most coefficients are near zero, drop them and the image barely changes - until it suddenly does
- interactive: pick a wavelet family and how many coefficients to keep, see the result, the error and the coefficients live
- compare with JPEG-style 8×8 DCT at the same coefficient budget - blocking vs blur/ringing, i.e. why JPEG 2000 exists
- readable code over speed - loop-based lifting steps that map line by line onto the formulas; the code is part of the demo
- one embeddable artifact: a `<script>` + a tag, no framework

## non-goals (for now)

- a real codec: no quantization tables, no entropy coding, no file format - "kept coefficients" is the budget, PSNR the measure (an entropy _estimate_ may come later, see milestone 7)
- WebGL/WebGPU - a 512×512 transform is milliseconds on the CPU
- video, 3D, wavelet packets, denoising

## image

- default: Kodak test set image 23 (the parrots), a 512×512 crop picked by eye (`assets/kodim23-512.png`) - the Kodak set is released for unrestricted use. the commonly used "Lena" image is deliberately _not_ used
- **always 512×512** (decided): 512 = 2^9, so every level count (1-6) divides it and no odd-length signal ever occurs - no odd-size code paths, no odd-size tests
- "your own image": decoded in the browser, the centred square of the shorter side, scaled to 512×512, never leaves the page. a bad file shows a message and keeps the current image; "back to the parrots" returns to the default
  - no drag and drop (decided) - the button is enough
  - big photos are halved step by step on the way down - one big `drawImage` jump skips pixels (aliasing), and the false fine detail would be just what the demo measures. checked: 1px stripes come out as a flat average
- colour: convert to YCbCr (the JPEG/JPEG 2000 transform) and transform each channel
  - **no chroma subsampling** (decided) - it keeps the code and the principle clean; real codecs' subsampling gets a note in the write-up instead

## wavelets

all via the **lifting scheme** - split into even/odd, then alternating _predict_ (odd -= f(even)) and _update_ (even += g(odd)) steps, then scaling. every step is a short explicit loop over a `Float64Array`, no slicing tricks (`Float64` - same readability, and the float round trips come out at ~1e-12 instead of ~1e-5)

- **Haar** - 1 predict + 1 update; the baseline, blocky at high compression
- **CDF 5/3** (LeGall) - JPEG 2000 lossless; also as the integer-to-integer version (the successor of the integer Haar on the old wiki page) - in code + tests (bit-exact round trip) only, _not_ a UI chip (decided): after compression it looks the same as the float 5/3 (only rounding noise differs). its point is that the coefficients are integers and exactly invertible, so a lossless codec can entropy-code them as they are (their range still grows a bit - ~1 extra bit per highpass pass, JPEG 2000 adds guard bits). with no entropy coding the demo can't show that - the write-up / walkthrough explains it instead (and the milestone 7 entropy estimate could show lossless bits per pixel)
- **CDF 9/7** - JPEG 2000 lossy; 2 predict + 2 update + scaling
- **Daubechies D4** - orthogonal, for contrast with the biorthogonal CDF pair

2D: separable, rows then columns, recursive on the low-low quadrant (Mallat pyramid), levels selectable (1-6)

boundaries - document the choice in the code:

- the rule behind all of them: a lifting step corrects one half (even / odd) from the _other_ half only - that's what makes it invertible. so an extended sample must come from the other half too
- CDF 5/3, 9/7: _whole-sample_ symmetric extension (`x[-1] = x[1]`, the edge sample not repeated) - periodic causes edge artifacts that would look like compression artifacts. half-sample (`x[N] = x[N-1]`) would take the very sample being corrected in that step - not invertible as a lifting step (checked: round-trip error ~15 on 8-bit data)
- D4: periodic - keeps it exactly orthonormal. symmetric would still be invertible, but not orthonormal (~3% energy off), since D4's filters aren't symmetric
- Haar: none needed - it works on disjoint pairs

## compression

- keep the top N% of coefficients by magnitude, across all subbands _and all three channels_ (one global threshold, decided), zero the rest
  - per-band / per-channel budgets are rate allocation - an optimization on top, like subsampling, so left out
  - side effect worth showing: Cb/Cr carry little detail, so the global cutoff drops them first - a bit of what subsampling does, for free. show how the kept coefficients split between Y, Cb and Cr
  - **rank by energy contribution, not raw magnitude** (decided): `|c| · ‖synthesis basis function of c's subband‖`. for a biorthogonal transform that's exactly what dropping `c` costs in the reconstruction. the coefficients themselves are not rescaled
    - Haar and D4 (orthonormal): the weight is 1 everywhere
    - CDF 5/3 (incl. the integer version, which can't be rescaled by √2 without losing integers) and 9/7: one weight per (family, level, band), computed once by inverse-transforming a unit impulse - a nice small test too
  - YCbCr: channels in the same 8-bit range; the inverse (BT.601) matrix's column norms are Y ≈ 1.73, Cb ≈ 1.81, Cr ≈ 1.57 - within ~15%, so one cutoff across channels is fair without weights (note it in the write-up)
  - **no special cases for the low-low band or the DCT DC terms** (decided): level shift (subtract 128, as JPEG) and let the ranking decide, everything counts against the budget. "LL is tiny" only holds at deep levels - at 1 level it's 25% of the coefficients, at 3 levels 1.6%, and the 8×8 DC terms are always 1/64 ≈ 1.6%, more than a 0.5% budget
  - live update: rank (sort) the weighted magnitudes once per transform; a slider move is then an index lookup + inverse transform
    - measured (Node, 512×512, 5 levels): analyze (transform + weights + sort) ~300 ms, reconstruct ~50 ms - main thread is fine, no workers
- metrics: PSNR on RGB after rounding + clamping to 8-bit (what you actually see), the kept count / ratio; SSIM maybe later
- DCT side: 8×8 blocks, orthonormal DCT-II (weight 1), same global top-N% rule over all blocks and channels, same level shift - the fairest "same budget" comparison without inventing a quantizer

## UI (`<wavelet-demo>`)

- views: original / reconstructed / error (amplified, signed) / coefficients (subband pyramid, log-scaled magnitude, dropped coefficients greyed)
- controls: family chips, levels, keep-% slider (log scale - the interesting range is 0.5-10%), wavelet vs DCT side by side
- a plain `<form>` read in one go, like the bdpt demo - no framework
- look follows the paskvil design system (`paskvil-design`, installed pinned from GitHub): its `tokens.css` goes into the shadow root with `:root` -> `:host`, so the token values come from the package, not copied. a host page themes the element by setting the same tokens (`--gold`, `--rule`, ...) on it - page styles beat `:host` rules
- defaults: 9/7, 5 levels, 1% kept, the compressed view. the coefficient view has its own channel chips (y / cb / cr), hidden in the other views
- coefficient view: log-scaled importance (`|c| · weight`), kept coefficients never darker than 40% (so every survivor shows), dropped ones dim in the rule colour, 1px lines between subbands
- measured in Chrome: a keep-slider step ~110-150 ms (incl. the coefficient view), a family / levels change ~470 ms (the image dims meanwhile)
- "compare with 8×8 dct (jpeg)" chip, **off by default** (decided - it's an illustration, the wavelets are the main point): a second image at the same budget and view, each with a caption and its own stats. while it's on the controls move under the images (a grid), so the two stay big; stacked in narrow embeds
- the DCT coefficient view groups the coefficients by frequency (every block's (u, v) into tile (u, v)): the DC terms form a thumbnail top left, 64 tiles comparable to the wavelet pyramid
- "download png": the visible image(s) side by side, optionally ("with stats", on by default) with a strip per image - caption + settings, then the stats. filename names the settings, e.g. `wavelets-cdf97-5levels-1.0pct-compressed-vs-dct.png`
- the default image is **inlined in the bundle** (decided, Vite `?inline` data URL, ~490 kB) - so the live demo on the project page is one `<script>` + the tag, no asset paths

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

- perfect reconstruction: inverse(forward(x)) == x for every family and level count (exact for integer 5/3)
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
7. maybe, later: entropy estimate (bits per pixel after uniform quantization) for a fairer "compression ratio" - deferred (decided), not part of the first release
8. docs: README, the write-up, the code walkthrough (see below)

## docs

- the demo + long write-up go on a project page (like bdpt)
- the old wiki wavelets page becomes a **code walkthrough**: the steps (split, predict, update, 2D, threshold) as short snippets, each linking to the real code at a _tagged_ commit (permalinks to `main` drift as lines move)

## gotchas (collected for the docs)

- the low-low band is not "tiny" at shallow levels (25% at 1 level) - forcing it (or the DCT DC terms) to be kept breaks a 0.5-10% budget, and unfairly
- biorthogonal coefficients aren't comparable by raw magnitude across levels - weight by the synthesis basis norm
- boundary extension in lifting: an extended sample must come from the other half (whole-sample mirror: even from even, odd from odd) - half-sample mirroring reads the sample being updated and breaks the round trip
- the D4 lifting factorization starts with an update, not a predict - with the roles swapped the steps still invert perfectly (any lifting does), so only the constant-signal / energy tests caught it
- lifting is invertible no matter the constants - a round-trip test can't catch a wrong coefficient, the vanishing-moment tests can
- the weights matter, measured on the parrots (5 levels): 5/3 ranked by raw magnitude loses 5-7 dB at 0.5-2% kept (23.8 vs 31.0 dB at 0.5%); 9/7 changes by < 0.01 dB, Haar / D4 not at all (weight 1)
- full-range YCbCr isn't exactly 0..255: pure blue gives Cb = 255.5, pure red Cr = 255.5
- the DCT below ~1.6% kept: a block's DC term alone is 1/64 of its coefficients, so some blocks lose even that and go flat grey - and where Cb / Cr's DC goes, the colour goes wrong (20.6 dB at 0.5%, vs 31.4 for 9/7). at 1-2% Cb and Cr take ~25% each, one DC per block each. measured on the parrots (PSNR, keep 0.5 / 1 / 2 / 5 / 10%): dct 20.6 / 26.7 / 33.4 / 40.0 / 44.1 - 9/7 31.4 / 34.2 / 37.4 / 41.8 / 45.2

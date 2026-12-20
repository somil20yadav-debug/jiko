# JIKO website — next-gen (one world, one camera)

Scroll is a camera journey through one living 3D forest: name in the dark →
first breath → four ages orbit → connected desert → roots report (36s
counter) → whose voice → reflection → clearing (Try Demo) → footer.
Brief: `../NEXTGEN-BRIEF.md`. Previous site: `../website-v3-backup/`.

Run: `python3 -m http.server 8124` in this folder → http://localhost:8124/
Build TS: `npm run build` (src/ → build/ → root .js).
Single-file preview: `python3 ../scripts/build-preview.py` → `../jiko-preview.html`.
QC: `cd ../tests && node qc-nextgen.mjs` (screenshots in `screenshots/nextgen-*`),
tests: `npm test`.

Stack (all local/offline, see `vendor/VENDOR-NOTES.md`): Three.js r187 ESM +
postprocessing bloom (desktop only) + simplex-noise, GSAP 3.15.1
(ScrollTrigger/SplitText/CustomEase/Flip), Lenis 1.3.32, variable Fraunces +
IBM Plex Mono + Inter, Rust WASM stylometry for the demo writing sample.
Idle world breathes without scroll; reduced-motion gets a calm vertical read.

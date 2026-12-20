# JIKO vendor — builder notes (20 Dec 2026)

Sab kuch local/offline hai, CDN runtime par nahi chahiye. Sirf ye folder
taiyaar kiya gaya hai; `index.html`/main files ko haath nahi lagaya.

## Kya hai

| Library | Version | License | File(s) | Kaam |
|---|---|---|---|---|
| GSAP core | 3.15.1 | GreenSock standard (no-charge, commercial free; MIT **nahi**) | `gsap.min.js` | master timeline |
| ScrollTrigger | 3.15.1 | wahi standard | `ScrollTrigger.min.js` | scroll scrub |
| CustomEase | 3.15.1 | wahi standard | `CustomEase.min.js` | ek easing signature |
| Lenis | 1.3.32 | MIT (`LICENSE-lenis.txt`) | `lenis.min.js`, `lenis.css` | smooth scroll |
| Three.js (ESM) | 0.187.0 (r187) | MIT (`LICENSE-three.txt`) | `three.module.js` + `three.core.js` | WebGL world |
| postprocessing (pmndrs) | 6.39.6 | **Zlib** (`LICENSE-postprocessing.txt`) — brief mein MIT likha tha, asal Zlib hai; permissive hai, ship ok | `postprocessing.js` | bloom/vignette/grain (desktop) |
| simplex-noise | 4.0.3 | MIT (`LICENSE-simplex-noise.txt`) | `simplex-noise.js` | firefly/fog/wind noise |

GSAP files `repos/greensock-GSAP/dist/` se aayi hain; license header har file
ke andar hai (https://gsap.com/standard-license). Lenis/postprocessing/
simplex-noise/Three jsDelivr se pinned version download karke rakhe hain.

Purani cheezein waise hi chhodi hain: `three.min.js` (r160, global `THREE`,
deprecated build), `fonts/` + `fonts.css`, `stylometry/`.
**Dhyaan:** `lenis.min.js` 1.1.14 → 1.3.32 upgrade ho gaya hai (global
`Lenis` API wahi hai, par purani site par ek baar scroll test kar lena).

## Builder use kaise kare

### 1. Classic scripts (GSAP + Lenis) — is order mein

```html
<link rel="stylesheet" href="vendor/lenis.css">
<script src="vendor/gsap.min.js"></script>
<script src="vendor/ScrollTrigger.min.js"></script>
<script src="vendor/CustomEase.min.js"></script>
<script src="vendor/lenis.min.js"></script>
<script>
  const lenis = new Lenis({ /* … */ });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
</script>
```

### 2. ESM (Three + postprocessing + simplex-noise) — importmap zaroori

`postprocessing.js` andar se bare specifier `"three"` import karta hai, isliye
importmap ke bina nahi chalega. `three.module.js` apne saath wali
`three.core.js` ko relative import karta hai — dono filein saath rakhna,
rename mat karna (dono minified builds hain, naam official pair wala hai).

```html
<script type="importmap">
{ "imports": {
    "three": "./vendor/three.module.js",
    "postprocessing": "./vendor/postprocessing.js",
    "simplex-noise": "./vendor/simplex-noise.js"
} }
</script>
<script type="module">
  import * as THREE from 'three';
  import { EffectComposer, RenderPass, EffectPass, BloomEffect,
           VignetteEffect, NoiseEffect } from 'postprocessing';
  import { createNoise2D, createNoise3D } from 'simplex-noise';

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera,
    new BloomEffect({ intensity: 1.2, luminanceThreshold: 0.2 }),
    new VignetteEffect(), new NoiseEffect({ premultiply: true })));
  // render loop: composer.render(delta)  — renderer.render nahi
  // resize par composer.setSize(w, h) bhi
</script>
```

- **Do Three ek saath mat chalana:** ya to naya ESM r187 (bloom ke liye yehi
  chahiye; postprocessing 6.39.6 ka peer range three `>=0.168 <0.188` hai),
  ya purana global r160 `three.min.js` bina bloom ke. Next-gen ke liye ESM
  wala raasta sahi hai.
- Phone par bloom pass off (brief §7) — `postprocessing.js` load hi mat karo
  chhoti screen par, sprite glow kaafi hai.
- Size (gzip): GSAP+plugins ≈ 64KB, Lenis ≈ 7KB, Three ESM pair ≈ 195KB,
  postprocessing ≈ 158KB (unminified build hai — package mein min build
  nahi milta), simplex-noise ≈ 5KB. Brief ka 450KB JS budget bloom ke saath
  tight hoga; desktop-only lazy-load se bachega.

## Vendor mein nahi rakha (jaankari ke liye)

- **shadcn/ui** (MIT) — React/Tailwind components hain, vanilla page mein
  vendor karne layak nahi. Demo form ke liye reference:
  `repos/shadcn-ui-ui/apps/v4/registry/bases/radix/ui/{button,input}.tsx`
  — style uthao, code copy mat karo, default look landing par kabhi nahi.
- **UI/UX Pro Max** (`repos/nextlevelbuilder-ui-ux-pro-max-skill/`) —
  design reference/skill hai, runtime par kuch ship nahi hota.
- **Theatre.js** — brief mein optional tha, isliye nahi laya. Chahiye to
  `@theatre/core` (Apache-2.0) hi ship hoga, studio (AGPL) kabhi nahi.
- **Fonts gap:** `fonts/` mein Fraunces/Inter ke static TTF weights hain,
  brief wala variable woff2 (Fraunces `wght/opsz/SOFT/WONK`) aur IBM Plex
  Mono abhi vendor mein **nahi** hai — builder ko woh alag se laana hoga.

## Verify kiya gaya

Node se load test: GSAP 3.15.1 + chaaro plugin globals, `Lenis` global,
Three r187 import, postprocessing ke `EffectComposer/RenderPass/EffectPass/
BloomEffect/VignetteEffect/NoiseEffect`, simplex-noise `createNoise2D/3D`
(sample value ke saath) — sab pass. Koi download fail nahi hua.

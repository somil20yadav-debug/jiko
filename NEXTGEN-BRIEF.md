# JIKO 自己 — Next-Gen Experience Brief

**Status:** Builder-ready. Build from this file alone; do not reuse the current
`website/` layout. The current site (left-text/right-tree hero, stacked
sections, stat blocks, chat box, pill CTA) is the definition of NORMAL here —
if a frame could belong to it, the frame is wrong.
**Identity locks (non-negotiable):** name JIKO 自己 · tagline "Meet yourself."
· English landing · palette dark black-green + mint + ivory + amber gold
(R Emerald Tree) · tree + orbiting rings may stay, the experience may not ·
Try Demo only at the end of the story, never in hero/nav · no fake stats ·
no suicide/life-saving claim, ever · crisis line Tele-MANAS 14416 + 112.

---

## 1. Concept

**One line: You don't scroll a page — you walk into a forest at night, dive
under its roots, and come back up to meet your own reflection.**

The whole site is **one continuous 3D world and one camera**. There are no
sections, no pages, no cuts. Scroll is the camera dolly: from black void →
the tree → orbiting it through four ages of a life → down into its roots
where the loneliness data lives → up through the trunk → across a still pool
where your second self speaks → into a dawn clearing where the demo begins.
Typography is not placed *on* the world; it is *in* it — words the camera
passes, scales through, and leaves behind like terrain.

Why this is next-gen and not normal:

- **One world, one shot.** Award sites (Igloo Inc, Lusion, Shopify Editions,
  Apple product pages) share one principle: scroll is a timeline playhead and
  the viewport is a stage, not a document. Normal sites stack blocks and fade
  them in. JIKO takes the principle, not the look: our stage is a living
  forest, our product shot is a tree that is also a mirror.
- **One signature shape.** A single amber ring travels the entire journey —
  it is the second self, the sun, the countdown, the pool's ripple, and
  finally the Try Demo portal. One shape, five meanings. That is the
  memorable device; everything else serves it.
- **One anchor word.** During the quote, the word **"yourself"** never leaves
  the screen while the world ages around it. The design *is* the argument:
  everything changes, you remain.
- **Data as anatomy.** The report is not a stat grid. Numbers live in the
  tree's roots and growth rings; the 36-second counter is a heartbeat pulse
  travelling through the root network. You feel the data before you read it.
- **It lives without you.** Idle motion is designed per scene (§4): the tree
  breathes, fireflies wander, type glows — stop scrolling and the world
  keeps going. Normal sites freeze; this one doesn't.
- **The cursor is a character.** The visitor carries a small light (a
  firefly). The forest reacts — fog thins, fireflies gather, leaves catch
  light. The visitor is never a spectator; they are the one walking in.

Readability is a design duty, not a compromise: at every scroll position,
exactly one idea is readable, in large type, with nothing competing. Daring
lives in camera, scale, and transitions — never in making text hard to read.

---

## 2. The Journey — Scene by Scene

Total scroll length: **≈ 950vh desktop** (≈ 1.5–2 viewport heights per scene;
never pin longer — trapped scrolling kills wonder). A single fixed WebGL
canvas sits behind everything; DOM type floats above it. Scenes overlap by
design: each scene's last 20% is already the next scene arriving (fog, light,
or camera move), so there is never a hard edge anywhere on the site.

Camera path is one spline (see §9). Coordinates below are relative: tree at
origin, canopy ≈ y 6, ground y 0, roots to y −6, pool at z +10 in front.

### Scene 0 — The Name in the Dark (0–60vh)
- **Screen:** Pure black-green void. Centre: **JIKO** in huge ivory serif
  (≈16vw), 自己 small beneath it, one mint firefly drifting. Nothing else.
  No nav, no button, no tagline yet. A hairline of light at the bottom edge
  breathes (the only scroll cue — no arrow, no "scroll down" text).
- **Camera:** Still. The firefly is the only motion; JIKO's letters have a
  very slow weight breathing (variable-font `wght` 300→340→300, 6s loop).
- **Feeling:** A name in the dark. Curiosity, slight unease. "What is this?"
- **Transition out:** First scroll — the letters of JIKO *separate and grow*;
  the camera pushes **through the O** (the O is the first ring). The void
  behind it is not black: it's fog, and something tall is standing in it.

### Scene 1 — First Breath: The World Opens (60–180vh)
- **Screen:** Fog parts as the camera dollies in. The tree resolves: dark
  trunk, mint-lit canopy, two thin rings orbiting slowly (one mint, one
  amber), reflection shimmering in the pool below. Foreground fireflies
  cross the lens out of focus. As the tree settles centre-right, type
  arrives from the left in masked lines: **"You have yourself."** then,
  smaller, **"Meet yourself."** — the tagline lands like a whisper, not a
  headline. Top-left, tiny: `JIKO 自己`. That is the entire "nav". Ever.
- **Camera:** Dolly from z 40 → z 16, slight rise, ends in a slow idle sway
  (handheld-breath amplitude, ±0.15 units). Cursor light parallaxes the
  three depth layers (fireflies > tree > fog) at different rates.
- **Type:** "You have yourself." ≈ 7vw Fraunces, ivory; "yourself" in mint
  italic. Lines mask-reveal upward, staggered 0.08s, `expo.out`.
- **Feeling:** Arrival. The world is alive and it noticed you.
- **Transition out:** Scroll continues; camera begins a slow **orbit** around
  the tree. The headline words drift apart and dissolve into the fog —
  except **"yourself"**, which stays, centre-screen, and becomes the anchor
  for Scene 2.

### Scene 2 — Four Ages: The Orbit (180–380vh)
The quote, staged as one life orbiting one tree. The word **"yourself"**
stays pinned centre-screen the whole scene (mint italic, ≈5vw, gently
scaling 1→1.15 across the scene). Around it, each line of the quote
assembles, holds, and dissolves as the tree's season and light change:

1. *"When you are young, you have — not yet a partner."* Spring: fresh mint
   canopy, fast fireflies, dawn-pale light. Camera at 0° of orbit.
2. *"When you are grown, you have — not yet a child."* Summer: deep green,
   full canopy, warm noon-gold rim light. Camera 120°.
3. *"When you are old, you have — no longer your parents."* Autumn→winter:
   leaves thin to amber embers, then bare branches, cold blue-mint fog,
   fireflies gone. Camera 240°. The loneliest frame on the site — hold it.
4. *"At every point of your life, at the end of every day, you have ."*
   Night returns; one amber ring lights up around the bare tree like a held
   breath. Camera completes the orbit, facing the pool again.
5. The anchor word finally moves: "yourself" grows toward camera and the
   question assembles around it — **"So why not meet yourself?"** — the
   largest type since the opening (≈8vw), ivory, with "meet" in amber.
   This is the first time amber touches type. It should feel earned.

- **Type mechanics:** Each line's words fade/blur in around the anchor
  (blur 8px→0, y +24→0), hold for ≈40vh of scroll, then blur out *through*
  the anchor word's position. The dash "—" is a literal gap where
  "yourself" sits: the sentence is built around the word. Variable-font
  weight of the lines thins as the life ages (480→320); the anchor's weight
  never changes. You remain.
- **Feeling:** A whole life in one orbit. Quiet, then the question lands
  like a hand on the shoulder.
- **Transition out:** The question's letters loosen and rise like sparks.
  The sparks multiply — hundreds of small cold lights switching on in the
  dark, in a grid. The forest is becoming a city of screens.

### Scene 3 — The Connected Desert (380–480vh)
- **Screen:** The tree is now distant and dim behind a field of cold,
  identical notification-lights — a slow-blinking grid stretching to the
  horizon, mint drained to grey-green. One line, huge and stark, tracked
  tight: **"Technology connected everyone."** Beat. Then beneath it,
  smaller, colder: **"And left everyone alone."** The grid lights blink in
  unison, indifferent. No fireflies here; the cursor light is the only warm
  thing on screen.
- **Camera:** Pulls back and up (z 16→30, y 2→8) — the tree shrinks, the
  grid owns the frame. Slight downward tilt: we are looking at a world of
  lit windows, none of them ours.
- **Type:** The only scene set in the grotesque (see §5) — cold, uniform,
  all lines same weight. The system voice. Serif returns only when the
  human does.
- **Feeling:** The chill of recognition. Hazaaron contacts, sach bolne wala
  koi nahi — shown, not said.
- **Transition out:** Camera tilts down past the grid, toward the ground,
  and **dives** — through the soil line, into darkness. The blinking lights
  become distant stars above. We are going under the tree.

### Scene 4 — The Roots: The Report (480–660vh)
Underground. The root network spreads like a nervous system, faintly lit
from within. Data lives here as anatomy, revealed one root-branch at a time
as the camera glides along it. Each stat: a glowing node, the number huge
in ivory serif, the meaning in small grotesque, the source in tiny mono.
No boxes, no grid — numbers grow out of the roots.

1. **1 in 6** — "people worldwide feel lonely." (WHO, 2025) — first node,
   mint. Then, smaller, the self-reference beat: *"Maybe closer than you
   think."* (No "maybe you" guilt-trip; an open door, not a finger.)
2. **871,000** — "deaths a year are linked to loneliness." (WHO, 2025) —
   the number counts up as its root branch lights, then holds. Amber
   begins to pulse faintly through the roots here.
3. **17–21%** — "of people aged 13–29 feel lonely." (WHO, 2025)
4. **35–43%** — "of urban youth and singles in India report feeling
   lonely." (Indian surveys) — the root branch here reaches toward camera:
   this one is home.
5. **The heartbeat.** Camera settles at the root-heart beneath the trunk.
   A large amber ring — *the* ring, returned — encircles a counting number:
   **36 → 0**, one tick per second, each tick a soft pulse of light through
   the whole root network. At zero: the pulse flares, a counter beneath
   increments **+1**, and the ring refills. Copy, exact:
   *"Every 36 seconds, loneliness quietly takes one more of us."*
   Small mono beneath: `Estimated from WHO, 2025 · Since you arrived: +N`
   The wait is the point. Do not speed it up, do not fake it: 871,000/year
   ≈ 1 per 36 seconds. Honest arithmetic, felt in the body.

- **Camera:** Slow glide along the roots (never a cut between stats — one
  continuous underground tracking shot), ending still at the heart.
- **Feeling:** Weight. This is the emotional floor of the site; everything
  after is the climb out.
- **Transition out:** The heartbeat pulse, on its next cycle, travels *up*
  — camera follows the light up through the trunk's core, growth rings
  passing like years, toward daylight and the pool.

### Scene 5 — Whose Voice? (660–760vh)
- **Screen:** Emergence at the pool's edge, pre-dawn. Across the water,
  dozens of identical grey chat lines hover and repeat — *"I'm here to
  help." "As an AI…" "How can I assist you today?"* — same font, same grey,
  same rhythm, fading in and out like a chorus that isn't listening. Then
  the thesis, serif, ivory, huge:
  **"Everyone will have their own AI."**
  **"Most will speak in a company's voice."**
  **"Yours will speak in yours."** — "yours" in amber, and as it lands, the
  grey chorus dissolves into the water. Only the pool, the tree's
  reflection, and the amber ring remain, floating on the surface.
- **Camera:** Low over the water (y 1.2), slow push toward the reflection.
- **Feeling:** The turn. From problem to possibility; the first warmth.
- **Transition out:** The reflection sharpens. Ripples begin — something in
  the water is about to speak.

### Scene 6 — The Reflection: Your Second Self (760–860vh)
The product, shown inside the world — never in a chat box.
- **Screen:** On the pool's surface, a conversation lives *in the
  reflection*: the visitor's line appears upright above the waterline; the
  reply appears **mirrored in the water**, rippling, in warm ivory-amber,
  resolving letter by letter as ripples settle. Scripted glimpse (exact
  copy, keep it human and small):
  - You: *"Rough day. Feels like nobody gets it."*
  - Your second self (in the reflection): *"Then say it the way you'd say
    it to me. I'm not going anywhere — and neither are you."*
  Above it, the product line, serif: **"JIKO learns how you write, then
  talks back in your own voice — a second self."** Beneath, three quiet
  mono fragments drift like fireflies with words: `your words · your values
  · your call` — capabilities as atmosphere, not a feature grid.
- **Interaction:** Moving the cursor over the pool ripples the reflection
  (shader distortion follows the light). The reply text wobbles and
  re-settles. This is the one scene visitors will play with — make it
  beautiful at 60fps.
- **Camera:** Nearly still; micro-drift. The stillness after the journey is
  the luxury.
- **Feeling:** Intimacy. "That's… me, talking back."
- **Transition out:** Dawn lightens the fog from amber. The ring on the
  water rises, grows, and becomes a doorway of light standing in a clearing
  beyond the pool. Camera moves toward it.

### Scene 7 — The Clearing: Try Demo (860–950vh)
- **Screen:** Full dawn. The tree behind us now, canopy gold-mint, fireflies
  turning to morning motes. Centre: the amber ring, large (≈34vmin),
  slowly rotating, breathing. Inside it, two words: **"Try Demo"**. Beneath,
  small and honest: *"First, a few lines in your own words. Your style is
  built in your browser — it never leaves your device."* That privacy line
  is part of the design, set in mono, unmissable.
- **Interaction:** The ring is magnetic — it leans toward the cursor; the
  cursor light merges into it on approach. Clicking doesn't navigate away:
  the ring expands to fill the screen (shared-element morph) and the demo
  opens *inside the clearing* — writing sample first, then the chat, same
  world, same light. No page change, no modal box.
- **Feeling:** An invitation, not a conversion funnel. Peak-end: the last
  feeling is dawn and agency.
- **Transition out:** Scrolling past (or closing the demo) settles into the
  footer without a cut — dawn dims to the original night.

### Scene 8 — Footer: The Name Again (950vh+)
- **Screen:** The footer is *uncovered*, not scrolled to: as the clearing
  lifts away, a fixed layer beneath is revealed — **JIKO 自己** at viewport
  scale (≈22vw, ivory outline, filling with mint light on hover), tagline
  "Meet yourself.", and three quiet lines in mono:
  `Sources: WHO Commission on Social Connection, 2025 · Indian urban-youth
  surveys` / `In crisis, talk to a human: Tele-MANAS 14416 (India, free,
  24×7) · Emergency 112` / `JIKO is a companion, not a therapist.`
  The crisis line is set with the same care as the headline — same size as
  body copy, never buried, never tiny-grey. Safety is design.
- **Feeling:** Bookend. We end where we began — the name in the dark — but
  now it means something.


---

## 3. Motion Rules

**One easing signature for the whole site.** Everything — camera, type,
ring, fog — shares it, so the journey feels like one gesture:
`cubic-bezier(0.22, 1, 0.36, 1)` (expo-out family) for entrances;
scrubbed scroll motion uses `scrub: 1.2` (weighted, never 1:1 twitchy,
never laggy). Bounce/elastic/spring overshoot are banned — this world is
calm water, not a toy. Fast in, slow out; things arrive with intent and
settle like breath.

- **Scroll = camera, always.** No element ever "fades up on enter" as its
  primary motion. If it moves, it moves because the camera moved, the light
  changed, or the world breathed. Reveal-on-enter is the normal-site tell.
- **No dead scroll.** Every 50vh of scroll must visibly change something:
  camera position, season, light colour, a word assembling. If a stretch
  only moves empty space, shorten it. Conversely, never stack two big
  events in the same 50vh — one idea per beat.
- **Scroll velocity is wind.** Fast scrolling stirs the canopy, streaks
  fireflies, and skews display type by max 2°; it all settles within 0.6s
  of stopping. The world feels physical, the text never becomes unreadable.
- **The rings.** Two rings orbit the tree (mint outer, amber inner) at
  different speeds and tilts, precessing slowly — never a flat logo-spin.
  Scroll adds rotation; idle keeps a base drift (one revolution ≈ 40s).
  The amber ring is the traveller: it leaves orbit in Scene 4 (countdown),
  rests on the pool in Scenes 5–6 (ripple source), rises in Scene 7
  (portal). It must be recognisably *the same object* throughout — same
  thickness, same glow, same amber. Never duplicate it.
- **Cursor = carried light.** Native cursor hidden on desktop; a small
  firefly (6px mint core, soft halo) follows with lerp lag (0.12) so it
  has weight. It lights fog and leaves near it, gathers 3–5 ambient
  fireflies, ripples the pool, and merges into the ring at the demo.
  Over interactive elements it grows to a 48px ring with a label only if
  needed ("Try"). It must never cover text or lag so much it feels broken.
  Touch devices: the light follows the finger while touching, rests at the
  last position after.
- **Fireflies / particles.** Three depth layers: foreground (large, blurred,
  sparse — crosses the lens), mid (the swarm around the tree), background
  (tiny, in fog). Each wanders on curl-noise paths, pulses brightness on
  its own slow cycle, and is gently attracted to the cursor light.
  Counts: ≈600 desktop total, ≈200 phone. In Scene 3 they are replaced by
  the cold grid; in Scene 4 by root pulses; they return at dawn as motes.
  Particles always mean something (life, coldness, data, morning) — never
  decorative confetti.
- **Idle life.** Even without scrolling, the world breathes: canopy sway,
  ring precession, pool shimmer, fog drift, JIKO's weight breathing.
  Amplitude tiny, period 4–8s. A still screenshot should look alive; a
  paused tab should cost nothing (pause rAF when hidden).
- **Reduced motion.** `prefers-reduced-motion`: no camera journey, no
  orbit, no particles. Scenes become a calm vertical read — same copy,
  same order, static tree image, stats as plain large numbers, 36s counter
  shown as text with the estimate line, demo fully usable. This is a
  first-class version, not an afterthought.

## 4. Idle / Living World — The Site Breathes Without You

**Law: if the visitor stops scrolling, the site must not stop living.**
Scroll moves the camera; idle motion is the world's own heartbeat. A visitor
who puts the mouse down for 30 seconds in any scene should see a place, not
a poster. This is half the next-gen feeling — award sites feel *alive*,
normal sites feel *loaded*.

### The three clocks
All idle motion runs on three layered clocks, never one visible loop:
1. **Breath (4–7s):** tree sway, ring glow, type weight/glow, fog density.
   Slow sine, amplitude tiny. The world inhales; nothing "animates".
2. **Wander (continuous):** fireflies on curl-noise paths, pool ripples,
   drifting motes, canopy leaf shimmer. Never repeats a path.
3. **Events (every 6–15s, randomised):** a leaf falls, a root pulse
   travels, a grid light dies and revives, a ripple ring expands from the
   amber ring, a distant firefly crosses the moon of the canopy. Small
   surprises reward staying. Randomise with prime-ish intervals and phase
   offsets so no two cycles ever sync up visibly.

Idle is **additive, never fighting scroll**: camera idle sway adds ±0.15
units on top of the scrubbed position; type breathing adds weight/glow on
top of scroll state. When scroll starts, idle continues underneath —
motion never pops between "scrolling" and "still".

### Cursor proximity — the world reacts to you
- **Light follow:** the firefly cursor (lag lerp 0.12) is a real light
  source: fog thins near it, leaves and bark catch mint light, pool
  surface glints. Moving fast stretches its halo into a comet; stopping
  lets it settle and pulse once, softly.
- **Fireflies scatter and gather:** fast cursor movement scatters nearby
  fireflies (they flee the light); if the cursor rests ~2s, 3–5 fireflies
  drift in and slowly orbit it. The visitor is *accepted* by the forest.
  This one behaviour will make people play — tune it lovingly.
- **Type proximity:** display letters near the cursor gain variable-font
  weight (+60 max, falloff radius ≈180px) and a faint mint glow — words
  lean toward your light. Body/mono text never moves: reading stability
  is sacred.
- **Scene-specific reactions:** Scene 3 grid lights near the cursor warm
  from grey-mint to amber, then cool back — you bring the warmth the
  system lacks. Scene 6 pool ripples from the cursor. Scene 7 ring leans
  magnetically. Scene 4 root nodes brighten as the light passes over them.

### Per-scene idle life (no scroll, still alive)
| Scene | What keeps living |
|---|---|
| 0 Name | JIKO weight-breathes (300↔340), letter glow swells/fades, one firefly wanders the void, bottom hairline pulses like a held note |
| 1 First Breath | Canopy sways in slow wind, rings precess, pool shimmers with tree reflection, fireflies wander all 3 depth layers, fog drifts across the trunk, "yourself" glow breathes |
| 2 Four Ages | Season micro-life: spring petals drift, summer leaf-shimmer, autumn embers fall, winter breath-fog; anchor "yourself" pulses at resting-heartbeat rate; occasional leaf crosses the lens |
| 3 Connected Desert | Grid lights blink in slow unsynced waves, one light occasionally dies and revives elsewhere, cold wind streaks the fog, headline's final word dims and recovers — the system flickers, indifferent |
| 4 Roots | Root pulses travel branch-to-branch between countdown ticks, stat nodes twinkle faintly, underground dust motes drift upward, heartbeat ring glow swells each second even mid-count |
| 5 Whose Voice | Grey chorus lines cycle/fade on their own rhythm, typing-dots blink, ripple rings expand from the amber ring on the water, pre-dawn light slowly warms |
| 6 Reflection | Autonomous gentle ripples distort the mirrored reply, reply letters shimmer as water settles, fireflies gather low over the pool, reflection sharpens and softens like breathing |
| 7 Clearing | Portal ring rotates and breathes (scale 1↔1.03), morning motes rise, dawn light colour slowly cycles gold↔mint, "Try Demo" glow breathes — inviting, never blinking like an ad |
| 8 Footer | A slow light-sweep crosses the JIKO outline every ~9s, one firefly returns and rests on the O, crisis line stays perfectly still — stillness there is respect |

### Idle discipline (alive, not annoying)
- Nothing idle may demand a click: no pulsing CTA, no bouncing arrow, no
  flashing badge. The ring breathes; it never begs.
- Amplitude ceiling: if a visitor is *reading*, idle must be ignorable.
  Peripheral life, central calm.
- One rAF loop drives everything (Lenis + GSAP ticker + Three.js + idle
  clocks). Pause when tab hidden; throttle idle to 30fps when the visitor
  has been still >10s and no cursor movement (battery kindness), restore
  instantly on input.
- `prefers-reduced-motion`: idle clocks off entirely — a still, readable
  page (§3). Phone: wander + breath stay (they're cheap shader time
  uniforms), events halve, firefly count per §7.


## 5. Type System

Typography does more work than WebGL. Three voices, strict casting:

| Voice | Face | Role |
|---|---|---|
| **The human** | **Fraunces** (variable: `wght`, `opsz`, `SOFT`, `WONK`) | All emotional lines, quote, numbers, JIKO wordmark. Serif warmth = a person. |
| **The system** | **Inter** (or Instrument Sans), tight tracking | Cold lines (Scene 3), grey chorus, UI microcopy. Uniform = machine. Never a headline outside Scene 3. |
| **The record** | **IBM Plex Mono** | Sources, estimates, privacy line, footer facts. Mono = evidence. Always small, always honest. |

- **Scale (desktop, fluid `clamp()`):** Opening JIKO 16vw · question
  "So why not meet yourself?" 8vw · scene headlines 6–7vw · quote lines
  3.2vw · anchor "yourself" 5vw · stat numbers 9vw · body 1.125rem ·
  mono source 0.75rem. Leading 0.95–1.05 on display, tracking −0.02em.
  Type is scenery: headlines may bleed off-edge or pass behind the tree
  (DOM layer under canvas for one word per scene, max — depth, not chaos).
- **Morph moments (variable font, scroll-scrubbed):**
  1. Opening: JIKO `wght` breathes; on scroll-through, letters separate
     and `opsz` rises as camera passes the O.
  2. Four Ages: quote lines thin 480→320 across the life; anchor weight
     frozen. `SOFT` increases in old age (the type itself softens).
  3. Scene 5: "Yours will speak in yours." — `WONK` axis eases 0→1 on
     "yours": the letterforms gain character exactly when the voice becomes
     personal. Subtle, felt more than seen.
  4. Footer JIKO: outline→fill on hover via weight + colour, not a swap.
- **Splitting:** Split display lines into words (chars only for JIKO and
  "yourself"). Masked line reveals (overflow hidden, y 110%→0), stagger
  0.06–0.08s. Paragraphs never split — they blur/fade as one thought.
- **Colour in type:** Ivory default. Mint only for "yourself" and living
  things. Amber in type exactly twice: "meet" (Scene 2) and "yours"
  (Scene 5) — then the ring carries it. If amber is everywhere, it means
  nothing.
- **Readability floor:** Body ≥16px, mono ≥12px, contrast ≥4.5:1 against
  the darkest fog state behind it. Add a soft radial scrim behind text
  blocks if the scene brightens — invisible until needed, never a box.

## 6. Colour — How Each Scene Spends It

Locked palette: **black-green `#071711`** · **mint `#6FF2B6`** ·
**ivory `#F2EAD8`** · **amber `#F2B24A`**. Derived shades allowed:
deep `#04100B` (void/underground), moss `#0E2A1E` (canopy shadow),
grey-mint `#8FA398` (the cold system world — mint with the life drained).

**The amber rule: amber is the second self. It appears only where "you"
are.** Budget per scene (share of lit pixels, roughly):

| Scene | Dominant | Amber |
|---|---|---|
| 0 Name | void black-green, ivory type | 0% — withheld |
| 1 First Breath | mint canopy, ivory type | the inner ring only, ≈2% |
| 2 Four Ages | seasons: mint→gold-rim→cold fog | autumn embers, then "meet", ≈3% |
| 3 Connected Desert | grey-mint grid, cold ivory | 0% — the world without you |
| 4 Roots | deep green-black, mint nodes | heartbeat pulse only, ≈5% at flare |
| 5 Whose Voice | grey chorus → pre-dawn ivory | "yours" + ring on water, ≈4% |
| 6 Reflection | ivory on dark water | reply text warmth, ≈6% |
| 7 Clearing | dawn: amber-mint sky | the portal ring, ≈15% — earned climax |
| 8 Footer | night again, ivory outline | crisis line accent dot only |

Mint = life/world. Ivory = human voice. Grey-mint = generic machine.
Amber = you. A visitor should be able to mute the copy and still follow
the story by colour alone.

## 7. Phone Version (≤768px, and any touch-first device)

Desktop-first, but the phone must feel designed, not survived.

- **Same journey, simpler camera:** dolly and dive stay; the Four Ages
  orbit becomes a slow lateral arc (±35° instead of 360°) so the tree
  never leaves frame on a narrow screen. Anchor "yourself" stays centred;
  quote lines stack above/below it.
- **Type scale:** display sizes in `vw` already; floor them (headline
  min 2.4rem, quote min 1.5rem, stat numbers 4.5rem). Headlines may wrap
  to 3 lines — re-break lines by hand for phone, never let auto-wrap
  orphan "yourself".
- **Performance diet:** particles ≈200, DPR cap 1.5 (1.25 on low-end via
  `hardwareConcurrency`/memory hint), no bloom pass (sprite glow only),
  fog cheaper, pool ripple resolution halved. Target: 60fps on a
  mid-range Android, no thermal spiral.
- **Touch light:** finger-drag moves the light and ripples the pool;
  scrolling remains native-feeling (Lenis `syncTouch` tuned light, or
  native scroll with scrub — never fight the thumb).
- **Never breaks:** the 36s counter (timers pause off-screen, resume
  honestly), Try Demo flow and writing sample (full-width, keyboard-safe,
  demo opens in the clearing exactly as desktop), crisis line visible in
  footer without hunting, reduced-motion read.
- **Test gate:** 390×844 and 360×740 screenshots of every scene; no
  horizontal scroll, no text under the notch/home-bar, demo completable
  one-handed.

## 8. Absolutely Not — The Normal List

If any of these appear, it reads as a template and the brief has failed:

- ❌ Nav bar with links + CTA button; Try Demo anywhere before Scene 7
- ❌ Left-text / right-image hero; any two-column "feature" layout
- ❌ Cards, boxes, bento grids, stat tiles, bordered panels, glassmorphism
- ❌ Hard section edges, background-colour bands, divider lines
- ❌ Chat bubbles in a rounded rectangle; fake phone mockup
- ❌ Pill buttons with hover-darken; generic "Get Started" energy
- ❌ Fade-up-on-scroll reveals as the motion language
- ❌ Icon rows (Lucide checkmarks, feature bullets), logo walls, testimonials
- ❌ Gradient blobs, purple-blue AI gradients, mesh-gradient hero
- ❌ Stock photos, AI-generated people, emoji anywhere
- ❌ Preloader percentage counter (the Name in the Dark *is* the loader;
  assets stream behind it, ready before first scroll)
- ❌ Scroll-jacking, snap-to-section, autoplaying sound, popups, cookie-wall
  theatre, fake scarcity, guilt copy, "join 10,000 users" (no fake numbers)
- ❌ Copying any reference site's layout, palette, or signature device.
  Principles travel; looks don't. JIKO's forest, ring, anchor word, and
  root-data are ours.

## 9. Builder Notes — How Each Scene Gets Built

**Stack:** Three.js (single fixed canvas, `position: fixed; inset: 0`) +
GSAP ScrollTrigger (one master scrubbed timeline) + Lenis (smooth scroll,
GSAP ticker drives it, `lagSmoothing(0)`). DOM type above canvas; one
word per scene may sit in a layer *below* canvas for depth. Vanilla TS
is fine and preferred — no framework needed for one page; keep the demo
as its own module. Fonts self-hosted variable woff2, subset.

**Downloaded repos — what actually gets used where** (`repos/`, already local):
| Repo | Use on this site |
|---|---|
| `greensock-GSAP` 3.15.1 | **Core.** ScrollTrigger (master timeline), SplitText (type splitting — now free with all plugins), CustomEase (the one easing signature), Flip (ring→demo morph assist). Standard no-charge licence; vendor the minified dist files locally. |
| `darkroomengineering-lenis` 1.3.32 (MIT) | **Core.** Smooth scroll, driven by GSAP ticker. |
| `lucide-icons-lucide` (ISC) | Demo/footer micro-icons only, if any (close, arrow). Landing itself: no icon rows (§8). |
| `shadcn-ui-ui` (MIT) | Demo form primitives only (input/button), fully restyled into the clearing. Its default look must never appear on the landing. |
| `nextlevelbuilder-ui-ux-pro-max-skill`, `voltagent-awesome-design-md` | Design reference only — nothing ships at runtime. |
| `microsoft-playwright` | QA: per-scene desktop/phone screenshots, idle-fps check, reduced-motion pass. |
| `posthog-posthog` | Analytics later, after launch decision — not in v1 bundle. |
| Backend repos (`fastapi`, `go-chi`, `langgraph`, `sentence-transformers`, `hnswlib`, `pgvector`, `sqlc`, `wasm-bindgen`, `langfuse`, `turborepo`, `gitleaks`, `semgrep`) | Product/demo backend, not the landing. `wasm-bindgen` matters for the in-browser writing-sample analysis. |

**Extra open libraries to bring in (licence-checked, vendored locally, offline — no CDN, ever):**
- **Three.js** (MIT) — already in `website/vendor/three.min.js`; pin the
  version, copy into the new `vendor/`, keep its licence file alongside.
- **postprocessing** by pmndrs (MIT) — selective bloom + vignette + film
  grain in merged passes; desktop only, phone uses sprite glow. This is
  what makes mint/amber light feel expensive. Vendor a pinned build.
- **Theatre.js** — `@theatre/core` (Apache-2.0) may ship for camera/ring
  keyframe playback if hand-tuning the spline proves slow; `@theatre/studio`
  is AGPL-3.0 — **dev-only, never shipped**. Optional; GSAP timeline alone
  is acceptable. Decide during build, not by default.
- **simplex-noise** (MIT, tiny) — firefly wander / fog / canopy wind fields.
- **Explicitly not bringing:** Motion (duplicates GSAP), Rive/Lottie
  (runtime MIT but the world is WebGL; canned vector animation would read
  as template), SplitType (SplitText covers it). Fewer libraries, deeper
  use of each.
- Vendor rule: every shipped library lives in `vendor/` with version +
  licence file; site must run fully offline from a folder.

**World construction (procedural, no heavy models):**
- Tree: recursive branching (L-system-ish) → merged `TubeGeometry`/lines
  for trunk+branches; canopy = instanced leaf sprites / points with
  wind sway in vertex shader. Seasons = uniform-driven colour/leaf-density
  morph, not new geometry. Bare winter = leaf alpha → 0, branch rim light up.
- Rings: `TorusGeometry`, custom shader (fresnel glow, soft edge). The
  amber ring is one mesh whose transform is keyframed across the master
  timeline (orbit → countdown → pool → portal). Shared-element continuity
  is a transform problem, not a page transition.
- Pool: plane with reflection shader (planar reflection or mirrored tree
  render at half res) + normal-ripple distortion; cursor light position
  feeds ripple uniform. Mirrored reply text is DOM with `scaleY(-1)` +
  SVG turbulence displacement, masked to the water area — cheaper and
  crisper than text-in-WebGL, and screen-reader honest.
- Roots: branching line network (same generator as canopy, inverted),
  additive glow shader; pulse = uniform travelling along branch depth.
  Stat nodes = sprites + DOM numbers projected to screen positions each
  frame (or simply DOM placed by timeline — projection only if it stays
  60fps; DOM-by-timeline is the safe default).
- Grid (Scene 3): instanced points/planes, grey-mint, synchronised blink
  shader. Fog: `FogExp2`, density keyframed per scene (thick at opening,
  thin at reflection, gone at dawn).
- Fireflies: `Points` with custom shader (curl-ish wander in vertex
  shader via time + per-point seed; cursor attraction uniform). One draw
  call per layer. Glow = additive sprites; **no UnrealBloom on phone**,
  optional half-res bloom desktop only if budget allows — sprite glow
  alone must already look finished.

**Camera:** One `CatmullRomCurve3` through keyframe positions
(void → approach → orbit points → pull-back → dive → root glide → trunk
rise → pool → clearing), `lookAt` targets on a second curve. Master
ScrollTrigger timeline (scrub 1.2) drives a single progress value;
camera, fog, season uniforms, ring transform, and DOM type timelines all
read from it. Scene scroll lengths per §2 (≈950vh total; use a tall
spacer div, canvas fixed). `ScrollTrigger.config({ ignoreMobileResize:
true })`.

**Counters:** 36s ring driven by real time (`performance.now`), starts
when Scene 4's heartbeat enters viewport, pauses when tab hidden or
scene off-screen; `+N since you arrived` counts completed cycles only.
Stat count-ups scrubbed by scroll, ending exactly on the true number.

**Performance budget (hard):**
- JS (gzip): Three.js + GSAP + Lenis + app ≤ 450KB; fonts ≤ 180KB total.
- First paint: Name in the Dark from HTML/CSS alone < 1s on 4G; WebGL
  world streams in behind it (it is fog and darkness — forgiving).
- 60fps desktop, ≥50fps mid Android; DPR cap 1.5; ≤ 40 draw calls;
  textures: procedural/sprites only, no photo textures except optional
  static fallback `tree.webp`.
- Animate `transform`/`opacity` in DOM; never layout properties.
- Fallbacks: no WebGL → static tree image + full readable copy in order;
  reduced motion → §3/§4 version; JS off → copy still readable top to bottom
  (semantic HTML order = story order, canvas is decoration `aria-hidden`).

**Accessibility:** Real heading order (h1 JIKO/You have yourself → h2 per
scene), alt/aria for canvas as decorative, focus visible (mint ring —
the amber ring's cousin), demo fully keyboard-operable, colour never the
only carrier of meaning (stats have labels, crisis line is text).

**Acceptance checklist (builder self-QC before showing Somil):**
1. Scroll top→bottom slowly: no hard edge, no dead 50vh, no trapped pin.
2. Screenshot every scene desktop + 390px phone: one idea per frame,
   readable at arm's length, amber budget respected.
3. Cursor test: light feels weighted, pool ripples, ring magnet works.
   Idle test: stop scrolling 30s in every scene — world still alive (§4),
   fireflies gather at a resting cursor, nothing begs for a click.
4. 36s counter: real seconds, honest +N, pauses off-screen.
5. Try Demo unreachable before Scene 7; demo opens in-world, writing
   sample first, privacy line visible before typing.
6. Reduced-motion + no-WebGL passes read as a complete, calm page.
7. Crisis line present, legible, unburied. No life-saving claim anywhere.
8. The squint test: blur any frame — if it could be a SaaS landing page,
   redo the frame.

# Prompts: rebuild Kilnhouse section by section

These are working prompts for an AI coding agent (Claude Code or similar). Paste them in order, one at a time, into the same project. Check each step in a browser before moving on. Each prompt describes **what to build and how it should feel**. The agent writes the code.

Screenshots of the finished result are in screenshots/. The mechanics behind each prompt are in pseudocode.md.

**Tips**
- Give the agent the matching screenshot along with each prompt.
- After every prompt, ask the agent to run the site and check it at 1440×900 and at 390×844 (phone).
- Numbers (timings, sizes, eases) are the ones the live site uses. Change them to taste.

---

## 0. Master brief (paste this first)

```text
We are building "Kilnhouse", a one-page, scroll-driven 3D website for a fictional Bengaluru craft
brewery that sells six canned beers. One photoreal aluminium can flies through the whole page: it
is the hero, it dives into beer, gets read under a spotlight, sits in an ingredient storm, frosts
over in a cold room, pours itself into a pint glass, and finally lands in a line-up of six cans on
product cards. A six-pack builder and a footer close the page.

Stack: Next.js (App Router, static export to /out), React, TypeScript, three.js through
@react-three/fiber and @react-three/drei, GSAP with ScrollTrigger, Lenis for smooth scroll, zustand
for state. Deploy as static files (Cloudflare). No backend.

Architecture rules:
- ONE fixed, transparent, full-screen WebGL canvas (pointer-events off) draws every 3D thing on
  the page. DOM sections sit behind it ("back" panels: giant type) and in front of it ("front"
  panels: copy and buttons) using sticky, viewport-tall panels inside tall sections.
- A plain mutable "rig" object holds the can's pose (x, y, scale as fractions of the viewport, and
  rotations) plus 0-to-1 progress values for every effect. A single GSAP timeline, scrubbed by
  scroll, writes into the rig. The render loop reads the rig every frame and damps toward it.
- Poses are in viewport units so the layout is responsive automatically.
- Mobile is first-class: every section must fit one phone screen without overflow.

Brand feel: loud, warm, crafty, playful. Cream paper background (#f2ece1), ink (#16120e), and an
accent colour that follows whichever beer is selected. Big variable-width display type that
stretches like liquid. Film grain. Strong ease-out motion (cubic-bezier(0.16, 1, 0.3, 1)).

Fonts (Google): Anybody (variable width + weight, all giant type), Fraunces (italic accents and
handwritten-style notes), Inter Tight (body), Fredoka (logo wordmark), Sedgwick Ave Display
(brushed hero names), Big Shoulders + Instrument Serif (only painted onto the can labels).

Set up the project, fonts, colour tokens and an empty page now. Don't build sections yet.
```

## 1. Product data and state

```text
Create the product data for six beers. Each beer has: id, name, style, a short word for the can,
release, ABV, IBU, volume (500 ml), price in INR, serving temperature, three features, a
description, "marks" (phrases from the description, each with a brewer's note, in reading order),
three tasting notes (title, text, splat colour), colours (can, label ink, site accent, dark mood,
lid, beer liquid, foam), a label motif, and a list of ingredients (hop, citrus, grain, bean, nib,
oat, mango, salt, berry, kokum, optionally with a colour).

The six beers:
1. Ember: West Coast IPA, 6.5%, 62 IBU, ₹240, 5°C, accent #d23a22, motif flames, ingredients hop,
   grapefruit, grain. "Our loudest can. Piney resin up front, a flash of grapefruit, and a
   bitterness that knows exactly when to leave. Brewed for people who read the hop bill first."
2. Tide: Coastal Lager, 4.8%, 18 IBU, ₹190, 3°C, accent #2457d6, motif waves, lime, sea salt, grain.
3. Nightjar: Coffee Oat Stout, 7.2%, 35 IBU, ₹260, 9°C, accent #c9962f, motif stars, coffee bean,
   cacao nib, oat.
4. Golden Hour: Czech Pilsner, 5.0%, 32 IBU, ₹200, 4°C, accent #e9a800, motif rays, hop, grain, lemon.
5. Haze: Mango NEIPA, 6.8%, 25 IBU, ₹250, 6°C, accent #ff7a45, motif halftone, mango, hop, oat.
6. Kokum: Pink-Salt Sour, 4.2%, 8 IBU, ₹220, 4°C, accent #9b2f7c, motif rings, kokum, pink salt, berry.
Write a description, three marks and three tasting notes for each in the same voice as Ember.

Then a zustand store with: active beer index, direction of the last change (+1/-1), hovered card,
open card, ready (3D prepared), entered (preloader finished), logoDone, cart (id to count), and a
toast message. Actions: setActive (wraps around, picks the shorter direction if none is given),
next, tap card (toggle open), close, add to cart (with a toast unless quiet).

When the active beer changes, set two CSS custom properties (--accent and --deep) on the root
from a store subscription, NOT through a React re-render of the page root.
```

## 2. Smooth scroll, the rig and the scroll director

```text
Add smooth scrolling with Lenis (lerp 0.085, wheel multiplier 0.95, no smoothing on touch so
phones keep native momentum). Drive Lenis from the GSAP ticker as the very first ticker callback.
Disable GSAP lag smoothing. Every scroll event updates a cached { scrollY, viewportHeight } object
and calls ScrollTrigger.update. All per-frame code must read that cached object, never
window.scrollY or innerHeight (reading them after GSAP writes styles forces a layout flush).

Create the "rig": one plain object with the can pose (x, y, s, rx, ry, rz) and progress values:
intro, story, range, bubbles, dive, deep, spot, read, burst, pop, orbit, frost, fizz, glass, lock,
pour, plus glass position/height, read line height, smoothed scroll velocity and pointer x/y.

Create a "Stage" section component: a section of a given height in vh that holds a sticky
100svh "back" panel and a sticky 100svh "front" panel, so both stay pinned while the section
scrolls past.

Create the "director": ONE paused GSAP timeline whose time unit is document pixels, scrubbed
directly (scrub: true) from scroll 0 to max scroll by one ScrollTrigger. It measures each
section's top and pinned length and places tweens on the rig at those pixel positions (see
pseudocode.md, "Scroll director"). Keep three pose sets: desktop, mobile, and short mobile
(height/width < 1.95). Rebuild after fonts load and on resize (debounced 180ms; ignore pure
height changes on touch devices, which are URL-bar resizes).

Also add a velocity effect: smooth the scroll speed, derive a skew (clamped ±2.5°) and a "stretch"
for giant type (extra width axis = min(46, |skew| × 18)). Only write these to elements near the
viewport (IntersectionObserver, 25% margin), because changing a font's width axis re-lays-out
every glyph.
```

## 3. The 3D scene and the can

```text
Add the single fixed WebGL canvas (react-three-fiber), transparent, antialias, high-performance,
pointer-events none, neutral tone mapping, exposure 1.05. Camera at (0, 0.35, 10), FOV 30.

Use a free CC BY can model (credit it). Prepare it so it is 500 ml proportioned, faces +Z, and is
split into three meshes: label wall (UVs wrap 0→1 around, u=0.5 faces the camera), shoulder,
metal (lid, tab, rim, base).

Lighting: ambient 0.5, warm key directional (4, 6, 6) at 1.6, cool fill (-6, 2, 3) at 0.95, and
two orange rim lights that are off until the "read" section. Environment: drei <Environment>
at resolution 512 built from Lightformers: a top softbox, tall left and right strips, a warm
front panel, a warm floor bounce, a ring light, and thin strips behind the can for crisp edge
highlights on the metal.

Materials: label = physical material, metalness 0.15, roughness 0.24 modulated by a brushed
aluminium roughness strip, clearcoat 1 (roughness 0.04). Metal = standard, metalness 1,
roughness 0.2, plus a little shader-patched ambient occlusion under the tab and in the lid's
countersink.

Render six cans (one per beer). Each frame, convert the rig's viewport-unit pose to world units
using the visible width/height at z=0 and damp the active can toward it (factor 1 - exp(-7·dt)).
Add mouse parallax (position ±0.15/0.08, rotation ±0.25/0.08) and a lean from scroll velocity.
Add a soft radial shadow plane under each can. Adaptive pixel ratio: start at min(2, device
ratio) (1.6 on phones), and only after the preloader is gone, let drei's PerformanceMonitor move
it between a floor (1 desktop / 1.25 phone) and the max, in quarter steps, giving up after three
flip-flops.
```

## 4. Painted can labels

```text
Paint each can's label at runtime on a 2048×1316 canvas (wraps 360°, front centred at x=1024)
and use it as a CanvasTexture. Load the label fonts first. Phones paint at 62% size.

Every label has: a flat field colour, a bold motif pattern that wraps with an integer number of
repeats (so it meets at the seam), a big circular badge (about 520px wide) holding ingredient
art, "KILNHOUSE" in Big Shoulders 800 with flanking rules near the top, the beer's name in Big
Shoulders 900 fitted to 560px over a solid offset shadow like a two-colour screen print, and a fine
print grain.

Motifs: Ember = red with orange sunrays, licking flames, a dark flame strip. Tide = blue with
white halftone and wave bands. Nightjar = near-black with gold stars, a gold moon badge with a
nightjar silhouette, coffee beans. Golden Hour = yellow sunburst with orange horizon stripes and
barley. Haze = orange with pink halftone, mango badge. Kokum = purple with pink ripple rings,
kokum fruit and pink salt crystals.

Ingredient art in the badge uses small baked photos (transparent WebP renders of real 3D
ingredient scans). If the photos take more than 2.5s, paint simple vector fruit instead and
repaint when they arrive.

The back of the can carries a printed panel: KILNHOUSE, "BREWED & CANNED IN BENGALURU", the
description in serif italic with the marked phrases in condensed caps (first one reversed out of
an ink band, the others underlined), a spec table (ABV, IBU, SERVE) and a barcode. Draw it twice,
at both edges of the texture, so it wraps across the seam. Record the y positions of its lines so
a light can later travel down them.

Paint one label per animation frame, never all six in one task.
```

## 5. Preloader gate and the animated can logo

```text
Build a cream full-screen preloader ("gate") with a centred logo, a big percentage counter in
Fredoka and a tiny status line ("Chilling the cans" → "Cracking one open" → "Cheers!").

The logo is an SVG cartoon can: rounded body, chamfered shoulders, lid strip, bottom band,
pull-tab, curved opening slot. Inside, clipped to the body: a paper-white base, a brand-colour
region that pours down from the top, two wavy cream-gold liquid layers, 9 rising bubbles and a
white shine bar. The wordmark "Kiln" (brand colour) over "house" (gold) sits on the can. Each
letter is drawn twice: a thick paper-coloured stroke underneath, coloured fill on top, so it
looks like a sticker. A mirrored twin can in lager blue stands beside it.

Sequence (see pseudocode.md, "Preloader"):
- The counter runs to 86% over 2.2s, then waits. When the 3D scene reports ready, it goes to 100%
  in 0.35s and pops. Write the number straight into the DOM, not through React state.
- A build timeline draws the outline, pops in the band and lid (back.out), and pours the colour.
  It is stepped by wall-clock time so it doesn't slow down when the main thread is busy. The
  liquid level follows the load fraction.
- Finale (when fonts ready, build done, load 100%, liquid full): the tab drops and cracks open
  with a fizz burst and a squash, the two cans wind up, swing and CLINK with a starburst and
  flung droplets, then merge into one can with a colour blend and a shine sweep. The letters
  fall in with elastic bounce.
- Then the gate wipes upward with a clip-path (0.95s, expo.inOut) and the same logo element flies
  from the gate into the nav's logo slot (1.5s, a tossed arc with a little spin) while the
  "KILNHOUSE" wordmark slides out of it.
- The beer inside the logo is simulated forever: the surface is a damped spring that stays level
  when the can tilts, sloshes with scroll speed, and kicks on events.
- If this browser session has seen the intro, play the finale faster.
Respect prefers-reduced-motion (jump to the end).
```

## 6. Nav and toast

```text
Desktop nav: a floating frosted-glass pill, 10px from the top, max 980px, 60px tall, three
columns: the logo slot + "KILNHOUSE" wordmark, centred links (Beers, Dive in, Flavour, Shop), and
a "Cart" pill with a round count badge. The background warms toward the accent on the right with
a gradient hairline border. An active-link pill slides and stretches between links (0.7s
expo.out). The current link is the last section whose top is above 45% of the viewport (measure
section tops on refresh only; check once per frame). The cart badge pops (scale 1.6 → 1, elastic)
when the count changes. Over the dark sections the pill turns to smoked glass.

Phone: hide the links, show a round burger that morphs to an X. The menu is a full-screen ink
overlay revealed by a downward clip-path wipe, with huge numbered items that stagger up. Stop
smooth scroll while it's open. Make sure the nav never overflows the screen width.

Toast: an ink pill under the nav with an accent dot; slides down and fades in, hides after 2.2s.
```

## 7. Hero: the six-beer slider

```text
Build the hero (100svh). The can floats centre-stage, tilted. Behind it, the beer's name is huge
in Sedgwick Ave Display, near-black, rotated -7°, fitted to 76% of the width (88% on phones),
with a dry-brush look (SVG turbulence + displacement filter). Under the name: a paint splash of
four rough brush swipes in the beer's accent tones rising left to right, plus about 64 spatter
droplets. The backdrop is the beer's colour washed into white: a bright glow behind the can,
colour pooling in from the corners, two slowly drifting colour lights, grain.

Controls: round frosted arrow buttons left and right; bottom-left a number chip "01", the style
in italic serif, a one-line blurb and "6.5% ABV · 62 IBU · 500 ml"; bottom-centre pager dots
(active dot stretches to a pill) and "01 / 06"; bottom-right the price and an "ADD TO CART +"
pill. All in the current beer's colour.

Switching (arrows, dots, keyboard, horizontal swipe/drag over 50px, sideways trackpad scroll;
only while the hero is on screen):
- Names live on one horizontal track, one screen-width apart. Tween a fractional slide position
  by whole steps (0.95s + 0.15s per extra step, power3.inOut) so it loops forever. Only render
  names within 1.2 positions of the current one.
- While sliding, names stretch horizontally with speed and spring back. On desktop Chrome/Firefox
  only, add a horizontal motion blur; skip it on Safari and touch devices.
- The new beer's swipes wipe on left to right (clip-path, 0.7s), droplets pop in (Web Animations
  API, scale with overshoot), then the letters wipe on.
- The old can drops out of the bottom, spinning away toward the side it leaves; the new can rises
  in from the other side (outgoing 0.7s power3.in, incoming 1.15s power4.out after 0.3s).
- Cross-fade two backdrop layers (this beer / next beer) by OPACITY only.
- Copy slides in from the side the new beer comes from, staggered.
After the preloader: cans rise in (2.4s), the first name paints, arrows and info stagger in.
On scroll away, controls rise and fade, the name sinks, grows and fades.

Phones: name at 31% height (fully readable above the can), arrows at mid-height, pager at the top,
info and buy row at the bottom, no blurb. Everything fits in one screen.
```

## 8. Garnish characters with faces (hero)

```text
Float nine 3D ingredient pieces around the hero can, in can-height units: two large fruit slots
(one left-high, one right-low), three small slots for the second ingredient (a hop if there is
one), and four scanned leaves. Use real CC/CC0 3D scans (GLB) for the ingredients (hop cone,
grapefruit, lime, lemon, mango, barley, coffee bean, chocolate, granola, raspberry, mangosteen
for kokum, pink halite for salt, leaf).

When the beer changes, the old set is blown up and out the opposite way (0.75s, spinning,
shrinking) and the new set is blown in from the side the new beer comes from, each piece with
its own delay, an easeOutBack scale and a 4-radian whirl. At rest they bob, tumble slowly and
parallax with the mouse by depth. On scroll away they spread outward and fade.

The low-right fruit is a CHARACTER: give it a cartoon face made of flat camera-facing shapes
(googly eyes with pupils that chase the cursor, arched brows, a wide smile with a pink tongue,
blush cheeks). It blinks every 2.2–4.8s and gasps now and then. 1.6s after landing, and every 9s,
it "breathes" the beer's flavour across the can: Ember breathes fire (flame teardrops and
lightning), Tide frost (snowflakes, shiver), Nightjar steam puffs and gold stars, Golden Hour
sunshine sparkles, Haze juice drops and hearts, Kokum sour pink bubbles and bolts. Cheeks swell
and blush while it breathes. Draw the breath stream over the can.

Build each beer's kit (models + face) once and reuse it. After the page opens, prepare and
GPU-compile one beer's kit per idle callback, so the first swipe to any beer only shows meshes
that already exist. Keep it light on phones (fewer, smaller pieces) and never cover the text.
```

## 9. Section 01: Dive in

```text
A 300vh pinned stage. Behind the can: giant "DIVE" (accent, ink-textured mask) over "in." in
Fraunces italic. Top-left a "(01) Dive in" tag. A bottom hint "keep going, it's rising" with a
dripping line.

As you scroll, the chosen beer rises up the screen and swallows the type and then the can. Build
it with two full-screen shader sheets: one far behind the can (nearly opaque) and one between can
and camera (a thin tint that turns opaque where the foam head passes), so the can ends up INSIDE
the beer. The surface is three sine ripples with a creamy foam head band (noise-ragged edges,
bubble cells). The body has a warm glow under the surface, slanted light shafts, caustics, haze
specks, and darkens toward black as you go deeper. Add ~320 bubble sprites (170 on phones) with
a depth-of-field look, rising faster when you scroll fast.

The can turns and drifts right while sinking. Underwater, the copy fades in on the left:
"unfiltered · unpasteurised · alive —", "Tank to fridge / in days, not months", and a short
paragraph that names the beer.
```

## 10. Section 02: Read the can

```text
A 320vh pinned stage in the dark. The house lights go down (fade the ambient, key and fill;
bring up two orange rim lights; fade the environment to 20%). A near-black backdrop with a warm
orange glow behind the can and a horizontal light beam.

The can is huge, on the right, its BACK turned to us. In the label shader, the whole label drops
to 12% brightness and a narrow band of warm light travels down the printed back panel: header,
then the description line by line, then the spec table. The can rises through the light so the
band stays at a fixed height on screen.

On the left, the same description is "read" word by word in sync: every word starts as a faint
outline and fills left to right with warm light; the current word glows hot orange; a scan line
with a comet head runs along the line being read. Marked phrases get special treatment in turn:
a highlighter band, a pen double-underline, a pen ring. Each completes with a small superscript
number. A "turn it around" header with a rotating arrow icon, a fuse progress bar, a rolling
odometer "13 / 29 words read" and a brewer's-note area that shows each phrase's note as it is
read complete the section.

Measure word positions with offsets only when something changed (ResizeObserver / fonts), never
every frame. Phones: copy at the bottom over a dark gradient, smaller text.
```

## 11. Section 03: Flavour

```text
A 240vh pinned stage. Behind the can: giant "FLAVOUR", ink-textured, characters rising from thin
to black weight; while pinned it drifts left and widens.

Three ink splats (procedural blobs with spikes and flung drops) burst in one by one, each in a
tasting note's colour with the note's title and text (dark or light text by luminance). Top-right:
"Tastes like" + a sentence built from the notes + "pour at N°C →". Bottom-centre: a "WIND SPEED
44.5 HOPS / SEC" gauge (the unit comes from the lead ingredient) driven by the storm's wind.

In 3D: the beer's ingredients burst out of the can. Use instanced meshes: a tight orbit hugging
the can plus a wide storm on a flattened vortex with an updraft that wraps bottom to top without
popping. The wind is 1 + min(2.6, |scroll speed| / 650): scrolling fast makes it gust. Pieces
tumble on their own axes. Mount all six beers' instances at the start and show only the active
one, so switching beers compiles nothing. Fewer pieces on phones; hide the aside and gauge there.
```

## 12. Section 04: Served ice cold

```text
A 230vh pinned stage. The room turns cold from the can outward: a full-screen icy blue backdrop
revealed by a circular clip that grows from the centre. Frosted crystal edges and a drifting
haze.

Behind the can: a two-row marquee of giant mixed-style type, "CRACK ✦ POUR ✦ repeat ✦" (accent)
and "ICE cold ✦ EMBER ✦" (outlined), rows sliding in opposite directions with scroll. A huge
temperature counts down from 24 to the beer's serving temperature. Copy bottom-right:
"Cold-conditioned. Never rushed." plus a short paragraph.

In 3D: condensation forms on the can. Generate the maps in a Web Worker (seeded, so every run
looks the same): wrapping mist, hundreds to thousands of beads in four size passes (big ones
sag), each clearing a dry halo, and nine runners that slid down leaving clean channels and trail
beads. Output a normal map, a refraction/coverage map and a mist map. In the label shader, print
under a bead is refracted and magnified, wet print deepens, mist pales and roughens it, and bead
walls darken with a caustic on the lower edge. Add a droplet-sheen shell slightly larger than
the label that only adds sharp glints where beads are. Add floating bubbles and a fizz burst
from the lid.
```

## 13. Section 05: The perfect pour

```text
A 320vh pinned stage in a warm taproom: an accent-tinted warm wall, a key-light pool behind the
glass, slanting window-light stripes, drifting bokeh bar lights, and a polished wood counter that
slides up from below. Behind: a giant outlined "POUR" whose width axis grows with the fill.

Left copy: "Pour it like / you mean it" and three steps that light up in turn: "Tilt the glass to
45°", "Pour hard down the side", "Straighten up for the head". Right: a vertical fill meter in the
beer's colour, "FILL 94%", "HEAD 1.4 cm", and a hand note ("ember pours bright gold").

In 3D: a pint glass (lathe profile with a thick base, a bulge and a rolled rim) rises in. The
canvas is transparent over CSS, so there's nothing to refract: make the glass reflection-only
and premultiplied (black body, alpha from fresnel and reflection brightness). The can tips over
the rim and locks so its lip sits just above the glass, then pours:
- the stream is a tube deformed in the vertex shader along a ballistic arc from the lip to the
  liquid surface, necking down as it speeds up, with travelling ripples and a twist; its front
  falls in at the start and its tail drops in at the end;
- the liquid is a lathe body clipped by a rising plane; fill and head follow smoothstep curves;
- the head is a foam cylinder with a domed top and a painted bubble texture (colour + bump);
- carbonation strings rise from nucleation sites; the glass beads with condensation below the
  liquid line; a coloured light pool spreads on the counter as it fills.
Scroll back and it all un-pours smoothly.
```

## 14. Section 06: The line-up (range cards)

```text
Heading: "(06) The range", giant "THE line-up" ("line-up" in italic serif), "Six cans. One brewery.
Zero filler." Six tall 2:3 product cards in a row, each in the beer's colour (radial gradient,
dashed inner frame) with the name at the top, a reserved can box in the middle, and the price and
a round "+" at the bottom.

The 3D cans land INTO the cards: the DOM measures each card's can box, and the canvas draws each
can standing in its box (the cards sit under the canvas). The active can lands first, the others
staggered. A peeking ingredient character (with a face) slides out from behind each can a beat
later.

Hover (desktop): card lifts with a cursor sheen, the name widens, the can lifts and wobbles, the
peek slides further out. Tap/Enter opens a card: a white flash and two shock rings from the tap
point, a glare sweep, a spinning conic rim, a punch scale, a 3D flip to the back (ABV, IBU,
Serve, note chips, "Add · ₹250"), the other cards dim, the can spins a full turn with an
ingredient burst, and the face breathes. Closes on tap, Escape, or scrolling away. "+" flies a
can to the cart without opening the card.

Phone: the whole range is one screen: heading plus a 2×3 grid, each card with the can on the left
INSIDE the card and the details on the right, no text spilling outside, the peek character in the
card margin and never covering text.
```

## 15. Six-pack builder

```text
A dark rounded panel: "can't pick one?" / "BUILD YOUR [6] PACK & SAVE 12%" with a spinning
"ANY SIX ✦ ANY MIX ✦" stamp. Left: six beer tiles (name, style, a coloured card with a 3D can, a
"× N" badge, a "+"). Right: a kraft cardboard carrier "THE KILNHOUSE SIX" in 3D, chips "One of
each", "Surprise me", "Empty it", and a big bar button with progress pips and a price.

Use a second transparent canvas over this section (mounted lazily in idle time, rendering only
while visible) with an orthographic-like camera so world units map to the section's CSS pixels.
Build the carrier procedurally: base, a front panel with a scalloped top printed with a
kraft-fibre texture, the headline and beer-colour dots, a handle board with a hand hole,
dividers, soft shadows.

Interactions: tap a tile (or drag a can, mouse only) and the can arcs over and drops into the next
free cell with a spin and a bounce. Tap a packed can to take it out (it rises, half-turns,
shrinks). A seventh can shakes the carrier and jiggles the button. The button reads "Pick 6 cans"
→ "Pick N more" → "Add the six-pack →" → "Packed! In your cart ✓". Price: 12% off, rounded up to
end in 9 (one of each: ₹1,360 → ₹1,199). Checkout: the carrier hops, the cans lift out and fly to
the cart one by one, the count ticks up per can, then a toast.

Phone: everything in one screen: a two-line heading, the carrier taking the leftover height, all six
tiles in one row.
```

## 16. Fly-to-cart

```text
Whenever something is added, fly a small 2D can token from the source to the cart badge. The
token wears the real painted label: sample the label texture's front with an arcsine mapping so
it foreshortens like a cylinder, add a shading strip and aluminium rims. Path: a quadratic Bézier
lifted above the higher endpoint, slight rotation, shrinking toward the badge size (0.85s,
power2.in). On landing, count the item, pop the badge and squash the cart pill. Re-read positions
at take-off in case the page scrolled. With reduced motion, just add.
```

## 17. Footer

```text
An ink footer with an accent glow and a 3px rainbow stripe of the six beer colours on top. Left:
"fresh drops, first" / "Get on the [can list]" with an email field and a "JOIN →" pill (client
side only: success message + toast). Right: Taproom (address + "Get directions ↗"), Hours with a
live open/closed status in Asia/Kolkata time, Follow links.

A giant "KILNHOUSE" wordmark fitted to the width, letters rising out of a mask on scroll; on
desktop, letters near the cursor swell wider, lift and light up in beer colours. A round "BACK TO
THE TOP ✦" sticker with spinning text. A legal row with a collapsible Credits list for every 3D
model, and "Please drink responsibly."
```

## 18. Performance pass (do this before you ship)

```text
Make the whole site fast and smooth on a mid-range phone and a laptop with integrated graphics,
without lowering quality. Profile with Chrome's Performance panel (also with 4× CPU throttle) and
Safari. Then:

Preloader:
- Request the 3D chunk the moment the app module loads. Inject low-priority preload links for the
  GLBs and baked images from the HTML head, but NOT on Safari/WebKit (it downloads them twice).
- While the gate is up, tick the scene at ~4 fps and skip the GPU draw.
- Warm up behind the gate: compile every material with compileAsync (visible ones first, ~10ms
  batches), pre-compile the environment's PMREM shaders, upload textures one big one per frame
  AFTER the programs link, then draw every mesh once off-screen so geometry is uploaded. Never
  hold the gate more than ~2.5s for this.
- Step the logo animation by wall-clock time so a busy frame doesn't slow it down.
- Turn off three.js shader error checks in production.

Hero:
- Bake the SVG-filtered brush names and swipes into transparent WebP images (Safari runs SVG
  filters on the CPU every frame) and swap them in once decoded; keep the SVG as fallback.
- Cross-fade backdrops by opacity, never transition inherited custom properties on :root, set
  per-frame variables only on small subtrees, never read layout (innerWidth etc.) inside a frame.
- Pool and pre-compile garnish kits. Let off-screen sections update via useDeferredValue.

Everywhere: stop the render loop when the 3D layer can't be seen, use instancing and points,
limit particles on phones, use adaptive pixel ratio, and cache static assets with long
Cache-Control plus versioned URLs.
Measure before and after each change and report the numbers.
```

## 19. Mobile pass

```text
Go through every section at 390×844, 360×740 and a short 16:9 phone. Each section must fit one
screen with no horizontal overflow and no text overlapping the can or spilling out of cards. Use
the mobile pose set for the can. Reduce particles and texture sizes. Swipe changes beers in the
hero. Drag interactions become taps. Check iPhone Safari specifically (URL bar resizes, 100svh,
safe areas, no SVG filters animating).
```

## 20. Asset bakers and deploy

```text
Add small Node scripts (Playwright) that:
1. render each ingredient scan once, off-screen, to a 480px transparent WebP for the label badges;
2. screenshot each beer's brushed hero name and swipes at 2× from the running site into WebP at
   full and half size (served with srcset).
Version the outputs with a number in the URL and bump it when they change.

Configure Next.js for static export, add a Cloudflare _headers file (immutable for hashed chunks,
7 days for models, labels and hero images), and deploy the out/ folder as static assets.
```

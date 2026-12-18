# How we made Kilnhouse

Kilnhouse is a one-page site for a fictional Bengaluru craft brewery with six canned beers. The idea in one sentence: **one can, one scroll, one story.** The can on the first screen is the same can that dives into beer, gets read under a spotlight, frosts over, pours itself into a glass and lands on its product card. Nothing jumps between scenes; it is one continuous flight.

This document walks through how it was put together. There is no source code here. For the mechanics, see pseudocode.md; to rebuild it with an AI agent, see prompt.md.

---

## 1. The stack

| Layer | Tool |
|---|---|
| Framework | Next.js (App Router), static export to plain files |
| UI | React, TypeScript |
| 3D | three.js through @react-three/fiber and @react-three/drei |
| Motion | GSAP + ScrollTrigger (one scrubbed timeline), Web Animations API for small one-off pops |
| Scroll | Lenis (smooth wheel; native momentum on touch) |
| State | zustand (active beer, cart, preloader flags) |
| Hosting | Cloudflare (static assets) |
| Asset tooling | gltf-transform + meshoptimizer for models, Playwright for baking images |

There is no backend. The newsletter form and the cart are client-side only.

---

## 2. The core architecture

### One canvas for the whole page
There is exactly **one** fixed, transparent, full-screen WebGL canvas. It draws every can, fruit, glass, drop of beer and bubble on the page. The DOM sections are layered around it:

1. fixed backdrops (colour rooms: hero sheets, cold room, taproom, dark spotlight room)
2. **back panels**: giant type that sits *behind* the can
3. **the WebGL canvas**
4. **front panels**: copy and buttons that sit *in front* of the can
5. nav, flying cart tokens, toast, film grain, preloader

Each scroll section is a tall "stage" (240–320vh) containing a sticky, viewport-tall back panel and front panel. While you scroll through a stage, both stay pinned, and the 3D can performs between them.

### The rig and the director
The can's pose and every effect's progress live in one plain object, the **rig**: position and scale in viewport units, three rotations, and 0-to-1 values for intro, story, dive, deep, spot, read, burst, orbit, frost, fizz, glass, lock, pour and range.

The **director** is a single paused GSAP timeline whose time unit is *document pixels*. It measures where each section starts and how long it stays pinned, then places tweens on the rig at those positions. One ScrollTrigger scrubs it directly from the top of the page to the bottom.

The render loop reads the rig every frame and **damps** toward it. That gives smoothness for free, keeps the scroll mapping exact, and because poses are fractions of the viewport, the whole choreography is responsive. There are three pose sets: desktop, phone, and short phone.

### State that doesn't re-render the page
The active beer changes the whole page's colour. That colour is set as two CSS custom properties from a store *subscription*, not by re-rendering the React root. Sections that are off-screen read the active beer through a deferred value, so they update after the swipe animation's first frames, not during them.

---

## 3. Design system

- **Colours:** cream paper #f2ece1, ink #16120e, and an accent + deep pair that follows the selected beer (Ember red, Tide blue, Nightjar gold, Golden Hour yellow, Haze orange, Kokum purple).
- **Type:** Anybody for all giant type. Its width and weight axes are animated, so letters rise in from extra-wide to normal and stretch out when you scroll fast. Fraunces italic for hand-written-feeling accents. Inter Tight for body text. Fredoka for the logo. Sedgwick Ave Display for the brushed hero names. Big Shoulders and Instrument Serif only on the painted can labels.
- **Texture:** an ink-texture mask on giant type, a film-grain overlay (hidden on phones), and screen-print offsets on the labels.
- **Motion language:** a strong ease-out (cubic-bezier(0.16, 1, 0.3, 1)), characters rising from masks, elastic pops for anything that is "fun" (cart badge, logo letters), and expo in-outs for big moves.

---

## 4. Section by section

### Preloader and the living logo
The preloader is a cream screen with a cartoon can logo, a percentage and a status line. The logo is SVG, and it's alive: liquid inside it is a damped spring that stays level when the can tilts and sloshes when kicked. Bubbles rise in it.

While the 3D scene loads, the can builds itself: outline draws, band and lid pop on, colour pours in, and the beer level follows the load. When everything is ready, the finale plays. The tab cracks open with a fizz burst, a twin can swings in for a **clink** (starburst, flung droplets, status reads "Cheers!"), and the two merge into one. Then the gate wipes upward and the very same logo element flies into the nav.

### Hero: one can, six beers
The hero is a flavour slider. Each beer has a huge brushed name behind the can, a paint swipe in its colours with spatter, and a backdrop washed in its colour. Switching beers is a choreographed hand-off:
- the old can drops out the bottom with a roll;
- the new one rises in from the side;
- the names slide on an endless track, stretching with speed (plus a motion blur on desktop);
- the new swipes and letters paint on;
- the copy slides in from the side the beer came from;
- the garnish fruit is blown out and the new set blown in.

One fruit in each set is a **character** with googly eyes that follow your cursor. Every few seconds it "breathes" its beer's flavour across the can: fire for the IPA, frost for the lager, steam for the stout, sunshine sparkles for the pilsner, juice for the NEIPA, sour bubbles for the kokum sour.

### 01 Dive in
The beer rises up the screen, swallows the word "DIVE", then the can. It is built from two full-screen shader sheets, one behind the can and one in front of it, so the can genuinely sits inside the liquid. They have a foam head on a rippling surface, light shafts, caustics and floating haze. Hundreds of bubbles use a depth-of-field look and rise faster when you scroll fast. It gets darker the deeper you go.

### 02 Read the can
The lights go down. The can, huge and turned around, is read like a page: a narrow band of warm light travels down its printed back label in the shader. On the left, the same text is read word by word in sync. Words fill with light, the current word glows hot, and a scan line runs along. Key phrases get a highlighter band, a pen underline or a pen ring, and their brewer's notes appear one by one. A rolling counter shows how many words you've read.

### 03 Flavour
"FLAVOUR" fills the screen behind the can, three ink splats burst in with the tasting notes, and the ingredients explode out of the can into an orbit and a wide storm. The storm's wind is driven by your scroll speed, and a gauge shows it as "WIND SPEED 44.5 HOPS / SEC".

### 04 Served ice cold
A cold room grows outward from the can as a circle. A two-row marquee ("CRACK ✦ POUR ✦ repeat", "ICE cold ✦ EMBER") slides in opposite directions, and the temperature counts down to the serving temperature. Condensation forms on the can with real-looking beads: refraction under each drop, wet darker print, dry halos around beads, and runners that slid down and left channels. Bubbles drift and fizz bursts from the lid.

### 05 The perfect pour
A warm taproom with bar-light bokeh and a wood counter. A pint glass rises; the can tips over the rim and pours. The stream is a single tube bent in the vertex shader along a real ballistic arc. The liquid rises with a forming head, carbonation strings and condensation on the glass, while the copy walks through the three steps of a good pour and a meter reads the fill and head height. Scroll back and it un-pours.

### 06 The line-up
The six cans land *into* six product cards (the 3D cans stand in boxes the DOM measures). A fruit character peeks out from behind each can. Tapping a card fires a flash and shock rings. The card flips to its stats, and the can spins with an ingredient burst. "+" flies a can into the cart.

### Six-pack builder
A procedural kraft carrier, "THE KILNHOUSE SIX", sits in its own lazily-mounted canvas. Tap or drag cans and they arc into the cells. A seventh can shakes the carrier. The price is 12% off, rounded to end in 9. At checkout the carrier hops and the cans fly to the cart one by one.

### Footer
A giant "KILNHOUSE" whose letters swell and light up near the cursor. Below it: an email form, taproom hours with a live open/closed status in Bengaluru time, a back-to-top sticker, and a credits list for every 3D model.

---

## 5. Assets

- **The can:** a CC BY can model, cleaned up with gltf-transform: one can isolated, branding stripped, the label wall stretched to 500 ml proportions without touching the lid, then split into label, shoulder and metal meshes.
- **Ingredients:** 3D scans from Sketchfab and Poly Haven. A script downloads them and converts the materials. It then keeps the wanted parts, welds, simplifies with meshoptimizer to 3.5k–9k triangles, and re-encodes the textures to WebP. Each ends up roughly 60–510 KB.
- **Labels:** painted at runtime on a 2048×1316 canvas: motif, badge, name with a screen-print shadow, grain, and a full printed back panel.
- **Baked images:** two Playwright scripts. One renders each ingredient scan once into a small transparent WebP for the label badges. The other screenshots each brushed hero name and paint swipe into WebP at two sizes. Both use a version number in the URL so caches update when they change.

---

## 6. Making it fast (the hardest part)

A page like this can look great on a desktop GPU and fall apart on a phone. Most of the work after the first version was performance, measured each time in Chrome's Performance panel, with 4× CPU throttling, and in Safari's engine.

### Problems we hit and what fixed them

| Symptom | Cause | Fix | Result |
|---|---|---|---|
| Hero swipe stuttered on iPhone | Safari runs SVG turbulence/displacement filters on the CPU, again every frame as the names move | Baked the brushed names and swipes into WebP images, swapped in once decoded | Swipe frame cost in WebKit: about 160 ms → 45 ms |
| Hero swipe lagged on laptops | A transition on an inherited colour variable on `:root` restyled the whole document every frame | Animated the colour only on the nav and logo; cross-faded two backdrop layers by opacity | Swipe frames at 4× throttle: about 85 ms → 30 ms |
| More swipe jank | Per-frame CSS variables set on an ancestor of hundreds of SVG droplets | Set variables only on the small subtree that needs them | Style recalcs shrank to a handful of elements |
| Hidden layout flushes | Reading `window.innerWidth` inside animation frames | Cached viewport values, updated on resize only | No forced layouts in frames |
| First swipe to a beer hitched | Garnish models and faces built (and their shaders compiled) on demand | Pooled kits per beer, built and GPU-compiled in idle time after the page opens | Switching only shows existing meshes |
| Every model downloaded twice | The preload cache key didn't match the loader's key; Safari ignores preloads for later fetches | Matched the keys; skipped head preloads on WebKit | One download per file in Chrome and Safari |
| Preloader animation stalled | The logo was tweened on the main thread while the 3D scene compiled | Stepped the logo by wall-clock time; lowered the scene to 4 fps behind the gate; skipped drawing | The animation keeps its pace |
| Laptop preloader long frames (161/120/64 ms) | A synchronous environment-map prefilter and texture uploads queued behind shader linking | Pre-compiled the prefilter shaders asynchronously; uploaded big textures one per frame after linking | Remaining long frames about 55–80 ms, mostly one-time 3D context creation |
| Preloader took about 10 s on a phone | Everything serial | Early chunk request, head preloads, warm-up budget cap (never hold the gate more than about 2.5 s for it) | About 5.5 s |

### Rules we ended up following
1. **One canvas, one timeline, one rig.** Fewer moving systems means fewer things fighting for the frame.
2. **Never read layout in a frame.** Cache scroll and viewport values; measure on resize only.
3. **Animate on the compositor when you can:** opacity and transform, not filters or inherited custom properties.
4. **Do expensive work while nobody's looking.** Compile shaders and upload textures behind the preloader, and build kits in idle callbacks, but cap the wait.
5. **Mount everything once and toggle visibility.** Switching a beer should never compile anything.
6. **Bake what doesn't change.** Ingredient photos and brushed names are images, not live filters.
7. **Phones get less, not worse:** fewer particles, smaller textures, a lower pixel ratio floor, native scroll momentum.
8. **Stop rendering what can't be seen:** the scene sleeps past the line-up; the six-pack canvas renders only while visible.

---

## 7. Mobile

Every section is designed to fit one phone screen without overflow:
- The hero name sits high enough to read above the can, and swiping changes beers.
- The range becomes a 2×3 grid with each can *inside* its card and its peeking character in the margin.
- The six-pack builder compresses into one screen.
- The nav collapses to a burger with a full-screen menu.
- Drag interactions become taps.
- The 3D layer uses a separate pose set, smaller label and condensation textures, and fewer particles.

---

## 8. Shipping

`next build` exports a static site. A `_headers` file gives hashed chunks a one-year immutable cache and models, labels and hero images seven days. The `out` folder is deployed to Cloudflare as static assets.

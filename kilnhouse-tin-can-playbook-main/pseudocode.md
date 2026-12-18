# Pseudocode: the core mechanics

Language-agnostic pseudocode for the systems behind Kilnhouse. It is written to explain the logic; it is not taken from, and is not, the site's source code.

Conventions: `clamp01(x)` limits x to 0..1. `lerp(a, b, t)` = a + (b − a)·t. `smoothstep(e0, e1, x)` is the usual S-curve. `damp(current, target, rate, dt)` moves current toward target by a factor of 1 − e^(−rate·dt). `vh` is one viewport height in pixels.

## Contents
1. Smooth scroll and the cached view
2. The rig
3. Scroll director
4. Can pose every frame
5. Velocity skew and stretch for giant type
6. Preloader: counter, logo build, finale, gate
7. Logo liquid simulation
8. Hero slider
9. Garnish blow-in / blow-out
10. Character face and breath
11. Dive tide
12. Read the can
13. Ingredient storm and wind
14. Condensation map generation
15. The pour
16. Range line-up
17. Six-pack builder
18. Fly-to-cart
19. Warm-up behind the preloader
20. Adaptive pixel ratio and sleeping
21. Small helpers

---

## 1. Smooth scroll and the cached view

```text
VIEW = { y: 0, height: 0 }

ON START:
    smooth = SmoothScroll(lerp 0.085, wheelMultiplier 0.95, smoothTouch OFF)
    TICKER.addFirst( time -> smooth.raf(time) )       # runs before anything reads scroll
    TICKER.lagSmoothing(OFF)
    smooth.onScroll( y -> VIEW.y = y ; ScrollTriggers.update() )
    ON RESIZE: VIEW.height = probeElement.height      # a hidden 100vh element (stable on phones)
    smooth.stop()                                     # locked until the preloader opens

RULE: every per-frame function reads VIEW, never the window's scroll/size values.
```

## 2. The rig

```text
RIG = {
    pose:      x, y, s, rx, ry, rz          # x, y = fraction of viewport from centre; s = can height / viewport height
    progress:  intro, story, range, bubbles, dive, deep, spot, read,
               burst, pop, orbit, frost, fizz, glass, lock, pour       # all 0..1
    pour:      gx, gy, gs                    # glass centre and height (viewport units)
    readY                                   # screen height where the reading light is held
    vel                                     # smoothed scroll velocity, px/s
    rangeTop, rangeEnd                      # document px of the line-up stage
    pointerX, pointerY                      # -1..1
}
GSAP writes RIG. The render loop reads RIG. Nothing else talks to the 3D scene.
```

## 3. Scroll director

```text
FUNCTION buildDirector():
    kill old timeline
    P = choosePoseSet()       # DESKTOP | MOBILE | MOBILE_SHORT (phone with height/width < 1.95)
    K, Rd, T, C, Po, R = top (in document px) of: dive, read, tasting, chill, pour, range
    pin(section) = section.height - vh

    tl = new paused timeline          # 1 unit of time = 1 document pixel
    AT 0:          set all progress to 0, pose = P.dive.from

    # hero -> solo flight
    AT 0 OVER K:                       story 0 -> 1 (linear)

    # dive
    AT K - 0.3vh OVER 0.3vh + 0.4*pin(dive):   dive 0 -> 1
    AT K + 0.12*pin OVER 0.85*pin:             pose -> P.dive.to       (ease inOut)
    AT K + 0.62*pin OVER 0.38*pin + 0.1vh:     deep 0 -> 1             (ease in)

    # read
    AT Rd - vh OVER vh:                pose -> P.read.from
    AT Rd - vh OVER 0.9vh:             spot 0 -> 1 ; fade in dark backdrop
    AT Rd OVER 0.9*pin(read):          read 0 -> 1 (linear)
    AT Rd OVER pin(read):              pose -> P.read.to
    AT T - vh OVER 0.85vh:             spot 1 -> 0 ; fade out dark backdrop

    # tasting
    AT T - vh OVER vh:                 pose -> P.tasting.from
    AT T - 0.55vh OVER 0.8vh:          burst 0 -> 1 (ease out)
    AT T OVER pin(tasting):            pose -> P.tasting.to ; orbit 0 -> 1
    AT C - vh OVER 0.6vh:              burst 1 -> 0 (ease in)

    # chill
    AT C - 0.9vh OVER 0.85vh:          cold backdrop clip circle 0% -> 75%
    AT C - 0.8vh OVER 0.6vh:           chill copy opacity 0 -> 1
    AT C - 0.5vh OVER 0.9vh:           frost 0 -> 1
    AT C OVER 0.55*pin(chill):         fizz 0 -> 1
    AT C OVER pin(chill):              pose -> P.chill.to ; bubbles 0 -> 1

    # pour
    AT Po - vh OVER vh:                pose -> P.pour.from
    AT Po - 0.95vh OVER 0.9vh:         fade in taproom ; slide counter up
    AT Po OVER 0.8vh:                  glass 0 -> 1 (ease out)
    AT Po OVER 0.9vh:                  lock 0 -> 1
    AT Po OVER 0.92*pin(pour):         pour 0 -> 1 ; pose.rz -> P.pour.to.rz (linear)

    # range
    AT R - vh OVER vh:                 range 0 -> 1 ; lock, glass, frost, bubbles -> 0
                                       shrink cold circle ; fade taproom ; fade pour copy

    pad timeline to maxScroll
    ScrollTrigger(start 0, end maxScroll, scrub DIRECT, animation tl)

CALL buildDirector() after fonts load, and on resize (debounced 180 ms),
ignoring height-only resizes on touch devices.
```

## 4. Can pose every frame

```text
EVERY FRAME (dt):
    worldW, worldH = visible size of the plane z = 0 for the camera
    FOR EACH can i:
        heroPose  = heroSliderPose(i)                       # see §8
        storyPose = (i == active) ? RIG.pose : blownPast(heroPose)
        rangePose = cardBoxPose(i)                           # see §16

        target = lerp(heroPose, storyPose, ease(RIG.story))
        target = lerp(target, rangePose, rangeEase(i))

        IF i == active AND RIG.spot > 0:                     # read: keep the lit row at a fixed screen height
            target.y = RIG.readY - (wallBottom + wallSpan * litRow) * target.s
        IF i == active AND RIG.lock > 0:                     # pour: put the lip just above the glass rim
            target.x, target.y = solveLipOverRim(target.rz, RIG.gx, RIG.gy, RIG.gs)

        lean = clamp(RIG.vel * 0.00032, -0.55, 0.55) * (1 - RIG.lock) * (1 - 0.8 * RIG.spot)
        target.ry += lean ; target.rx += lean * 0.22 ; target.rz -= lean * 0.14
        target += pointerParallax * (1 - 0.7 * RIG.story) * (1 - RIG.range) * (1 - RIG.lock)

        IF visibility(i) < 0.04: snap can to target           # never streak across the screen
        ELSE: can = damp(can, target, 7, dt)
        place mesh at (can.x * worldW, can.y * worldH), scale = can.s * worldH / CAN_HEIGHT
```

## 5. Velocity skew and stretch for giant type

```text
EVERY TICK (dt):
    v = (VIEW.y - lastY) / dt ; lastY = VIEW.y
    RIG.vel = damp(RIG.vel, v, 10, dt) ; IF |RIG.vel| < 0.5: RIG.vel = 0
    targetSkew = clamp(RIG.vel * -0.0016, -2.5, 2.5)
    skew = damp(skew, targetSkew, 8, dt)
    IF skew changed noticeably:
        stretch = min(46, |skew| * 18)
        FOR EACH tagged element currently near the viewport (IntersectionObserver, 25% margin):
            set --vskew = skew deg ; set --vst = stretch     # width axis = base + reveal + cursor + vst
    every 120 ticks: observe any newly rendered tagged elements
```

## 6. Preloader

```text
COUNTER:
    tween shown% 0 -> 86 over 2.2 s (ease out)          # write text directly to the DOM
    WHEN store.ready:
        kill counter tween ; tween shown% -> 100 over 0.35 s ; then full = true ; pop (scale 1.25)

BUILD TIMELINE (stepped by wall-clock time, max step 0.25 s; 2.5x speed once full):
    0.20  outline draws on (1 s)
    0.45  bottom band scales in (back.out)
    0.60  lid scales in
    0.82  colour fades in
    0.90  brand colour pours down ; wave amplitude 14 -> 5
    1.15  outline fades
    liquid target level = lerp(EMPTY, FULL, loadFraction)   # after build time 0.8

FINALE starts WHEN fonts ready AND build done AND full AND |liquid - FULL| < 10:
    speed = sessionSeenIntro ? 2.2 : 1.6               # stepped by wall-clock time
    0.00  tab drops in, bounces
    0.50  tab opens to 24°
    0.53  CRACK: 12 fizz bubbles, liquid kick, both cans squash
    1.00  wind-up: cans apart, tilt back
    1.42  swing in
    1.66  CLINK: "cheers" status, starburst (10 rays) + 6 droplets, kick, squash ; bounce off
    2.16  settle
    2.40  merge: separation -> 0, twin colours blend into brand colours
    3.12  merged: kick, fizz, squash, shine sweep
    3.15  logoDone = true ; after 80 ms open the gate
    3.20  "Kiln" letters fall in (elastic), 3.45 "house" letters bob up

OPEN GATE:
    entered = true ; start smooth scroll
    gate clip-path bottom inset 0% -> 100% (0.95 s, expo.inOut) ; then remove gate
    logo flies gate slot -> nav slot (1.5 s, expo.inOut):
        pos, scale = lerp(gateSlot, navSlot, t)
        extra spin = 12° * sin(PI * t) ; arc lift = 40 px * sin(PI * t)
        nav wordmark reveals out of the docked can (opacity, clip, 14 px slide)
```

## 7. Logo liquid simulation

```text
EVERY FRAME (dt):
    targetSlope = tan(-canRotation) + clamp(RIG.vel * -0.00006, -0.22, 0.22)
    slopeVel += (targetSlope - slope) * 70 * dt - slopeVel * 6 * dt        # damped spring
    slope    += slopeVel * dt
    kick     *= exp(-2.2 * dt)
    amp = baseAmp + kick + min(9, |slopeVel| * 12)
    level = damp(level, targetLevel, 5, dt)
    surfaceA(x) = level + slope * x + amp * sin(x * f1 + phase * 2.3)
    surfaceB(x) = level + slope * x + amp * 0.6 * sin(x * f2 - phase * 2.3)
    redraw the two liquid paths ; move 9 bubbles up 16-38 units/s with wobble, fading near the surface
```

## 8. Hero slider

```text
STATE: slidePos (float, never wrapped), active, dir

ON next(direction):                                    # only if story < 0.05 and intro > 0.6
    steps = shortest signed distance to the new index
    tween slidePos += steps over 0.95 s + 0.15 s per extra step (power3.inOut)
    oldCan.off -> 1 over 0.7 s (power3.in), side = -dir
    newCan.off: reset to 1 on side +dir if mostly gone ; -> 0 over 1.15 s (power4.out), delay 0.3 s
    AFTER 0.42 s: paint(newBeer)
    copy elements: from x = 28px * dir, opacity 0 -> 1, stagger 0.05 s, delay 0.25 s
    garnish: blow out old set, blow in new set from side dir        # §9

FUNCTION paint(beer):
    swipes: clip-path inset(0 100% 0 0) -> inset(0 0 0 0) over 0.7 s
    droplets: Web Animations scale 0 -> 1 (450 ms, overshoot), delay 0.25 s + random
    name letters: clip-path wipe over 0.85 s, 0.18 s after the swipes

EVERY TICK (skip when idle):
    speed = |d slidePos / dt|
    FOR EACH name n: x = (n - slidePos) * screenWidth ; visible = |n - slidePos| < 1.2
    nameScaleX = 1 + min(48, speed * k) * 0.012
    IF desktop Chromium/Firefox AND not reduced motion: blur = min(36 px, speed * k2)
    i = floor(slidePos) ; f = smoothstep(0, 1, frac(slidePos))
    backdropA.colour = beer[i] ; backdropB.colour = beer[i+1] ; backdropB.opacity = f    # opacity only

heroSliderPose(i):
    base = REST pose ; off = can[i].off ; side = can[i].side
    x += side*off*0.2 ; y -= off*1.15 ; z += off*0.8 ; rx += off*0.35 ; rz += side*off*0.85
    spin += side*off*1.3*PI
    y += sin(0.9 t)*0.01 ; ry += sin(0.6 t + i)*0.32 ; y += (1 - easeOut(intro))*0.95
    visibility = clamp01((1 - off) * 25)
```

## 9. Garnish blow-in / blow-out

```text
SLOTS = 2 large fruit, 3 small (second ingredient), 4 leaves ; each has offset, size, rest rotation, delay

ON beer change:
    old set: leaving = true, leaveStart = now, leaveDir = -dir
    new set: kit = pool.get(beer) or build once ; arriving, side = dir

EVERY FRAME for each piece:
    IF arriving:
        p = clamp01((age - 0.25 - delay*0.8) / 1.0)
        scale = size * easeOutBack(p)
        offsetX = side * lerp(startOffset(1.6..2.3 can heights), 0, easeOut(p))
        spin += 4 rad * (1 - p)
    IF leaving:
        q = clamp01((now - leaveStart) / 0.75) ; q2 = q*q
        position += (leaveDir * 2.5, 1.2) * q2 ; spin += q*6 ; scale *= 1 - 0.6*q
        IF now - leaveStart > 1.4 s: return piece to pool (hide)
    ELSE (resting):
        bob = sin(t*w + phase) * 0.018 ; slow tumble ; parallax = pointer * depthWeight
    spread = 1 + 1.4 * RIG.story ; opacity *= heroPresence

IDLE PREWARM after the page opens (start after 1.2 s):
    FOR EACH beer (one per idle callback): build kit + face, compile its materials on the GPU
```

## 10. Character face and breath

```text
FACE parts: eyes (rim, white, pupil, glint), brows, smile + tongue, hidden "O" mouth, cheeks
EVERY FRAME:
    pupils = damp(pupils, pointerDirection, 0.12)
    IF now > nextBlink: blink for 0.16 s ; nextBlink = now + random(2.2, 4.8)
    every 7.2 s: quick gasp (O mouth, raised brows)
    face always faces the camera, upright on screen, just in front of the fruit

BREATH (1.6 s after landing, then every 9 s; rise 0.15 s, fall 0.5 s):
    expression = beer.expression          # squint, brow tilt, cheek swell 70-90%, blush up
    emit beer.breath particles from the mouth across the can, drawn on top:
        Ember fire | Tide frost | Nightjar steam | Golden Hour sparkle | Haze juice | Kokum sour
```

## 11. Dive tide

```text
UNIFORMS: dive, deep, time, beerColour, darkColour
backSheet  at distance 16, alpha 0.94
frontSheet at distance 3,  alpha 0.26 + rays, rising to 0.96 inside the foam band

FOR EACH pixel (screen y in -1..1, x):
    level = -0.08 + 1.22 * dive
    surface = level + 0.011 sin(6x + t) + 0.006 sin(15x - 1.3t) + 0.003 sin(33x + 2.1t)
    IF y > surface + foamThickness: transparent
    IF |y - surface| < foamThickness(wobbling, noise-ragged): foam colour with cell texture
    ELSE:
        depth = surface - y
        colour = mix(glow, beer, depth) -> mix(beer, beer*0.42, deeper)
        colour += slantedShafts(x, y, t) * (1 - depth) + caustics near surface + haze specks
        colour = mix(colour, darkColour*0.35, deep)

BUBBLES (320, 170 on phones): rise at 0.9 + min(4, |vel|/500) ; hidden above surface ;
    sprite softness grows with distance from the can's depth (depth-of-field look)
```

## 12. Read the can

```text
GIVEN: words[] (with markIndex or -1), panel line rows from the painted label

progress r = min(1, sectionProgress / 0.9)
d = clamp01((r - 0.10) / 0.76) * wordCount

FOR EACH word i:
    lit     = clamp01(d - i)                       # fill amount, left to right
    current = max(0, 1 - |d - i - 0.5| * 0.9)      # hot glow
    set --lit, --cur on the word
FOR EACH mark m: progress = average lit of its words ; draw band / underline / ring by that progress
    IF light is 0.35 word into mark m: show its note ; light its superscript when complete
scanLine: position on the current word's line (word boxes from cached offsets, re-measured only when dirty)
odometer: floor(d) shown as rolling digit strips

3D (same r):
    litRow = r < 0.1  ? lerp(top, descTop, r/0.1)
           : r < 0.86 ? lerp(descTop, descBottom, (r-0.1)/0.76)
           :            lerp(descBottom, end, (r-0.86)/0.14)
    label shader: colour *= 0.12 + band(gaussian around litRow, width 0.028) + faint spill
    lights: ambient, key *= (1 - 0.9 s) ; fill *= (1 - 0.92 s) ; rimL = 5 s ; rimR = 3.2 s ; env = 1 - 0.8 s
```

## 13. Ingredient storm and wind

```text
wind target = 1 + min(2.6, |RIG.vel| / 650)
wind = damp(wind, target, rate = target > wind ? 5 : 1.4, dt)
windPhase += wind * dt

FOR EACH ingredient model of the active beer (instanced):
    ORBIT piece k (5 desktop / 4 phone):
        appear = easeOutBack(clamp01(burst*1.5 - delay_k))
        angle  = angle0_k + RIG.orbit * speed_k * 1.4*PI + windPhase
        radius = r_k (0.48..0.9 can heights) * (0.3 + 0.7*appear)
        pos    = canCentre + (cos angle * radius, height_k, sin angle * radius)
        scale  = 0.085 * modelSize * var_k * appear
    STORM piece k (10 desktop / 5 phone):
        radius = 0.55 + halfViewWidth * 1.15 * r_k ; depth clamped to ±4.2
        y      = wrap(y0_k + windPhase * rise_k) across 2.3 half-heights, shrinking near the wrap
    tumble around own axis ; write instance matrix
gauge value = wind * 24.4 + small jitter (update ~15 times/s)
```

## 14. Condensation map generation

```text
RUN IN A WORKER with a fixed seed. Size 1024 x ~658 (60% on phones). Wraps horizontally.

mist = valueNoise(grid 14 x 9, wrapping) * microSpeckle
height = 0 ; coverage = 0

PASSES (tries, radius px, sag, haloFactor):
    (90, 9-17, 0.4, 1.55) (900, 4-9, 0.15, 1.45) (5000, 1.4-4, 0, 1.3) (9000, 0.7-1.6, 0, 1.15)
    FOR each try: pick a point ; IF space is free:
        stamp a spherical cap (contact angle ~70°), outline jittered, heavier ones sag downward
        clear mist inside radius * haloFactor

RUNNERS (9): start a heavy bead ; slide it down 90-320 px wiping a clean channel ;
    drop trail beads every 7-23 px ; end with a big bead

OUTPUT:
    normalMap  from height gradients
    dataMap.rg = refraction offset (height * slope * 0.38) ; dataMap.b = bead coverage
    mistMap
```

## 15. The pour

```text
fill     = smoothstep(0.12, 0.80, pour)
liquidY  = 0.065 + (0.84 - 0.065) * fill          # in glass heights
head     = smoothstep(0.32, 0.96, pour) * 0.12
flow     = pour inside (0.075 .. 0.86) ? 1 : 0, with soft edges

STREAM (unit tube, 32 x 160 segments, positioned in the vertex shader):
    lip = can lip in world space ; hit = (glass centre x - small offset, liquid surface y)
    solve gravity g so a ballistic arc from lip (gentle initial velocity) lands on hit
    FOR EACH ring at parameter u (0 at lip, 1 at hit):
        centre = lip + v0*t(u) + 0.5*g*t(u)^2
        radius = baseR * (0.55 + 0.45*lock) * (1 + fall(u)/0.06)^(-1/4)
        radius *= 1 + 0.07 sin(waveA) + 0.03 sin(waveB) growing with fall   # varicose ripples
        flatten near the lip (eccentricity 0.2, decaying) and twist as it falls
    front edge u0 = falls in over pour 0.075..0.125 ; tail u1 = lets go over 0.8..0.86
    round caps at both free ends

LIQUID: lathe body at half the wall thickness, clipped by plane y = liquidY
HEAD:   foam cylinder from liquidY to liquidY + head, domed top (32% of head height)
        before any head: dark glossy cap disc
CHURN:  small spinning foam dome at the impact point, size sqrt(flow) * 0.07
GLASS:  reflection-only, premultiplied ; alpha = 0.025 + fresnel^3*0.55 + reflectionLuma*0.35
EXTRAS: carbonation strings (16 x 10), condensation below liquidY (opacity smoothstep(0.15, 0.9, pour)),
        coloured light pool on the counter = 0.32 * fill
```

## 16. Range line-up

```text
ON layout change (ResizeObserver): measure each card's can box relative to the range stage
cardBoxPose(i):
    x, y = box centre in viewport units ; s = box height / vh
    y += (VIEW.y - RIG.rangeTop) / vh          # cans scroll with the page
    land = (i == active) ? ease(RIG.range) : easeOut(clamp01(RIG.range*1.6 - 0.3 - 0.07*i))
    ry = round to whole turns (face front) ; IF hovered: lift 0.025, wobble sin(2t)*0.25
    IF open: extra full turn (1.4 s) ; pop 0 -> 1 (ingredient burst in a tight orbit)

PEEK ingredient per card:
    out = easeOutBack(clamp01(RIG.range*1.6 - 0.5 - 0.07*i))
    desktop: slides right from behind the shoulder ; phone: out of the left side into the margin
    hover: further out, up, +14% size ; open: face breathes after 0.25 s, every 5 s
```

## 17. Six-pack builder

```text
items = []   # { key, beer, slot 0..5, from: tile|drag, leftAt }

add(beer, from):
    IF count(active items) == 6: nudge() ; RETURN
    slot = first free slot ; items.push({beer, slot, from}) ; rerender

remove(item): item.leftAt = now ; purge after 0.5 s
oneOfEach(): fill free slots 110 ms apart, beers missing from the pack first
surpriseMe(): fill free slots with random beers
emptyIt(): remove all, 0.06 s apart

packPrice(sum) = ceil((sum * 0.88 + 1) / 10) * 10 - 1          # 1360 -> 1199

DRAG (mouse/pen only): start after 6 px ; capture pointer ; overTray = pointer inside tray rect
    release over tray -> add(beer, drag) ; else fade the drag can out ; swallow the next click

PACKED CAN FLIGHT (0.9 s):
    first 68%: arc from source, lift sin(PI*u) * 0.9 can heights, rotate to the cell + one spin, scale to cell
    last 32%:  bounce-drop from 1.05 can heights into the cell

checkout():
    IF not full: nudge() ; RETURN
    carrier hop (two bounces, 0.8 s)
    FOR k in 0..5: AT 0.87 s + 0.07 s*k: flyToCart(fromScreenBoxOf(can k), quiet) # count ticks up per can
    toast "Your six-pack is in the cart: 6 cans for ₹packPrice"
```

## 18. Fly-to-cart

```text
flyToCart(sourceRect, beer):
    IF reduced motion OR no rects: cart.add(beer) ; RETURN
    token = small can element ; h = min(source.h, source.w*2.1, 150) ; w = h / 1.9
    token label: FOR EACH column x: sample the painted label at u = 0.5 + asin(x)/PI * k   # cylinder foreshortening
    AT take-off: re-read source and badge rects (the page may have scrolled)
    P0 = source centre ; P2 = badge centre
    P1 = (lerp(P0.x, P2.x, 0.35), min(P0.y, P2.y) - clamp(0.35*|dy| + 60, 70, 220))
    fade in 0.12 s ; over 0.85 s (power2.in):
        pos = quadraticBezier(P0, P1, P2, t)
        rotate = ±(14..24°) * sin(PI*t)
        scale = lerp(1, badgeH*1.15 / h, t*t)
    ON land: cart.add(beer) ; badge pop ; cart pill squash (1.08, 0.9 -> elastic back) ; fade token 0.14 s
```

## 19. Warm-up behind the preloader

```text
WHILE gate is up: scene ticks at 4 fps, GPU draw skipped

ON labels painted:
    start prefilter-shader precompile (environment map) asynchronously
    WAIT for condensation maps (worker) and foam texture (painted ~6 ms per frame)
    warmUp():
        objects = all meshes/points/sprites, visible first
        REPEAT per frame until done:
            temporarily make hidden objects visible
            compileAsync objects for up to ~10 ms
            restore visibility
        WAIT for all programs to link
        FOR EACH texture: upload ; IF it is big (>= 512K pixels) OR 6 ms used: wait a frame
    primeDraw():
        draw every mesh once (batches that double while cheap), frustum culling off
    ready = true
TIMEOUT: if not ready 2.5 s after labels, set ready anyway (skip primeDraw, keep compiling in slices)
```

## 20. Adaptive pixel ratio and sleeping

```text
maxDPR = min(2, devicePixelRatio) ; start = phone ? 1.6 : 2 ; floor = phone ? 1.25 : 1
AFTER the gate opens only:
    PerformanceMonitor(factor) -> dpr = roundToQuarter(lerp(floor, maxDPR, factor))
    after 3 flip-flops -> dpr = floor and stop adjusting

EVERY SCROLL:
    IF VIEW.y > RIG.rangeEnd + 0.25 vh: frameloop = never      # nothing visible in this layer
    ELSE frameloop = always
SECOND CANVAS (six-pack): mount in idle time 2.5 s after entry or when near ; render only while on screen
```

## 21. Small helpers

```text
isMobile = viewportWidth < 768 OR width/height < 0.8
isShortPhone = isMobile AND height/width < 1.95

nav current link = last section whose top < 0.45 * vh (tops measured on refresh, checked once per frame)

footer status (Asia/Kolkata, every minute):
    open Wed-Sun 16:00-23:00
    IF open now: "Open now · till 11 pm"
    ELSE IF today is open day AND before 16:00: "Opens today at 4 pm"
    ELSE IF tomorrow is open day: "Closed · opens tomorrow, 4 pm"
    ELSE: "Closed · back Wednesday, 4 pm"

price format: "₹" + Indian digit grouping (1,23,456)

splat outline (flavour notes): 220 points on a circle ; radius += sum of 9 gaussian spikes ; + 6 flung drops
```

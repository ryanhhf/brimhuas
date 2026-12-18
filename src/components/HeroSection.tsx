"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { BEERS, Beer, formatINR } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { RIG, clamp01, lerp, smoothstep } from "@/lib/rig";
import { VIEW, isSafariOrWebKit } from "@/lib/view";
import { subscribeDirector } from "@/lib/director";
import { flyToCart } from "@/lib/flyToCart";

interface SpatterDrop {
  x: number; // %
  y: number; // %
  size: number;
  delay: number;
  tone: "main" | "alt";
}

function generateDrops(seed: number): SpatterDrop[] {
  let s = seed * 97 + 13;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const list: SpatterDrop[] = [];
  for (let i = 0; i < 64; i++) {
    list.push({
      x: 8 + rand() * 84,
      y: 12 + rand() * 76,
      size: 3 + rand() * 11,
      delay: 0.25 + rand() * 0.25,
      tone: rand() > 0.35 ? "main" : "alt",
    });
  }
  return list;
}

/**
 * Bakes each beer's dry-brush name + four rough paint swipes into crisp cached
 * images (2x resolution) so Safari & mobile never re-run SVG turbulence filters per frame.
 */
function bakeHeroArt(beer: Beer): { swipeUrl: string; nameUrl: string } {
  if (typeof document === "undefined") return { swipeUrl: "", nameUrl: "" };

  // 1. Paint splash of 4 rough brush swipes rising left to right
  const sw = 1200;
  const sh = 520;
  const sc = document.createElement("canvas");
  sc.width = sw;
  sc.height = sh;
  const sctx = sc.getContext("2d")!;

  let seed = beer.index * 313 + 71;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  sctx.save();
  sctx.translate(sw * 0.5, sh * 0.54);
  sctx.rotate(-0.12);

  const swipes = [
    { y: -86, h: 66, col: beer.colors.accent, alpha: 0.92, w: 940 },
    { y: -18, h: 76, col: beer.colors.canAlt, alpha: 0.72, w: 980 },
    { y: 42, h: 72, col: beer.colors.accent, alpha: 0.95, w: 1020 },
    { y: 98, h: 52, col: beer.colors.deep, alpha: 0.55, w: 860 },
  ];

  for (const sp of swipes) {
    sctx.fillStyle = sp.col;
    sctx.globalAlpha = sp.alpha;
    const hw = sp.w * 0.5;
    sctx.beginPath();
    sctx.moveTo(-hw, sp.y - sp.h * 0.45);
    for (let x = -hw; x <= hw; x += 18) {
      const jag = (rand() - 0.5) * 14;
      sctx.lineTo(x, sp.y - sp.h * 0.5 + jag);
    }
    for (let x = hw; x >= -hw; x -= 18) {
      const jag = (rand() - 0.5) * 16;
      sctx.lineTo(x, sp.y + sp.h * 0.5 + jag);
    }
    sctx.closePath();
    sctx.fill();

    // Bristle dry-brush streaks knocked out
    sctx.globalCompositeOperation = "destination-out";
    for (let b = 0; b < 8; b++) {
      const by = sp.y + (rand() - 0.5) * sp.h * 0.85;
      sctx.fillRect(-hw + rand() * 80, by, sp.w * (0.45 + rand() * 0.5), 2 + rand() * 3.5);
    }
    sctx.globalCompositeOperation = "source-over";
  }
  sctx.restore();

  // 2. Giant brushed beer name in Sedgwick Ave Display with dry-brush bristle scratches
  const nw = 1360;
  const nh = 400;
  const nc = document.createElement("canvas");
  nc.width = nw;
  nc.height = nh;
  const nctx = nc.getContext("2d")!;

  nctx.save();
  const label = beer.canWord;
  let fontSize = label.length > 7 ? 175 : 230;
  nctx.font = `400 ${fontSize}px "Sedgwick Ave Display", cursive`;
  const measured = nctx.measureText(label).width;
  if (measured > nw * 0.88) {
    fontSize = Math.floor(fontSize * ((nw * 0.88) / measured));
    nctx.font = `400 ${fontSize}px "Sedgwick Ave Display", cursive`;
  }
  nctx.textAlign = "center";
  nctx.textBaseline = "middle";
  nctx.fillStyle = "#16120e";
  nctx.fillText(label, nw * 0.5, nh * 0.54);

  // Horizontal dry-brush bristle cutouts across the letters
  nctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 22; i++) {
    const sy = nh * 0.18 + rand() * nh * 0.68;
    const sh2 = 1.5 + rand() * 4.5;
    nctx.fillRect(0, sy, nw, sh2);
  }
  nctx.restore();

  return {
    swipeUrl: sc.toDataURL("image/png"),
    nameUrl: nc.toDataURL("image/png"),
  };
}

export function HeroSection() {
  const active = useKilnhouseStore((s) => s.active);
  const dir = useKilnhouseStore((s) => s.dir);
  const entered = useKilnhouseStore((s) => s.entered);
  const next = useKilnhouseStore((s) => s.next);
  const setActive = useKilnhouseStore((s) => s.setActive);

  const beer = BEERS[active];

  const [bakedArt, setBakedArt] = useState<{ swipeUrl: string; nameUrl: string }[]>([]);
  const [paintStamp, setPaintStamp] = useState(0);

  // Refs for direct per-frame / GSAP DOM updates without re-renders
  const backdropARef = useRef<HTMLDivElement>(null);
  const backdropBRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const nameSlotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const swipeWrapRef = useRef<HTMLDivElement>(null);
  const nameWipeRef = useRef<HTMLDivElement>(null);
  const dropRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const controlsWrapRef = useRef<HTMLDivElement>(null);
  const copyGroupRef = useRef<HTMLDivElement>(null);
  const heroRootRef = useRef<HTMLElement>(null);
  const addBtnRef = useRef<HTMLButtonElement>(null);

  const dropsByBeer = useMemo(() => BEERS.map((b) => generateDrops(b.index + 1)), []);

  // Bake hero brush & name images once fonts are loaded
  useEffect(() => {
    let mounted = true;
    document.fonts.ready.then(() => {
      if (!mounted) return;
      const baked = BEERS.map((b) => bakeHeroArt(b));
      setBakedArt(baked);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Animate hero slider transition whenever active beer changes
  const prevActiveRef = useRef(active);
  const slideTweenRef = useRef<gsap.core.Tween | null>(null);
  const canTweensRef = useRef<gsap.core.Tween[]>([]);

  useEffect(() => {
    const prevIdx = prevActiveRef.current;
    if (prevIdx === active) return;
    prevActiveRef.current = active;

    // Shortest signed step distance along infinite track
    const total = BEERS.length;
    let steps = active - prevIdx;
    if (steps > total / 2) steps -= total;
    if (steps < -total / 2) steps += total;
    if (dir > 0 && steps < 0) steps += total;
    if (dir < 0 && steps > 0) steps -= total;

    const targetPos = Math.round(RIG.heroSlidePos) + steps;
    const dur = 0.95 + Math.max(0, Math.abs(steps) - 1) * 0.15;

    slideTweenRef.current?.kill();
    let prevSlide = RIG.heroSlidePos;
    let prevTime = performance.now();

    slideTweenRef.current = gsap.to(RIG, {
      heroSlidePos: targetPos,
      duration: VIEW.reducedMotion ? 0 : dur,
      ease: "power3.inOut",
      onUpdate: () => {
        const now = performance.now();
        const dt = Math.max(0.004, (now - prevTime) / 1000);
        RIG.heroSlideSpeed = Math.abs(RIG.heroSlidePos - prevSlide) / dt;
        prevSlide = RIG.heroSlidePos;
        prevTime = now;
      },
      onComplete: () => {
        RIG.heroSlideSpeed = 0;
      },
    });

    // Can hand-off: old drops out bottom, new rises from opposite side
    canTweensRef.current.forEach((tw) => tw.kill());
    canTweensRef.current = [];

    const oldCan = RIG.canOffsets[prevIdx];
    const newCan = RIG.canOffsets[active];
    if (oldCan) {
      oldCan.side = -dir;
      canTweensRef.current.push(
        gsap.to(oldCan, { off: 1, duration: 0.7, ease: "power3.in" })
      );
    }
    if (newCan) {
      if (newCan.off > 0.7) {
        newCan.off = 1;
      }
      newCan.side = dir;
      canTweensRef.current.push(
        gsap.to(newCan, { off: 0, duration: 1.15, delay: 0.3, ease: "power4.out" })
      );
    }

    // Stagger copy slide-in
    if (copyGroupRef.current && !VIEW.reducedMotion) {
      const children = copyGroupRef.current.querySelectorAll("[data-copy-slide]");
      gsap.fromTo(
        children,
        { x: 28 * dir, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.55, stagger: 0.05, delay: 0.25, ease: "power3.out" }
      );
    }

    // Trigger paint wipe after 0.42s
    const timer = setTimeout(() => {
      setPaintStamp((v) => v + 1);
    }, 360);

    return () => clearTimeout(timer);
  }, [active, dir]);

  // Wipe swipes, pop droplets (WAAPI), wipe letters when paintStamp or entered changes
  useEffect(() => {
    if (!entered) return;
    if (VIEW.reducedMotion) return;

    if (swipeWrapRef.current) {
      gsap.fromTo(
        swipeWrapRef.current,
        { clipPath: "inset(0 100% 0 0)" },
        { clipPath: "inset(0 0% 0 0)", duration: 0.7, ease: "power3.out" }
      );
    }

    if (nameWipeRef.current) {
      gsap.fromTo(
        nameWipeRef.current,
        { clipPath: "inset(0 100% 0 0)" },
        { clipPath: "inset(0 0% 0 0)", duration: 0.85, delay: 0.18, ease: "power3.out" }
      );
    }

    const drops = dropsByBeer[active];
    dropRefs.current.forEach((el, idx) => {
      if (!el || !drops[idx]) return;
      el.animate(
        [
          { transform: "scale(0)", opacity: 0 },
          { transform: "scale(1.25)", opacity: 0.95, offset: 0.7 },
          { transform: "scale(1)", opacity: 0.85 },
        ],
        {
          duration: 450,
          delay: drops[idx].delay * 1000,
          fill: "both",
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
        }
      );
    });
  }, [paintStamp, entered, active, dropsByBeer]);

  // Frame-level track positioning, speed stretch/blur, cross-fading backdrops & scroll-away fade
  useEffect(() => {
    let raf = 0;
    const allowMotionBlur =
      !isSafariOrWebKit() && !VIEW.isTouch && !VIEW.reducedMotion;

    const tick = () => {
      const slidePos = RIG.heroSlidePos;
      const speed = RIG.heroSlideSpeed;
      const story = RIG.progress.story;
      const vw = VIEW.width || 1440;

      // Cross-fade two backdrop layers by opacity ONLY
      const total = BEERS.length;
      const baseIdx = ((Math.floor(slidePos) % total) + total) % total;
      const nextIdx = (baseIdx + 1) % total;
      const frac = slidePos - Math.floor(slidePos);
      const f = smoothstep(0, 1, frac);

      if (backdropARef.current && backdropBRef.current) {
        const bA = BEERS[baseIdx];
        const bB = BEERS[nextIdx];
        backdropARef.current.style.setProperty("--bg-wash", bA.colors.wash);
        backdropARef.current.style.setProperty("--bg-acc", bA.colors.accent);
        backdropBRef.current.style.setProperty("--bg-wash", bB.colors.wash);
        backdropBRef.current.style.setProperty("--bg-acc", bB.colors.accent);
        backdropBRef.current.style.opacity = f.toFixed(3);
      }

      // Position names on horizontal infinite track
      const scaleX = 1 + Math.min(48, speed * 14) * 0.012;
      const blurPx = allowMotionBlur ? Math.min(18, speed * 5) : 0;

      for (let i = 0; i < BEERS.length; i++) {
        const el = nameSlotRefs.current[i];
        if (!el) continue;

        // Shortest wrapped distance to slidePos
        let rel = (((i - slidePos) % total) + total) % total;
        if (rel > total / 2) rel -= total;

        const visible = Math.abs(rel) < 1.25;
        el.style.visibility = visible ? "visible" : "hidden";
        if (!visible) continue;

        const tx = rel * vw;
        const sinkY = story * 95;
        const growS = 1 + story * 0.14;
        el.style.transform = `translate3d(${tx}px, ${sinkY}px, 0) rotate(-7deg) scale(${scaleX * growS}, ${growS})`;
        el.style.opacity = Math.max(0, 1 - story * 2.1).toFixed(3);
        el.style.filter = blurPx > 0.3 ? `blur(${blurPx.toFixed(1)}px)` : "none";
      }

      // Controls rise & fade on scroll away
      if (controlsWrapRef.current) {
        const cOp = Math.max(0, 1 - story * 2.5);
        controlsWrapRef.current.style.opacity = cOp.toFixed(3);
        controlsWrapRef.current.style.transform = `translate3d(0, ${-story * 42}px, 0)`;
        controlsWrapRef.current.style.pointerEvents = cOp > 0.1 ? "auto" : "none";
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    const unsub = subscribeDirector(() => {
      // ensure immediate sync on scrub
    });
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, []);

  // Keyboard, swipe/drag (>50px), and sideways trackpad scroll (only when hero is on screen)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!entered || RIG.progress.story > 0.05) return;
      if (e.key === "ArrowRight") next(1);
      else if (e.key === "ArrowLeft") next(-1);
    };

    let wheelCool = 0;
    const onWheel = (e: WheelEvent) => {
      if (!entered || RIG.progress.story > 0.05) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 28) {
        const now = performance.now();
        if (now - wheelCool < 520) return;
        wheelCool = now;
        next(e.deltaX > 0 ? 1 : -1);
      }
    };

    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
    };
  }, [entered, next]);

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const handlePointerDown = (e: React.PointerEvent) => {
    if (!entered || RIG.progress.story > 0.05) return;
    if ((e.target as HTMLElement).closest("button")) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      next(dx < 0 ? 1 : -1);
    }
  };

  const handleAddToCart = () => {
    flyToCart(addBtnRef.current, beer);
  };

  const art = bakedArt[active];
  const drops = dropsByBeer[active];

  return (
    <section
      id="hero"
      ref={heroRootRef}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      style={{
        position: "relative",
        height: "100svh",
        width: "100%",
        overflow: "hidden",
        userSelect: "none",
        touchAction: "pan-y",
      }}
    >
      {/* Cross-fading Backdrop A & B (opacity-only transitions) */}
      {[backdropARef, backdropBRef].map((ref, idx) => (
        <div
          key={idx}
          ref={ref}
          style={{
            position: "absolute",
            inset: 0,
            zIndex: idx === 0 ? 1 : 2,
            opacity: idx === 0 ? 1 : 0,
            pointerEvents: "none",
            background:
              "radial-gradient(circle at 50% 52%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.45) 36%, var(--bg-wash, #f2cfc6) 100%)",
          }}
        >
          {/* Colour pooling in from corners + 2 drifting colour lights */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 6% 12%, color-mix(in srgb, var(--bg-acc, #d23a22) 38%, transparent), transparent 46%), radial-gradient(circle at 94% 88%, color-mix(in srgb, var(--bg-acc, #d23a22) 42%, transparent), transparent 48%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "12%",
              left: "16%",
              width: "34vw",
              height: "34vw",
              borderRadius: "50%",
              background: "color-mix(in srgb, var(--bg-acc, #d23a22) 22%, transparent)",
              filter: "blur(70px)",
              animation: "floatSlow 11s ease-in-out infinite",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "8%",
              right: "14%",
              width: "32vw",
              height: "32vw",
              borderRadius: "50%",
              background: "color-mix(in srgb, var(--bg-acc, #d23a22) 20%, transparent)",
              filter: "blur(70px)",
              animation: "floatSlow 14s ease-in-out infinite reverse",
            }}
          />
        </div>
      ))}

      {/* Back stage layer (zIndex 5, BEHIND WebGL canvas zIndex 10) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 5,
          pointerEvents: "none",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {/* Paint splash swipes + spatter droplets */}
        <div
          className="kh-hero-swipes"
          style={{
            position: "absolute",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "min(86vw, 1180px)",
            aspectRatio: "1200 / 520",
          }}
        >
          <div
            ref={swipeWrapRef}
            style={{
              width: "100%",
              height: "100%",
              position: "relative",
            }}
          >
            {art?.swipeUrl && (
              <img
                src={art.swipeUrl}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "contain" }}
              />
            )}
          </div>

          {/* 64 spatter droplets */}
          {drops.map((d, i) => (
            <span
              key={`${active}-${i}`}
              ref={(el) => {
                dropRefs.current[i] = el;
              }}
              style={{
                position: "absolute",
                left: `${d.x}%`,
                top: `${d.y}%`,
                width: d.size,
                height: d.size,
                borderRadius: "50%",
                background:
                  d.tone === "main" ? beer.colors.accent : beer.colors.canAlt,
                opacity: 0.85,
                transform: "scale(1)",
              }}
            />
          ))}
        </div>

        {/* Horizontal track of brushed beer names */}
        <div
          ref={trackRef}
          className="kh-hero-track"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            height: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            ref={nameWipeRef}
            style={{
              position: "relative",
              width: "100vw",
              height: "44vh",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {BEERS.map((b, idx) => {
              const bArt = bakedArt[idx];
              return (
                <div
                  key={b.id}
                  ref={(el) => {
                    nameSlotRefs.current[idx] = el;
                  }}
                  style={{
                    position: "absolute",
                    width: VIEW.isMobile ? "88vw" : "76vw",
                    maxWidth: 1120,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    willChange: "transform, opacity",
                  }}
                >
                  {bArt?.nameUrl ? (
                    <img
                      src={bArt.nameUrl}
                      alt={b.name}
                      style={{
                        width: "100%",
                        height: "auto",
                        display: "block",
                        pointerEvents: "none",
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontFamily: "var(--font-brush)",
                        fontSize: "clamp(64px, 14vw, 200px)",
                        color: "#16120e",
                        lineHeight: 0.9,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {b.canWord}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Front stage UI controls (zIndex 20, IN FRONT OF WebGL canvas) */}
      <div
        ref={controlsWrapRef}
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 20,
          pointerEvents: "auto",
        }}
      >
        {/* Left & Right frosted arrow buttons */}
        <button
          type="button"
          onClick={() => next(-1)}
          aria-label="Previous beer"
          style={{
            position: "absolute",
            left: "clamp(12px, 2.6vw, 34px)",
            top: "50%",
            transform: "translateY(-50%)",
            width: 48,
            height: 48,
            borderRadius: "50%",
            border: "1px solid color-mix(in srgb, var(--accent) 42%, transparent)",
            background: "rgba(255,255,255,0.45)",
            backdropFilter: "blur(10px)",
            color: beer.colors.accent,
            fontSize: 18,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "transform 0.2s ease, background 0.2s ease",
          }}
        >
          ←
        </button>

        <button
          type="button"
          onClick={() => next(1)}
          aria-label="Next beer"
          style={{
            position: "absolute",
            right: "clamp(12px, 2.6vw, 34px)",
            top: "50%",
            transform: "translateY(-50%)",
            width: 48,
            height: 48,
            borderRadius: "50%",
            border: "1px solid color-mix(in srgb, var(--accent) 42%, transparent)",
            background: "rgba(255,255,255,0.45)",
            backdropFilter: "blur(10px)",
            color: beer.colors.accent,
            fontSize: 18,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "transform 0.2s ease, background 0.2s ease",
          }}
        >
          →
        </button>

        {/* Bottom-left: number chip + style + blurb + specs */}
        <div
          ref={copyGroupRef}
          style={{
            position: "absolute",
            left: "clamp(16px, 3vw, 38px)",
            bottom: "clamp(18px, 3.2vh, 34px)",
            maxWidth: "min(330px, 52vw)",
            color: beer.colors.deep,
          }}
        >
          <div
            data-copy-slide
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 6,
            }}
          >
            <span
              style={{
                background: beer.colors.accent,
                color: "#ffffff",
                fontSize: 11,
                fontWeight: 800,
                padding: "3px 9px",
                borderRadius: 999,
              }}
            >
              {beer.code}
            </span>
            <span
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: "clamp(15px, 1.5vw, 20px)",
                color: beer.colors.accent,
              }}
            >
              {beer.style}
            </span>
          </div>

          <p
            data-copy-slide
            className="kh-desktop-block"
            style={{
              margin: "0 0 8px",
              fontSize: 13,
              lineHeight: 1.45,
              color: beer.colors.deep,
              opacity: 0.88,
            }}
          >
            {beer.blurb}
          </p>

          <div
            data-copy-slide
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              opacity: 0.85,
            }}
          >
            {beer.abv.toFixed(1)}% ABV · {beer.ibu} IBU · {beer.volume.toUpperCase()}
          </div>
        </div>

        {/* Pager dots: bottom-center on desktop, near top (below nav) on phone */}
        <div
          className="kh-hero-pager"
          style={{
            position: "absolute",
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
            {BEERS.map((b, idx) => {
              const isCurr = idx === active;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Select ${b.name}`}
                  onClick={() => setActive(idx)}
                  style={{
                    width: isCurr ? 26 : 7,
                    height: 7,
                    borderRadius: 999,
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    background: beer.colors.accent,
                    opacity: isCurr ? 1 : 0.35,
                    transition: "width 0.4s var(--ease-out-strong), opacity 0.25s ease",
                  }}
                />
              );
            })}
          </div>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.14em",
              color: beer.colors.accent,
              opacity: 0.85,
            }}
          >
            {beer.code} / 06
          </span>
        </div>

        {/* Bottom-right: Price + ADD TO CART + */}
        <div
          style={{
            position: "absolute",
            right: "clamp(16px, 3vw, 38px)",
            bottom: "clamp(18px, 3.2vh, 34px)",
            display: "flex",
            alignItems: "center",
            gap: 14,
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-display)",
              fontWeight: 900,
              fontSize: "clamp(20px, 2.2vw, 28px)",
              color: beer.colors.accent,
            }}
          >
            {formatINR(beer.price)}
          </span>

          <button
            ref={addBtnRef}
            type="button"
            onClick={handleAddToCart}
            style={{
              background: beer.colors.accent,
              color: "#ffffff",
              border: "none",
              borderRadius: 999,
              padding: "13px 22px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              cursor: "pointer",
              boxShadow: "0 10px 24px rgba(0,0,0,0.16)",
              whiteSpace: "nowrap",
            }}
          >
            ADD TO CART +
          </button>
        </div>
      </div>
    </section>
  );
}

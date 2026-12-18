"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { RIG, clamp01, lerp } from "@/lib/rig";
import { VIEW } from "@/lib/view";
import { getLenis } from "@/lib/scroll";
import { CanLogo, LogoSimHandle } from "@/components/CanLogo";

const EMPTY_LEVEL = 126;
const FULL_LEVEL = 44;

export function PreloaderGate() {
  const ready = useKilnhouseStore((s) => s.ready);
  const entered = useKilnhouseStore((s) => s.entered);
  const setEntered = useKilnhouseStore((s) => s.setEntered);
  const setLogoDone = useKilnhouseStore((s) => s.setLogoDone);

  const [gateDismissed, setGateDismissed] = useState(false);
  const [statusText, setStatusText] = useState("Chilling the cans");

  // Animated states for the logo & twin during preloader
  const [buildState, setBuildState] = useState({
    outline: 0,
    band: 0,
    lid: 0,
    pour: 0,
    tabDrop: -18,
    tabDeg: 0,
    showSlot: false,
    showLetters: false,
    shineX: -80,
    sep: 0,
    tiltDeg: 0,
    twinOpacity: 0,
    twinMix: 0,
    squashX: 1,
    squashY: 1,
    clinkBurst: 0,
  });

  const gateRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const gateSlotRef = useRef<HTMLDivElement>(null);
  const flyingLogoRef = useRef<HTMLDivElement>(null);

  const mainSimRef = useRef<LogoSimHandle | null>(null);
  const twinSimRef = useRef<LogoSimHandle | null>(null);

  const readyRef = useRef(ready);
  readyRef.current = ready;

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Reduced motion: skip straight to entered state
    if (VIEW.reducedMotion) {
      RIG.progress.intro = 1;
      setLogoDone(true);
      setEntered(true);
      setGateDismissed(true);
      getLenis()?.start();
      return;
    }

    const counterObj = { val: 0 };
    let isFull = false;
    let loadFraction = 0;

    const writeCounter = (v: number) => {
      if (counterRef.current) {
        counterRef.current.textContent = `${Math.round(v)}%`;
      }
      loadFraction = clamp01(v / 100);
    };

    const countTween = gsap.to(counterObj, {
      val: 86,
      duration: 2.2,
      ease: "power2.out",
      onUpdate: () => writeCounter(counterObj.val),
    });

    // Watch store.ready
    let readyHandled = false;
    const checkReady = () => {
      if (readyRef.current && !readyHandled) {
        readyHandled = true;
        countTween.kill();
        gsap.to(counterObj, {
          val: 100,
          duration: 0.35,
          ease: "power2.out",
          onUpdate: () => writeCounter(counterObj.val),
          onComplete: () => {
            isFull = true;
            if (counterRef.current) {
              gsap.fromTo(
                counterRef.current,
                { scale: 1 },
                { scale: 1.25, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.out" }
              );
            }
          },
        });
      }
    };

    const sessionSeen = sessionStorage.getItem("kh_seen") === "1";
    const finaleSpeed = sessionSeen ? 2.2 : 1.6;
    sessionStorage.setItem("kh_seen", "1");

    let buildClock = 0;
    let finaleClock = 0;
    let inFinale = false;
    let gateOpened = false;
    let clinked = false;
    let cracked = false;
    let merged = false;
    let rafId = 0;
    let lastTime = performance.now();
    let fontsReady = false;

    document.fonts.ready.then(() => {
      fontsReady = true;
    });

    const openGate = () => {
      if (gateOpened) return;
      gateOpened = true;
      setEntered(true);
      getLenis()?.start();

      // Hero can intro rise
      gsap.to(RIG.progress, {
        intro: 1,
        duration: 2.2,
        ease: "power3.out",
      });

      // Wipe gate upward via clip-path
      if (gateRef.current) {
        gsap.to(gateRef.current, {
          clipPath: "inset(0% 0% 100% 0%)",
          duration: 0.95,
          ease: "expo.inOut",
          onComplete: () => {
            setGateDismissed(true);
          },
        });
      }

      // Fly the exact logo from gate slot to nav slot
      const flyEl = flyingLogoRef.current;
      const navSlot = document.getElementById("nav-logo-slot");
      if (flyEl && navSlot) {
        const fromRect = flyEl.getBoundingClientRect();
        const toRect = navSlot.getBoundingClientRect();

        const dx = toRect.left + toRect.width * 0.5 - (fromRect.left + fromRect.width * 0.5);
        const dy = toRect.top + toRect.height * 0.5 - (fromRect.top + fromRect.height * 0.5);
        const targetScale = toRect.width / Math.max(1, fromRect.width);

        const proxy = { t: 0 };
        gsap.to(proxy, {
          t: 1,
          duration: 1.45,
          ease: "expo.inOut",
          onUpdate: () => {
            const u = proxy.t;
            const arcLift = -42 * Math.sin(Math.PI * u);
            const spin = 12 * Math.sin(Math.PI * u);
            const curX = lerp(0, dx, u);
            const curY = lerp(0, dy, u) + arcLift;
            const curS = lerp(1, targetScale, u);
            flyEl.style.transform = `translate3d(${curX}px, ${curY}px, 0) scale(${curS}) rotate(${spin}deg)`;
            mainSimRef.current?.setRotationDeg(spin);
          },
          onComplete: () => {
            flyEl.style.display = "none";
            window.dispatchEvent(new CustomEvent("kh-logo-docked"));
          },
        });
      } else {
        window.dispatchEvent(new CustomEvent("kh-logo-docked"));
      }
    };

    const tick = (now: number) => {
      checkReady();
      const rawDt = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!inFinale) {
        buildClock += rawDt * (isFull ? 2.5 : 1);

        const outline = clamp01((buildClock - 0.15) / 0.85);
        const band =
          buildClock < 0.45
            ? 0
            : Math.min(1.08, Math.sin(clamp01((buildClock - 0.45) / 0.25) * Math.PI * 0.6) * 1.1);
        const lid = clamp01((buildClock - 0.6) / 0.25);
        const pour = clamp01((buildClock - 0.85) / 0.45);

        const targetLvl = lerp(EMPTY_LEVEL, FULL_LEVEL, loadFraction);
        mainSimRef.current?.setTargetLevel(targetLvl);
        mainSimRef.current?.setAmplitude(lerp(14, 5, pour));

        setBuildState((s) => ({
          ...s,
          outline,
          band,
          lid,
          pour,
        }));

        if (fontsReady && buildClock >= 1.3 && isFull) {
          inFinale = true;
          setStatusText("Cracking one open");
        }
      } else {
        finaleClock += rawDt * finaleSpeed;

        const tabDrop =
          finaleClock < 0.45
            ? lerp(-20, 0, clamp01(finaleClock / 0.35))
            : 0;
        const tabDeg =
          finaleClock < 0.5 ? 0 : lerp(0, -28, clamp01((finaleClock - 0.5) / 0.12));
        const showSlot = finaleClock >= 0.52;

        if (finaleClock >= 0.53 && !cracked) {
          cracked = true;
          mainSimRef.current?.kick(14);
        }

        // Clink choreography
        let sep = 0;
        let tiltDeg = 0;
        let twinOpacity = 0;
        let twinMix = 0;
        let squashX = 1;
        let squashY = 1;
        let clinkBurst = 0;

        if (finaleClock >= 0.95 && finaleClock < 1.42) {
          const u = clamp01((finaleClock - 0.95) / 0.45);
          twinOpacity = u;
          sep = lerp(0, 62, u);
          tiltDeg = lerp(0, -14, u);
        } else if (finaleClock >= 1.42 && finaleClock < 1.66) {
          const u = clamp01((finaleClock - 1.42) / 0.24);
          twinOpacity = 1;
          sep = lerp(62, 26, u);
          tiltDeg = lerp(-14, 10, u);
        } else if (finaleClock >= 1.66 && finaleClock < 2.16) {
          if (!clinked) {
            clinked = true;
            setStatusText("Cheers!");
            mainSimRef.current?.kick(18);
            twinSimRef.current?.kick(18);
          }
          const u = clamp01((finaleClock - 1.66) / 0.5);
          twinOpacity = 1;
          sep = lerp(26, 48, Math.sin(u * Math.PI * 0.7));
          tiltDeg = lerp(10, -4, u);
          clinkBurst = 1 - u;
          if (u < 0.25) {
            squashX = 1.1;
            squashY = 0.9;
          }
        } else if (finaleClock >= 2.16 && finaleClock < 3.12) {
          const u = clamp01((finaleClock - 2.16) / 0.96);
          twinOpacity = 1 - u;
          sep = lerp(42, 0, u);
          tiltDeg = lerp(-4, 0, u);
          twinMix = u;
        }

        if (finaleClock >= 3.12 && !merged) {
          merged = true;
          mainSimRef.current?.kick(12);
        }

        const shineX =
          finaleClock >= 3.1 ? lerp(-50, 140, clamp01((finaleClock - 3.1) / 0.45)) : -80;
        const showLetters = finaleClock >= 3.2;

        mainSimRef.current?.setRotationDeg(tiltDeg);
        twinSimRef.current?.setRotationDeg(-tiltDeg);
        twinSimRef.current?.setTargetLevel(FULL_LEVEL);

        setBuildState((s) => ({
          ...s,
          outline: 1,
          band: 1,
          lid: 1,
          pour: 1,
          tabDrop,
          tabDeg,
          showSlot,
          showLetters,
          shineX,
          sep,
          tiltDeg,
          twinOpacity,
          twinMix,
          squashX,
          squashY,
          clinkBurst,
        }));

        if (finaleClock >= 3.15 && !gateOpened) {
          setLogoDone(true);
          setTimeout(openGate, 80);
        }
        if (finaleClock >= 4.1) {
          return;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      countTween.kill();
    };
  }, [setEntered, setLogoDone]);

  if (gateDismissed) return null;

  return (
    <>
      {/* Cream full-screen preloader gate */}
      <div
        ref={gateRef}
        style={{
          position: "fixed",
          inset: 0,
          background: "var(--paper)",
          zIndex: 95,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          clipPath: "inset(0% 0% 0% 0%)",
        }}
      >
        <div
          ref={gateSlotRef}
          style={{
            width: 120,
            height: 168,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        />

        {/* Big percentage counter */}
        <div
          ref={counterRef}
          style={{
            fontFamily: "var(--font-logo)",
            fontSize: "clamp(42px, 6vw, 64px)",
            fontWeight: 700,
            color: "var(--ink)",
            lineHeight: 1,
            letterSpacing: "-0.03em",
          }}
        >
          0%
        </div>

        {/* Tiny status line */}
        <div
          style={{
            marginTop: 10,
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "rgba(22, 18, 14, 0.58)",
          }}
        >
          {statusText}
        </div>
      </div>

      {/* Flying logo element that launches from gate slot into nav slot */}
      {!entered || !gateDismissed ? (
        <div
          ref={flyingLogoRef}
          style={{
            position: "fixed",
            top: "50%",
            left: "50%",
            marginTop: -120,
            marginLeft: -60,
            width: 120,
            height: 168,
            zIndex: 96,
            pointerEvents: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transformOrigin: "center center",
          }}
        >
          {/* Twin Lager-Blue Can */}
          {buildState.twinOpacity > 0.01 && (
            <div
              style={{
                position: "absolute",
                opacity: buildState.twinOpacity,
                transform: `translate3d(${buildState.sep}px, 0, 0) rotate(${-buildState.tiltDeg}deg) scaleX(-1)`,
              }}
            >
              <CanLogo
                accentColor={buildState.twinMix > 0.5 ? "var(--accent)" : "#2457d6"}
                size={112}
                showLetters={false}
                pourFraction={1}
                outlineProgress={1}
                bandScale={1}
                lidScale={1}
                showSlot={true}
                simRef={twinSimRef}
              />
            </div>
          )}

          {/* Primary Can */}
          <div
            style={{
              position: "relative",
              transform: `translate3d(${-buildState.sep}px, 0, 0) rotate(${buildState.tiltDeg}deg) scale(${buildState.squashX}, ${buildState.squashY})`,
            }}
          >
            <CanLogo
              size={112}
              showLetters={buildState.showLetters}
              pourFraction={buildState.pour}
              outlineProgress={buildState.outline}
              bandScale={buildState.band}
              lidScale={buildState.lid}
              tabDropY={buildState.tabDrop}
              tabOpenDeg={buildState.tabDeg}
              showSlot={buildState.showSlot}
              shineX={buildState.shineX}
              simRef={mainSimRef}
            />
          </div>

          {/* Clink starburst + droplets */}
          {buildState.clinkBurst > 0.02 && (
            <svg
              width="120"
              height="120"
              viewBox="-60 -60 120 120"
              style={{
                position: "absolute",
                top: -20,
                left: 0,
                opacity: buildState.clinkBurst,
                pointerEvents: "none",
              }}
            >
              {Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2;
                const r1 = 16 + (1 - buildState.clinkBurst) * 18;
                const r2 = r1 + 14;
                return (
                  <line
                    key={i}
                    x1={Math.cos(a) * r1}
                    y1={Math.sin(a) * r1}
                    x2={Math.cos(a) * r2}
                    y2={Math.sin(a) * r2}
                    stroke="#f2c464"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>
          )}
        </div>
      ) : null}
    </>
  );
}

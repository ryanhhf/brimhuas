"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef } from "react";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { Stage } from "@/components/Stage";
import { RIG, clamp01, lerp } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

function isDarkColor(hex: string): boolean {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.45;
}

/**
 * Procedural ink splat SVG path: 220 points on a circle + 9 gaussian spikes + 6 flung drops
 */
function buildSplatData(seed: number): { path: string; drops: { cx: number; cy: number; r: number }[] } {
  let s = seed * 317 + 29;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const spikes = Array.from({ length: 9 }, (_, i) => ({
    angle: (i / 9) * Math.PI * 2 + (rand() - 0.5) * 0.45,
    amp: 14 + rand() * 34,
    sigma: 0.09 + rand() * 0.12,
  }));

  const pts: string[] = [];
  const N = 220;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let r = 74 + Math.sin(a * 5 + seed) * 3.5;
    for (const sp of spikes) {
      let da = Math.abs(a - sp.angle);
      if (da > Math.PI) da = Math.PI * 2 - da;
      r += sp.amp * Math.exp(-(da * da) / (2 * sp.sigma * sp.sigma));
    }
    const x = 120 + Math.cos(a) * r;
    const y = 120 + Math.sin(a) * r;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  pts.push("Z");

  const drops = Array.from({ length: 6 }, () => {
    const a = rand() * Math.PI * 2;
    const d = 96 + rand() * 24;
    return {
      cx: 120 + Math.cos(a) * d,
      cy: 120 + Math.sin(a) * d,
      r: 3 + rand() * 5,
    };
  });

  return { path: pts.join(" "), drops };
}

const FLAVOUR_LETTERS = ["F", "L", "A", "V", "O", "U", "R"];

export function FlavourSection() {
  const active = useKilnhouseStore((s) => s.active);
  const deferredActive = useDeferredValue(active);
  const beer = BEERS[deferredActive];

  const wordRef = useRef<HTMLDivElement>(null);
  const splatRefs = useRef<(HTMLDivElement | null)[]>([]);
  const asideRef = useRef<HTMLDivElement>(null);
  const gaugeWrapRef = useRef<HTMLDivElement>(null);
  const gaugeValRef = useRef<HTMLSpanElement>(null);
  const gaugeBarRef = useRef<HTMLDivElement>(null);

  const splats = useMemo(
    () => beer.notes.map((_, idx) => buildSplatData(beer.index * 10 + idx + 1)),
    [beer.index, beer.notes]
  );

  // Position splats cleanly around the can (avoiding overlap)
  const splatPositions = [
    { top: "16%", left: "2%", mobileTop: "14%", mobileLeft: "3%" }, // Note 0: top-left
    { bottom: "11%", right: "2%", mobileTop: "58%", mobileRight: "3%" }, // Note 1: bottom-right
    { bottom: "10%", left: "4%", mobileTop: "68%", mobileLeft: "4%" }, // Note 2: bottom-left
  ];

  useEffect(() => {
    const unsub = subscribeDirector(() => {
      const burst = RIG.progress.burst;
      const orbit = RIG.progress.orbit;

      if (wordRef.current) {
        const tx = -orbit * 140;
        const wdth = lerp(95, 136, orbit);
        wordRef.current.style.transform = `translate3d(${tx}px, 0, 0)`;
        wordRef.current.style.setProperty("--w", wdth.toFixed(1));
        wordRef.current.style.opacity = clamp01(burst * 1.4).toFixed(3);
      }

      splatRefs.current.forEach((el, idx) => {
        if (!el) return;
        const p = clamp01((burst - idx * 0.14) / 0.45);
        const sc = p > 0 ? 0.4 + 0.6 * (1 - Math.pow(1 - p, 3)) : 0.4;
        el.style.opacity = p.toFixed(3);
        el.style.transform = `scale(${sc.toFixed(3)})`;
      });

      if (asideRef.current) {
        const op = clamp01((burst - 0.15) / 0.5);
        asideRef.current.style.opacity = op.toFixed(3);
        asideRef.current.style.transform = `translate3d(${(1 - op) * 24}px, 0, 0)`;
      }
      if (gaugeWrapRef.current) {
        gaugeWrapRef.current.style.opacity = clamp01(burst * 1.6).toFixed(3);
      }
    });

    // Update wind speed gauge ~15 times/sec
    const iv = setInterval(() => {
      if (RIG.progress.burst < 0.05) return;
      const jitter = (Math.random() - 0.5) * 0.6;
      const val = Math.max(18, RIG.wind * 24.4 + jitter);
      if (gaugeValRef.current) {
        gaugeValRef.current.textContent = val.toFixed(1);
      }
      if (gaugeBarRef.current) {
        const pct = Math.min(100, (RIG.wind / 3.6) * 100);
        gaugeBarRef.current.style.width = `${pct.toFixed(1)}%`;
      }
    }, 66);

    return () => {
      unsub();
      clearInterval(iv);
    };
  }, []);

  const tastesSentence = `${beer.notes[0].title.toLowerCase()}, ${beer.notes[1].title.toLowerCase()}, ${beer.notes[2].title.toLowerCase()}. Built to be crushed cold, but it rewards a slow sip too.`;

  return (
    <Stage
      id="flavour"
      heightVh={240}
      back={
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
          }}
        >
          <div
            ref={wordRef}
            data-vel-type
            className="giant-type ink-textured"
            style={{
              display: "flex",
              alignItems: "baseline",
              whiteSpace: "nowrap",
              fontSize: "clamp(94px, 21vw, 310px)",
              color: "var(--accent)",
              opacity: 0,
            }}
          >
            {FLAVOUR_LETTERS.map((ch, idx) => (
              <span
                key={ch}
                style={{
                  fontVariationSettings: `"wdth" calc(var(--w, 100) + var(--vst, 0)), "wght" ${Math.round(
                    220 + (idx / (FLAVOUR_LETTERS.length - 1)) * 680
                  )}`,
                }}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      }
      front={
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: "88px clamp(16px, 3.8vw, 48px) 26px",
          }}
        >
          <span className="section-tag" style={{ opacity: 0.72 }}>
            (03) ON THE PALATE
          </span>

          {/* Top-right aside (hidden on phone) */}
          <div
            ref={asideRef}
            className="kh-desktop-block"
            style={{
              position: "absolute",
              top: 96,
              right: "clamp(20px, 4vw, 52px)",
              maxWidth: 270,
              opacity: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
              <span
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  fontSize: 28,
                }}
              >
                TASTES
              </span>
              <span
                style={{
                  fontFamily: "var(--font-serif)",
                  fontStyle: "italic",
                  fontSize: 26,
                }}
              >
                like
              </span>
            </div>
            <p style={{ margin: "0 0 10px", fontSize: 13, lineHeight: 1.45, opacity: 0.85 }}>
              {tastesSentence}
            </p>
            <div
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: 15,
                color: "var(--accent)",
                fontWeight: 600,
              }}
            >
              pour at {beer.serveTemp}°C →
            </div>
          </div>

          {/* 3 Ink Splats */}
          {beer.notes.map((note, idx) => {
            const splat = splats[idx];
            const pos = splatPositions[idx];
            const darkBg = isDarkColor(note.splatColor);
            const textColor = darkBg ? "#f2ece1" : "#16120e";

            return (
              <div
                key={`${beer.id}-splat-${idx}`}
                ref={(el) => {
                  splatRefs.current[idx] = el;
                }}
                style={{
                  position: "absolute",
                  top: pos.top,
                  bottom: pos.bottom,
                  left: pos.left,
                  right: pos.right,
                  width: "clamp(158px, 19vw, 240px)",
                  height: "clamp(158px, 19vw, 240px)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: 0,
                }}
              >
                <svg
                  viewBox="0 0 240 240"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                  }}
                >
                  <path d={splat.path} fill={note.splatColor} />
                  {splat.drops.map((d, di) => (
                    <circle
                      key={di}
                      cx={d.cx}
                      cy={d.cy}
                      r={d.r}
                      fill={note.splatColor}
                    />
                  ))}
                </svg>

                <div
                  style={{
                    position: "relative",
                    zIndex: 1,
                    textAlign: "center",
                    color: textColor,
                    padding: "0 30px",
                  }}
                >
                  <div
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      fontSize: "clamp(13px, 1.3vw, 17px)",
                      lineHeight: 1.05,
                      marginBottom: 4,
                    }}
                  >
                    {note.title}
                  </div>
                  <div
                    style={{
                      fontSize: "clamp(9.5px, 0.9vw, 11.5px)",
                      lineHeight: 1.25,
                      opacity: 0.9,
                    }}
                  >
                    {note.text}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Bottom-centre Wind Speed Gauge (hidden on phone) */}
          <div
            ref={gaugeWrapRef}
            className="kh-desktop-only"
            style={{
              position: "absolute",
              bottom: 24,
              left: "50%",
              transform: "translateX(-50%)",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              opacity: 0,
            }}
          >
            <div style={{ display: "flex", alignItems: "baseline", gap: 12 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  opacity: 0.72,
                }}
              >
                WIND SPEED
              </span>
              <span
                ref={gaugeValRef}
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  fontSize: "clamp(32px, 3.8vw, 48px)",
                  color: "var(--accent)",
                  lineHeight: 1,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                24.4
              </span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  opacity: 0.72,
                }}
              >
                {beer.windUnit}
              </span>
            </div>
            <div
              style={{
                width: 240,
                height: 2,
                background: "rgba(22,18,14,0.14)",
                borderRadius: 2,
                overflow: "hidden",
              }}
            >
              <div
                ref={gaugeBarRef}
                style={{
                  height: "100%",
                  width: "30%",
                  background: "var(--accent)",
                  transition: "width 0.1s linear",
                }}
              />
            </div>
          </div>
        </div>
      }
    />
  );
}

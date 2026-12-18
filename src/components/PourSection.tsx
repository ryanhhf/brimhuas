"use client";

import React, { useDeferredValue, useEffect, useRef } from "react";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { Stage } from "@/components/Stage";
import { RIG, lerp, smoothstep } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

const POUR_STEPS = [
  { num: "01", text: "Tilt the glass to 45°" },
  { num: "02", text: "Pour hard down the side" },
  { num: "03", text: "Straighten up for the head" },
];

const BOKEH_LIGHTS = [
  { left: "12%", top: "18%", size: 110, op: 0.14 },
  { left: "26%", top: "32%", size: 70, op: 0.11 },
  { left: "72%", top: "16%", size: 130, op: 0.16 },
  { left: "86%", top: "24%", size: 84, op: 0.12 },
  { left: "62%", top: "42%", size: 62, op: 0.09 },
];

export function PourSection() {
  const active = useKilnhouseStore((s) => s.active);
  const deferredActive = useDeferredValue(active);
  const beer = BEERS[deferredActive];

  const backdropRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);
  const pourWordRef = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const fillNumRef = useRef<HTMLSpanElement>(null);
  const headNumRef = useRef<HTMLSpanElement>(null);
  const meterFillRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    return subscribeDirector(() => {
      const taproom = RIG.progress.taproom;
      const pourCopy = RIG.progress.pourCopy;
      const pour = RIG.progress.pour;

      if (backdropRef.current) {
        backdropRef.current.style.opacity = taproom.toFixed(3);
        backdropRef.current.style.visibility = taproom > 0.01 ? "visible" : "hidden";
      }

      if (counterRef.current) {
        const yOff = (1 - taproom) * 140;
        counterRef.current.style.transform = `translate3d(0, ${yOff.toFixed(1)}px, 0)`;
      }

      const fill = smoothstep(0.12, 0.8, pour);
      const head = smoothstep(0.32, 0.96, pour);

      if (pourWordRef.current) {
        const w = lerp(80, 145, fill);
        pourWordRef.current.style.setProperty("--w", w.toFixed(1));
        pourWordRef.current.style.opacity = taproom.toFixed(3);
      }

      if (frontRef.current) {
        frontRef.current.style.opacity = pourCopy.toFixed(3);
      }

      if (fillNumRef.current) {
        fillNumRef.current.textContent = String(Math.round(fill * 100));
      }
      if (headNumRef.current) {
        headNumRef.current.textContent = (head * 1.5).toFixed(1);
      }
      if (meterFillRef.current) {
        meterFillRef.current.style.height = `${(fill * 100).toFixed(1)}%`;
      }

      stepRefs.current.forEach((el, idx) => {
        if (!el) return;
        const thresh = idx === 0 ? 0.05 : idx === 1 ? 0.35 : 0.72;
        const on = pour >= thresh;
        el.style.opacity = on ? "1" : "0.35";
        el.style.borderColor = on
          ? "rgba(255,255,255,0.45)"
          : "rgba(255,255,255,0.12)";
      });
    });
  }, []);

  return (
    <>
      {/* Fixed warm taproom backdrop */}
      <div
        ref={backdropRef}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 4,
          pointerEvents: "none",
          opacity: 0,
          visibility: "hidden",
          background:
            "radial-gradient(circle at 60% 52%, color-mix(in srgb, var(--accent) 45%, #2b160c) 0%, color-mix(in srgb, var(--deep) 78%, #140a05) 65%, #0e0704 100%)",
        }}
      >
        {/* Slanting window-light stripes */}
        <div
          style={{
            position: "absolute",
            inset: "-20%",
            background:
              "repeating-linear-gradient(108deg, rgba(255,235,205,0.04) 0px, rgba(255,235,205,0.04) 48px, transparent 48px, transparent 150px)",
          }}
        />

        {/* Key-light pool behind the glass */}
        <div
          style={{
            position: "absolute",
            right: "18%",
            top: "38%",
            width: "36vw",
            height: "36vw",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(255,210,165,0.22), transparent 68%)",
          }}
        />

        {/* Drifting bokeh bar lights */}
        {BOKEH_LIGHTS.map((b, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: b.left,
              top: b.top,
              width: b.size,
              height: b.size,
              borderRadius: "50%",
              background: "rgba(255, 224, 178, 0.9)",
              opacity: b.op,
              filter: "blur(6px)",
              animation: `floatSlow ${9 + i * 2}s ease-in-out infinite`,
            }}
          />
        ))}

        {/* Polished wood counter sliding up from below */}
        <div
          ref={counterRef}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: "15.5svh",
            background:
              "linear-gradient(180deg, #693b1f 0%, #4b2813 18%, #2e170a 100%)",
            borderTop: "2px solid rgba(255, 210, 165, 0.28)",
            boxShadow: "inset 0 12px 24px rgba(0,0,0,0.45)",
          }}
        />
      </div>

      <Stage
        id="pour"
        heightVh={320}
        back={
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              ref={pourWordRef}
              data-vel-type
              className="giant-type"
              style={{
                fontSize: "clamp(120px, 31vw, 440px)",
                color: "transparent",
                WebkitTextStroke: "2px rgba(255, 240, 220, 0.24)",
                userSelect: "none",
                opacity: 0,
              }}
            >
              POUR
            </div>
          </div>
        }
        front={
          <div
            ref={frontRef}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              padding: "88px clamp(18px, 4vw, 48px) 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              color: "#f2ece1",
              opacity: 0,
            }}
          >
            <div>
              <span
                className="section-tag"
                style={{ color: "rgba(242,236,225,0.7)", letterSpacing: "0.14em" }}
              >
                (05) THE PERFECT POUR
              </span>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 24,
                marginBottom: "clamp(16px, 12vh, 110px)",
              }}
            >
              {/* Left copy + 3 steps */}
              <div style={{ maxWidth: 380 }}>
                <h2
                  data-vel-type
                  className="giant-type"
                  style={{
                    fontSize: "clamp(28px, 4vw, 52px)",
                    margin: "0 0 2px",
                    color: "#ffffff",
                  }}
                >
                  POUR IT LIKE
                </h2>
                <p
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontStyle: "italic",
                    fontSize: "clamp(28px, 3.8vw, 48px)",
                    margin: "0 0 22px",
                    lineHeight: 0.96,
                    color: "#ffffff",
                  }}
                >
                  you mean it
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {POUR_STEPS.map((st, idx) => (
                    <div
                      key={st.num}
                      ref={(el) => {
                        stepRefs.current[idx] = el;
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        paddingBottom: 10,
                        borderBottom: "1px solid rgba(255,255,255,0.14)",
                        opacity: 0.35,
                        transition: "opacity 0.25s ease, border-color 0.25s ease",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: "var(--accent)",
                        }}
                      >
                        {st.num}
                      </span>
                      <span style={{ fontSize: "clamp(13px, 1.3vw, 16px)", fontWeight: 500 }}>
                        {st.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right fill meter & hand note */}
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 16,
                }}
              >
                {/* Vertical fill meter */}
                <div
                  style={{
                    width: 6,
                    height: 150,
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.16)",
                    overflow: "hidden",
                    display: "flex",
                    alignItems: "flex-end",
                  }}
                >
                  <div
                    ref={meterFillRef}
                    style={{
                      width: "100%",
                      height: "0%",
                      background: "var(--accent)",
                      borderRadius: 999,
                    }}
                  />
                </div>

                <div>
                  <div style={{ marginBottom: 10 }}>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.14em",
                        opacity: 0.65,
                      }}
                    >
                      FILL
                    </div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
                      <span
                        ref={fillNumRef}
                        style={{
                          fontFamily: "var(--font-display)",
                          fontWeight: 900,
                          fontSize: "clamp(34px, 4vw, 50px)",
                          lineHeight: 0.9,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        0
                      </span>
                      <span style={{ fontWeight: 800, fontSize: 16 }}>%</span>
                    </div>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.14em",
                        opacity: 0.65,
                      }}
                    >
                      HEAD
                    </div>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                      <span
                        ref={headNumRef}
                        style={{
                          fontFamily: "var(--font-display)",
                          fontWeight: 900,
                          fontSize: "clamp(34px, 4vw, 50px)",
                          lineHeight: 0.9,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        0.0
                      </span>
                      <span style={{ fontWeight: 800, fontSize: 14 }}>cm</span>
                    </div>
                  </div>

                  <div
                    style={{
                      fontFamily: "var(--font-serif)",
                      fontStyle: "italic",
                      fontSize: 15,
                      color: "#ffe2be",
                      opacity: 0.92,
                    }}
                  >
                    {beer.pourNote}
                  </div>
                </div>
              </div>
            </div>
          </div>
        }
      />
    </>
  );
}

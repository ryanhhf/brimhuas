"use client";

import React, { useDeferredValue, useEffect, useRef } from "react";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { Stage } from "@/components/Stage";
import { RIG, lerp } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

export function ChillSection() {
  const active = useKilnhouseStore((s) => s.active);
  const deferredActive = useDeferredValue(active);
  const beer = BEERS[deferredActive];

  const backdropRef = useRef<HTMLDivElement>(null);
  const row1Ref = useRef<HTMLDivElement>(null);
  const row2Ref = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const tempRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    return subscribeDirector(() => {
      const circle = RIG.progress.chillCircle;
      const copy = RIG.progress.chillCopy;
      const frost = RIG.progress.frost;
      const bubbles = RIG.progress.bubbles;

      if (backdropRef.current) {
        backdropRef.current.style.visibility = circle > 0.01 ? "visible" : "hidden";
        backdropRef.current.style.clipPath = `circle(${(circle * 75).toFixed(2)}% at 50% 50%)`;
      }

      if (frontRef.current) {
        frontRef.current.style.opacity = copy.toFixed(3);
      }

      const slideAmt = (frost * 0.4 + bubbles * 0.6) * 240;
      if (row1Ref.current) {
        row1Ref.current.style.transform = `translate3d(${-slideAmt}px, 0, 0)`;
        row1Ref.current.style.opacity = copy.toFixed(3);
      }
      if (row2Ref.current) {
        row2Ref.current.style.transform = `translate3d(${slideAmt - 180}px, 0, 0)`;
        row2Ref.current.style.opacity = copy.toFixed(3);
      }

      if (tempRef.current) {
        const currentTemp = Math.round(lerp(24, beer.serveTemp, Math.min(1, frost * 1.25)));
        tempRef.current.textContent = String(currentTemp);
      }
    });
  }, [beer.serveTemp]);

  return (
    <>
      {/* Fixed icy blue room revealed by circular clip growing from center */}
      <div
        ref={backdropRef}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 4,
          pointerEvents: "none",
          visibility: "hidden",
          clipPath: "circle(0% at 50% 50%)",
          background:
            "radial-gradient(circle at 50% 50%, #7aa0c4 0%, #587da3 55%, #3d5d7d 100%)",
        }}
      >
        {/* Frosted crystal edge sheen + drifting haze */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(circle at 25% 25%, rgba(255,255,255,0.2), transparent 50%), radial-gradient(circle at 75% 80%, rgba(210,236,255,0.22), transparent 55%)",
            boxShadow: "inset 0 0 110px rgba(215, 238, 255, 0.35)",
          }}
        />
      </div>

      <Stage
        id="chill"
        heightVh={230}
        back={
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 8,
              overflow: "hidden",
              userSelect: "none",
            }}
          >
            {/* Row 1: CRACK ✦ POUR ✦ repeat ✦ */}
            <div
              ref={row1Ref}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "0.35em",
                whiteSpace: "nowrap",
                fontSize: "clamp(72px, 14vw, 190px)",
                color: "var(--accent)",
                opacity: 0,
                lineHeight: 0.9,
              }}
            >
              {Array.from({ length: 4 }, (_, i) => (
                <React.Fragment key={i}>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 900 }}>
                    CRACK
                  </span>
                  <span>✦</span>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 900 }}>
                    POUR
                  </span>
                  <span>✦</span>
                  <span style={{ fontFamily: "var(--font-serif)", fontStyle: "italic" }}>
                    repeat
                  </span>
                  <span>✦</span>
                </React.Fragment>
              ))}
            </div>

            {/* Row 2: ICE cold ✦ EMBER ✦ */}
            <div
              ref={row2Ref}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "0.35em",
                whiteSpace: "nowrap",
                fontSize: "clamp(72px, 14vw, 190px)",
                color: "rgba(255,255,255,0.88)",
                opacity: 0,
                lineHeight: 0.9,
              }}
            >
              {Array.from({ length: 4 }, (_, i) => (
                <React.Fragment key={i}>
                  <span style={{ fontFamily: "var(--font-display)", fontWeight: 900 }}>
                    ICE
                  </span>
                  <span style={{ fontFamily: "var(--font-serif)", fontStyle: "italic" }}>
                    cold
                  </span>
                  <span>✦</span>
                  <span
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      WebkitTextStroke: "2px rgba(255,255,255,0.9)",
                      color: "rgba(255,255,255,0.82)",
                    }}
                  >
                    {beer.canWord}
                  </span>
                  <span>✦</span>
                </React.Fragment>
              ))}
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
              padding: "88px clamp(18px, 4vw, 48px) 30px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              color: "#ffffff",
              opacity: 0,
            }}
          >
            <div>
              <span
                className="section-tag"
                style={{ color: "rgba(255,255,255,0.8)", letterSpacing: "0.14em" }}
              >
                (04) SERVED ICE COLD
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 20,
                flexWrap: "wrap",
              }}
            >
              {/* Huge temperature countdown */}
              <div style={{ display: "flex", alignItems: "flex-start" }}>
                <span
                  ref={tempRef}
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 900,
                    fontSize: "clamp(64px, 9vw, 120px)",
                    lineHeight: 0.85,
                    color: "#ffffff",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  24
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 900,
                    fontSize: "clamp(22px, 2.8vw, 34px)",
                    color: "var(--accent)",
                    marginLeft: 4,
                    marginTop: 6,
                  }}
                >
                  °C
                </span>
              </div>

              {/* Bottom-right copy */}
              <div style={{ maxWidth: 340 }}>
                <h2
                  data-vel-type
                  className="giant-type"
                  style={{
                    fontSize: "clamp(24px, 3vw, 36px)",
                    margin: "0 0 2px",
                  }}
                >
                  COLD-CONDITIONED.
                </h2>
                <p
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontStyle: "italic",
                    fontSize: "clamp(22px, 2.6vw, 32px)",
                    margin: "0 0 8px",
                    lineHeight: 1.05,
                  }}
                >
                  Never rushed.
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    lineHeight: 1.5,
                    color: "rgba(255,255,255,0.86)",
                  }}
                >
                  Every batch rests at near-freezing for three weeks before it is
                  canned, so it stays bright, crisp and fizzy from the first sip to
                  the last.
                </p>
              </div>
            </div>
          </div>
        }
      />
    </>
  );
}

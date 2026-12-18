"use client";

import React, { useDeferredValue, useEffect, useRef } from "react";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { Stage } from "@/components/Stage";
import { RIG, clamp01 } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

export function DiveSection() {
  const active = useKilnhouseStore((s) => s.active);
  const deferredActive = useDeferredValue(active);
  const beer = BEERS[deferredActive];

  const hintRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const diveWordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return subscribeDirector(() => {
      const dive = RIG.progress.dive;
      const deep = RIG.progress.deep;
      const spot = RIG.progress.spot;

      if (hintRef.current) {
        const op = clamp01(1 - dive * 3.5);
        hintRef.current.style.opacity = op.toFixed(3);
      }
      if (copyRef.current) {
        const inOp = clamp01((dive - 0.35) / 0.35);
        const outOp = 1 - clamp01(spot * 2.2);
        const op = inOp * outOp;
        copyRef.current.style.opacity = op.toFixed(3);
        copyRef.current.style.transform = `translate3d(0, ${(1 - inOp) * 28}px, 0)`;
      }
      if (diveWordRef.current) {
        const fade = 1 - clamp01(deep * 0.65) - clamp01(spot * 1.8);
        diveWordRef.current.style.opacity = Math.max(0, fade).toFixed(3);
      }
    });
  }, []);

  return (
    <Stage
      id="dive"
      heightVh={300}
      back={
        <div
          ref={diveWordRef}
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            data-vel-type
            className="giant-type ink-textured"
            style={{
              fontSize: "clamp(110px, 28vw, 390px)",
              color: "var(--accent)",
              userSelect: "none",
            }}
          >
            DIVE
          </div>
          <div
            style={{
              fontFamily: "var(--font-serif)",
              fontStyle: "italic",
              fontSize: "clamp(64px, 12vw, 170px)",
              color: "var(--ink)",
              marginTop: "-0.16em",
              opacity: 0.72,
              userSelect: "none",
            }}
          >
            in.
          </div>
        </div>
      }
      front={
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            padding: "88px clamp(18px, 4vw, 54px) 34px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          {/* Top-left tag */}
          <div>
            <span className="section-tag section-tag-pill">(01) DIVE IN</span>
          </div>

          {/* Underwater copy on left (bottom-left on phone) */}
          <div
            ref={copyRef}
            style={{
              maxWidth: 460,
              color: "#f2ece1",
              opacity: 0,
              marginBottom: "clamp(16px, 8vh, 84px)",
            }}
          >
            <p
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: "clamp(17px, 2vw, 24px)",
                margin: "0 0 8px",
                opacity: 0.92,
              }}
            >
              unfiltered · unpasteurised · alive —
            </p>
            <h2
              data-vel-type
              className="giant-type"
              style={{
                fontSize: "clamp(32px, 4.8vw, 62px)",
                margin: "0 0 2px",
                letterSpacing: "-0.02em",
                color: "#ffffff",
              }}
            >
              TANK TO FRIDGE
            </h2>
            <p
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: "clamp(26px, 3.6vw, 48px)",
                margin: "0 0 14px",
                lineHeight: 1.02,
                color: "#ffffff",
              }}
            >
              in days, not months
            </p>
            <p
              style={{
                margin: 0,
                fontSize: "clamp(13px, 1.25vw, 16px)",
                lineHeight: 1.55,
                maxWidth: 380,
                color: "rgba(255,255,255,0.86)",
              }}
            >
              We brew small, can it the day it&apos;s ready and send it out within the
              week. Nothing filtered out, nothing cooked off. Open a can of{" "}
              {beer.name} and it tastes the way it did in our tanks.
            </p>
          </div>

          {/* Bottom rising hint */}
          <div
            ref={hintRef}
            style={{
              position: "absolute",
              bottom: 24,
              left: "50%",
              transform: "translateX(-50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
              color: "var(--ink)",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                fontSize: 13,
                opacity: 0.72,
              }}
            >
              keep going, it&apos;s rising
            </span>
            <span
              style={{
                width: 2,
                height: 28,
                background: "var(--accent)",
                borderRadius: 2,
                transformOrigin: "top center",
                animation: "dripPulse 1.8s ease-in-out infinite",
              }}
            />
          </div>
        </div>
      }
    />
  );
}

"use client";

import React, { useEffect, useRef } from "react";
import { RIG, damp } from "@/lib/rig";

export interface LogoSimHandle {
  kick: (amount?: number) => void;
  setTargetLevel: (level: number) => void;
  setAmplitude: (amp: number) => void;
  setRotationDeg: (deg: number) => void;
}

interface CanLogoProps {
  accentColor?: string;
  size?: number;
  showLetters?: boolean;
  pourFraction?: number; // 0..1 brand colour region pouring down from top
  outlineProgress?: number; // 0..1
  bandScale?: number;
  lidScale?: number;
  tabDropY?: number;
  tabOpenDeg?: number;
  showSlot?: boolean;
  shineX?: number; // -60..160
  simRef?: React.MutableRefObject<LogoSimHandle | null>;
  className?: string;
}

const BUBBLE_SEEDS = Array.from({ length: 9 }, (_, i) => ({
  x: 24 + ((i * 19) % 52),
  y: 45 + ((i * 23) % 75),
  r: 1.6 + (i % 3) * 0.9,
  speed: 16 + (i % 4) * 7,
  phase: i * 0.9,
}));

export function CanLogo({
  accentColor = "var(--accent, #d23a22)",
  size = 120,
  showLetters = true,
  pourFraction = 1,
  outlineProgress = 1,
  bandScale = 1,
  lidScale = 1,
  tabDropY = 0,
  tabOpenDeg = 0,
  showSlot = false,
  shineX = -80,
  simRef,
  className = "",
}: CanLogoProps) {
  const pathARef = useRef<SVGPathElement>(null);
  const pathBRef = useRef<SVGPathElement>(null);
  const bubblesRef = useRef<(SVGCircleElement | null)[]>([]);

  const simState = useRef({
    targetLevel: 44, // Y coord inside viewBox (lower Y = fuller; empty=126, full=44)
    level: 126,
    baseAmp: 5,
    kick: 0,
    slope: 0,
    slopeVel: 0,
    canRotRad: 0,
    phase: 0,
  });

  useEffect(() => {
    if (simRef) {
      simRef.current = {
        kick: (amt = 10) => {
          simState.current.kick = Math.min(18, simState.current.kick + amt);
        },
        setTargetLevel: (lvl: number) => {
          simState.current.targetLevel = lvl;
        },
        setAmplitude: (amp: number) => {
          simState.current.baseAmp = amp;
        },
        setRotationDeg: (deg: number) => {
          simState.current.canRotRad = (deg * Math.PI) / 180;
        },
      };
    }
  }, [simRef]);

  useEffect(() => {
    let raf = 0;
    let lastT = performance.now();
    const bPos = BUBBLE_SEEDS.map((b) => ({ ...b }));

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;

      const s = simState.current;
      s.phase += dt;

      const targetSlope =
        Math.tan(-s.canRotRad) +
        Math.max(-0.22, Math.min(0.22, RIG.vel * -0.00006));
      s.slopeVel += (targetSlope - s.slope) * 70 * dt - s.slopeVel * 6 * dt;
      s.slope += s.slopeVel * dt;
      s.kick *= Math.exp(-2.2 * dt);

      const amp = s.baseAmp + s.kick + Math.min(9, Math.abs(s.slopeVel) * 12);
      s.level = damp(s.level, s.targetLevel, 5, dt);

      // Build wave paths across body (x: 10..90, bottom y=132)
      const buildWavePath = (freq: number, phaseMul: number, ampMul: number) => {
        let d = "";
        for (let x = 10; x <= 90; x += 5) {
          const dx = x - 50;
          const y =
            s.level +
            s.slope * dx +
            amp * ampMul * Math.sin(x * freq + s.phase * phaseMul);
          d += x === 10 ? `M ${x} ${y.toFixed(2)}` : ` L ${x} ${y.toFixed(2)}`;
        }
        d += " L 90 138 L 10 138 Z";
        return d;
      };

      if (pathARef.current) {
        pathARef.current.setAttribute("d", buildWavePath(0.11, 2.3, 1.0));
      }
      if (pathBRef.current) {
        pathBRef.current.setAttribute("d", buildWavePath(0.14, -2.3, 0.6));
      }

      // Rising bubbles
      for (let i = 0; i < bPos.length; i++) {
        const b = bPos[i];
        b.y -= b.speed * dt;
        if (b.y < s.level + 4) {
          b.y = 128;
        }
        const el = bubblesRef.current[i];
        if (el) {
          const bx = b.x + Math.sin(s.phase * 3 + b.phase) * 2.5;
          const fade = Math.max(0, Math.min(1, (b.y - s.level) / 14));
          el.setAttribute("cx", bx.toFixed(2));
          el.setAttribute("cy", b.y.toFixed(2));
          el.setAttribute("opacity", (0.65 * fade).toFixed(2));
        }
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);

  const bodyClipId = React.useId();
  const outlineLen = 360;
  const dashOffset = outlineLen * (1 - outlineProgress);

  return (
    <svg
      width={size}
      height={Math.round(size * 1.4)}
      viewBox="0 0 100 140"
      className={className}
      style={{ overflow: "visible", display: "block" }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={bodyClipId}>
          {/* Chamfered can body path */}
          <path d="M 22 22 L 78 22 L 84 34 L 84 122 Q 84 130 76 130 L 24 130 Q 16 130 16 122 L 16 34 Z" />
        </clipPath>
      </defs>

      {/* Clipped interior */}
      <g clipPath={`url(#${bodyClipId})`}>
        {/* Paper-white base */}
        <rect x="14" y="20" width="72" height="114" fill="#f2ece1" />

        {/* Brand-colour region pouring down from top */}
        <rect
          x="14"
          y="20"
          width="72"
          height={114 * Math.max(0, Math.min(1, pourFraction))}
          fill={accentColor}
        />

        {/* Two wavy cream-gold liquid layers */}
        <path ref={pathBRef} fill="#f2c464" opacity="0.65" />
        <path ref={pathARef} fill="#f7e7c4" opacity="0.88" />

        {/* 9 rising bubbles */}
        {BUBBLE_SEEDS.map((b, idx) => (
          <circle
            key={idx}
            ref={(el) => {
              bubblesRef.current[idx] = el;
            }}
            cx={b.x}
            cy={b.y}
            r={b.r}
            fill="#ffffff"
          />
        ))}

        {/* White shine bar */}
        <rect
          x="22"
          y="24"
          width="7"
          height="102"
          rx="3.5"
          fill="#ffffff"
          opacity="0.34"
        />

        {/* Dynamic shine sweep */}
        <rect
          x={shineX}
          y="10"
          width="24"
          height="135"
          transform="skewX(-18)"
          fill="rgba(255,255,255,0.48)"
        />
      </g>

      {/* Bottom band */}
      <g
        transform={`translate(50, 127) scale(${bandScale}) translate(-50, -127)`}
      >
        <rect x="20" y="124" width="60" height="7" rx="3.5" fill="#16120e" />
      </g>

      {/* Lid strip */}
      <g
        transform={`translate(50, 20) scale(${lidScale}) translate(-50, -20)`}
      >
        <rect
          x="20"
          y="16"
          width="60"
          height="7"
          rx="3.5"
          fill="#d9dfe5"
          stroke="#16120e"
          strokeWidth="2.4"
        />
        {showSlot && (
          <path
            d="M 42 19 Q 50 15 58 19"
            fill="none"
            stroke="#16120e"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
      </g>

      {/* Pull-tab */}
      <g
        transform={`translate(52, ${14 + tabDropY}) rotate(${tabOpenDeg}, 0, 4)`}
      >
        <rect
          x="-7"
          y="-2"
          width="14"
          height="7"
          rx="3.5"
          fill="#d9dfe5"
          stroke="#16120e"
          strokeWidth="2"
        />
      </g>

      {/* Can outline drawn on */}
      <path
        d="M 22 22 L 78 22 L 84 34 L 84 122 Q 84 130 76 130 L 24 130 Q 16 130 16 122 L 16 34 Z"
        fill="none"
        stroke="#16120e"
        strokeWidth="3.2"
        strokeLinejoin="round"
        strokeDasharray={outlineLen}
        strokeDashoffset={dashOffset}
      />

      {/* Sticker wordmark "Brim" over "haus" */}
      {showLetters && (
        <g style={{ fontFamily: "var(--font-logo)" }} textAnchor="middle">
          {/* Thick paper stroke underneath */}
          <text
            x="50"
            y="72"
            fontSize="26"
            fontWeight="700"
            fill="#f2ece1"
            stroke="#f2ece1"
            strokeWidth="7"
            strokeLinejoin="round"
          >
            Brim
          </text>
          <text x="50" y="72" fontSize="26" fontWeight="700" fill={accentColor}>
            Brim
          </text>

          <text
            x="50"
            y="94"
            fontSize="17"
            fontWeight="700"
            fill="#f2ece1"
            stroke="#f2ece1"
            strokeWidth="5.5"
            strokeLinejoin="round"
          >
            haus
          </text>
          <text x="50" y="94" fontSize="17" fontWeight="700" fill="#d49b27">
            haus
          </text>
        </g>
      )}
    </svg>
  );
}

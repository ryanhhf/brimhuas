"use client";

import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { BeerScene } from "@/three/BeerScene";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { VIEW } from "@/lib/view";
import { RIG } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

function roundToQuarter(v: number): number {
  return Math.round(v * 4) / 4;
}

export function SceneCanvas() {
  const entered = useKilnhouseStore((s) => s.entered);
  const isMobile = typeof window !== "undefined" ? VIEW.isMobile : false;
  const nativeDpr =
    typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
  const maxDpr = Math.min(2, nativeDpr);
  const startDpr = isMobile ? Math.min(1.6, maxDpr) : maxDpr;
  const floorDpr = isMobile ? 1.25 : 1;

  const [dpr, setDpr] = useState(startDpr);
  const [flipFlops, setFlipFlops] = useState(0);
  const [sleeping, setSleeping] = useState(false);

  // Sleep render loop when scrolled past the range section
  useEffect(() => {
    return subscribeDirector(() => {
      const shouldSleep = VIEW.y > RIG.rangeEnd + 0.25 * VIEW.height;
      setSleeping((prev) => (prev === shouldSleep ? prev : shouldSleep));
    });
  }, []);

  // Turn off shader error checking in production for performance
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (THREE as any).ShaderChunk && void 0;
    }
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      <Canvas
        dpr={dpr}
        frameloop={sleeping ? "never" : "always"}
        camera={{ position: [0, 0.35, 10], fov: 30, near: 0.1, far: 100 }}
        gl={{
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.NeutralToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          if (process.env.NODE_ENV === "production") {
            gl.debug.checkShaderErrors = false;
          }
        }}
      >
        {entered && flipFlops < 3 && (
          <PerformanceMonitor
            onChange={({ factor }) => {
              const target = roundToQuarter(
                floorDpr + (maxDpr - floorDpr) * factor
              );
              setDpr((prev) => {
                if (Math.abs(prev - target) > 0.05) {
                  setFlipFlops((f) => {
                    const next = f + 1;
                    if (next >= 3) return next;
                    return next;
                  });
                  return target;
                }
                return prev;
              });
            }}
            onFallback={() => {
              setFlipFlops(3);
              setDpr(floorDpr);
            }}
          />
        )}
        <BeerScene />
      </Canvas>
    </div>
  );
}

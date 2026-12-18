"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { BEERS, Beer, formatINR } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { CAN_HEIGHT, clamp01, lerp } from "@/lib/rig";
import { getCanGeometries } from "@/three/canGeometry";
import { getCachedLabel, paintBeerLabelSync } from "@/three/labelPainter";
import { createMetalMaterial } from "@/three/labelMaterial";
import { flyToCart } from "@/lib/flyToCart";
import { VIEW } from "@/lib/view";

interface PackItem {
  key: number;
  beer: Beer;
  slot: number;
  from: "tile" | "drag";
  addedAt: number;
  leftAt: number | null;
}

function packPrice(sum: number): number {
  if (sum <= 0) return 0;
  return Math.ceil((sum * 0.88 + 1) / 10) * 10 - 1;
}

function createKraftTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#b88e58";
  ctx.fillRect(0, 0, 512, 256);

  // Kraft fibres
  let s = 55;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(90, 58, 22, 0.14)" : "rgba(235, 205, 160, 0.14)";
    ctx.fillRect(rand() * 512, rand() * 256, 2 + rand() * 8, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFrontPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#ba9059";
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle fibres
  let s = 91;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 1000; i++) {
    ctx.fillStyle = "rgba(85, 55, 20, 0.1)";
    ctx.fillRect(rand() * 1024, rand() * 256, 4 + rand() * 10, 1.5);
  }

  // Printed headline + 6 beer-colour dots
  ctx.fillStyle = "#16120e";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 72px "Big Shoulders Display", sans-serif`;
  ctx.fillText("THE BRIMHAUS SIX", 512, 128);

  ctx.font = `700 20px "Inter Tight", sans-serif`;
  ctx.fillStyle = "rgba(22,18,14,0.68)";
  ctx.fillText("6 × 500 ML  ·  PACKED BY YOU  ·  BREWED IN BENGALURU", 512, 198);

  // Dots flanking headline
  [0, 1, 2].forEach((i) => {
    ctx.fillStyle = BEERS[i].colors.accent;
    ctx.beginPath();
    ctx.arc(215 + i * 24, 128, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = BEERS[i + 3].colors.accent;
    ctx.beginPath();
    ctx.arc(760 + i * 24, 128, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function SixPackCarrierScene({
  items,
  nudgeSignal,
  hopSignal,
}: {
  items: PackItem[];
  nudgeSignal: number;
  hopSignal: number;
}) {
  const carrierGroupRef = useRef<THREE.Group>(null);
  const canSlotRefs = useRef<(THREE.Group | null)[]>([]);

  const geoms = useMemo(() => getCanGeometries(), []);
  const kraftTex = useMemo(() => createKraftTexture(), []);
  const frontTex = useMemo(() => createFrontPanelTexture(), []);

  // Scalloped front panel shape
  const frontBoardGeom = useMemo(() => {
    const w = 4.52;
    const h = 0.92;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h);
    // 6 gentle scallops along top edge
    const cellW = w / 6;
    for (let i = 5; i >= 0; i--) {
      const x1 = -w / 2 + (i + 0.5) * cellW;
      const x0 = -w / 2 + i * cellW;
      shape.quadraticCurveTo(x1, h - 0.16, x0, h);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false });
    // Remap UVs cleanly to [0..1]
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / h);
    }
    return g;
  }, []);

  // Handle board with hand hole
  const handleBoardGeom = useMemo(() => {
    const w = 2.0;
    const h = 2.45;
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2 - 0.14, h - 0.25);
    shape.quadraticCurveTo(w / 2 - 0.2, h, w / 2 - 0.45, h);
    shape.lineTo(-w / 2 + 0.45, h);
    shape.quadraticCurveTo(-w / 2 + 0.2, h, -w / 2 + 0.14, h - 0.25);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-0.42, h - 0.52);
    hole.lineTo(0.42, h - 0.52);
    hole.quadraticCurveTo(0.55, h - 0.4, 0.42, h - 0.28);
    hole.lineTo(-0.42, h - 0.28);
    hole.quadraticCurveTo(-0.55, h - 0.4, -0.42, h - 0.52);
    shape.holes.push(hole);

    return new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
  }, []);

  const beerMaterials = useMemo(() => {
    return BEERS.map((beer) => {
      const painted = getCachedLabel(beer.id) ?? paintBeerLabelSync(beer);
      const labelMat = new THREE.MeshPhysicalMaterial({
        map: painted.texture,
        metalness: 0.15,
        roughness: 0.24,
        clearcoat: 0.9,
      });
      const shoulderMat = createMetalMaterial("#d9dfe5");
      const metalMat = createMetalMaterial(beer.colors.lid);
      return { labelMat, shoulderMat, metalMat };
    });
  }, []);

  const kraftMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: kraftTex, roughness: 0.85, metalness: 0 }),
    [kraftTex]
  );
  const frontMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.85, metalness: 0 }),
    [frontTex]
  );

  const animRef = useRef({ nudge: 0, hop: 0 });
  const prevNudge = useRef(nudgeSignal);
  const prevHop = useRef(hopSignal);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const now = performance.now() / 1000;

    if (nudgeSignal !== prevNudge.current) {
      prevNudge.current = nudgeSignal;
      animRef.current.nudge = 1;
    }
    if (hopSignal !== prevHop.current) {
      prevHop.current = hopSignal;
      animRef.current.hop = 1;
    }

    if (carrierGroupRef.current) {
      let shakeX = 0;
      if (animRef.current.nudge > 0.01) {
        animRef.current.nudge = Math.max(0, animRef.current.nudge - dt * 2.8);
        shakeX = Math.sin(animRef.current.nudge * Math.PI * 6) * 0.14 * animRef.current.nudge;
      }
      let hopY = 0;
      if (animRef.current.hop > 0.01) {
        animRef.current.hop = Math.max(0, animRef.current.hop - dt * 1.25);
        hopY = Math.abs(Math.sin(animRef.current.hop * Math.PI * 2)) * 0.42;
      }

      carrierGroupRef.current.position.set(shakeX, -0.82 + hopY, 0);
      carrierGroupRef.current.rotation.set(0.08, -0.14, shakeX * 0.12);
    }

    // Animate packed cans inside the 6 slots
    items.forEach((it, idx) => {
      const grp = canSlotRefs.current[idx];
      if (!grp) return;

      const cellX = -1.85 + it.slot * 0.74;
      const baseY = CAN_HEIGHT * 0.52;

      if (it.leftAt !== null) {
        const u = clamp01((now - it.leftAt) / 0.45);
        grp.position.set(cellX, baseY + u * 1.4, 0.2 * u);
        grp.rotation.y = u * Math.PI;
        grp.scale.setScalar(Math.max(0.01, 1 - u));
        return;
      }

      const age = now - it.addedAt;
      const p = clamp01(age / 0.85);
      if (p < 0.68) {
        const u = p / 0.68;
        const startX = it.from === "drag" ? 0 : -3.4;
        const x = lerp(startX, cellX, 1 - Math.pow(1 - u, 3));
        const y = lerp(baseY + 1.35, baseY + 0.5, u) + Math.sin(Math.PI * u) * 0.75;
        grp.position.set(x, y, 0.25 * (1 - u));
        grp.rotation.set(0, (1 - u) * Math.PI * 2, (1 - u) * 0.35);
        grp.scale.setScalar(lerp(0.6, 1, u));
      } else {
        const b = (p - 0.68) / 0.32;
        const drop = Math.abs(Math.cos(b * Math.PI * 1.5)) * (1 - b) * 0.45;
        grp.position.set(cellX, baseY + drop, 0);
        grp.rotation.set(0, 0, 0);
        grp.scale.setScalar(1);
      }
    });
  });

  return (
    <>
      <ambientLight intensity={0.65} />
      <directionalLight position={[4, 6, 6]} intensity={1.7} color="#fff7eb" />
      <directionalLight position={[-5, 3, 4]} intensity={0.9} color="#ddeaff" />

      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 6, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          position={[6, 1, 3]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[3, 10, 1]}
        />
      </Environment>

      <group ref={carrierGroupRef} position={[0, -0.82, 0]} rotation={[0.08, -0.14, 0]}>
        {/* Handle board behind cans */}
        <mesh geometry={handleBoardGeom} material={kraftMat} position={[0, 0.04, -0.22]} />

        {/* Base & Back wall */}
        <mesh material={kraftMat} position={[0, 0.02, 0]}>
          <boxGeometry args={[4.56, 0.06, 0.86]} />
        </mesh>
        <mesh material={kraftMat} position={[0, 0.46, -0.4]}>
          <boxGeometry args={[4.56, 0.9, 0.05]} />
        </mesh>

        {/* Dividers between cells */}
        {[-1.48, -0.74, 0, 0.74, 1.48].map((dx, i) => (
          <mesh key={i} material={kraftMat} position={[dx, 0.44, 0]}>
            <boxGeometry args={[0.03, 0.84, 0.82]} />
          </mesh>
        ))}

        {/* Packed cans */}
        {items.map((it, idx) => {
          const mats = beerMaterials[it.beer.index];
          return (
            <group
              key={it.key}
              ref={(el) => {
                canSlotRefs.current[idx] = el;
              }}
            >
              <mesh geometry={geoms.label} material={mats.labelMat} />
              <mesh geometry={geoms.shoulder} material={mats.shoulderMat} />
              <mesh geometry={geoms.metal} material={mats.metalMat} />
            </group>
          );
        })}

        {/* Front scalloped kraft panel */}
        <mesh geometry={frontBoardGeom} material={frontMat} position={[0, 0, 0.4]} />
      </group>
    </>
  );
}

let packSeq = 1;

export function SixPackSection() {
  const showToast = useKilnhouseStore((s) => s.showToast);

  // Pre-seed with 6 varied cans matching screenshot 14 or empty? Let's start empty or with 1?
  // Prompt 15 says: "The button reads 'Pick 6 cans' -> 'Pick N more' -> 'Add the six-pack →' -> 'Packed! In your cart ✓'"
  // Starting empty lets the user enjoy filling it or tapping "One of each" / "Surprise me"!
  const [items, setItems] = useState<PackItem[]>([]);
  const [nudgeSignal, setNudgeSignal] = useState(0);
  const [hopSignal, setHopSignal] = useState(0);
  const [packedDone, setPackedDone] = useState(false);

  const [mountCanvas, setMountCanvas] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Lazy mount second canvas 2.5s after entry or when near viewport; render only while visible
  useEffect(() => {
    const timer = setTimeout(() => setMountCanvas(true), 2200);
    const io = new IntersectionObserver(
      (entries) => {
        const ent = entries[0];
        if (!ent) return;
        setIsVisible(ent.isIntersecting);
        if (ent.isIntersecting) setMountCanvas(true);
      },
      { rootMargin: "200px 0px" }
    );
    if (sectionRef.current) io.observe(sectionRef.current);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, []);

  // Mini painted label previews for the 6 tiles
  const [tilePreviews, setTilePreviews] = useState<string[]>([]);
  useEffect(() => {
    document.fonts.ready.then(() => {
      const urls = BEERS.map((beer) => {
        const painted = getCachedLabel(beer.id) ?? paintBeerLabelSync(beer);
        const c = document.createElement("canvas");
        c.width = 92;
        c.height = 172;
        const ctx = c.getContext("2d")!;
        ctx.beginPath();
        ctx.roundRect(10, 4, 72, 164, 8);
        ctx.clip();

        // Metallic rims
        ctx.fillStyle = "#c9d0d6";
        ctx.fillRect(10, 4, 72, 16);
        ctx.fillRect(10, 152, 72, 16);

        const src = painted.canvas;
        for (let x = 0; x < 72; x++) {
          const nx = ((x + 0.5) / 72) * 2 - 1;
          const u = 0.5 + (Math.asin(nx * 0.96) / Math.PI) * 0.44;
          const sx = Math.floor(u * src.width);
          ctx.drawImage(src, sx, 0, 2, src.height, 10 + x, 18, 1.2, 136);
        }
        const shade = ctx.createLinearGradient(10, 0, 82, 0);
        shade.addColorStop(0, "rgba(0,0,0,0.35)");
        shade.addColorStop(0.25, "rgba(255,255,255,0.22)");
        shade.addColorStop(0.8, "rgba(0,0,0,0.08)");
        shade.addColorStop(1, "rgba(0,0,0,0.35)");
        ctx.fillStyle = shade;
        ctx.fillRect(10, 4, 72, 164);

        return c.toDataURL("image/png");
      });
      setTilePreviews(urls);
    });
  }, []);

  const activeItems = useMemo(() => items.filter((i) => i.leftAt === null), [items]);
  const countsByBeer = useMemo(() => {
    const map: Record<string, number> = {};
    for (const it of activeItems) {
      map[it.beer.id] = (map[it.beer.id] ?? 0) + 1;
    }
    return map;
  }, [activeItems]);

  const rawSum = activeItems.reduce((acc, it) => acc + it.beer.price, 0);
  const finalPrice = packPrice(rawSum);

  const nudge = useCallback(() => {
    setNudgeSignal((v) => v + 1);
    if (btnRef.current && !VIEW.reducedMotion) {
      btnRef.current.animate(
        [
          { transform: "translateX(0)" },
          { transform: "translateX(-8px)" },
          { transform: "translateX(8px)" },
          { transform: "translateX(-5px)" },
          { transform: "translateX(0)" },
        ],
        { duration: 360, easing: "ease-out" }
      );
    }
  }, []);

  const addBeer = useCallback(
    (beer: Beer, from: "tile" | "drag" = "tile") => {
      setPackedDone(false);
      setItems((prev) => {
        const live = prev.filter((i) => i.leftAt === null);
        if (live.length >= 6) {
          setTimeout(nudge, 0);
          return prev;
        }
        const usedSlots = new Set(live.map((i) => i.slot));
        let slot = 0;
        while (usedSlots.has(slot) && slot < 6) slot++;

        const now = performance.now() / 1000;
        return [
          ...prev,
          { key: ++packSeq, beer, slot, from, addedAt: now, leftAt: null },
        ];
      });
    },
    [nudge]
  );

  const removeLastOrSlot = (slotIdx?: number) => {
    setPackedDone(false);
    const now = performance.now() / 1000;
    setItems((prev) => {
      const live = prev.filter((i) => i.leftAt === null);
      if (live.length === 0) return prev;
      const target =
        slotIdx !== undefined
          ? live.find((i) => i.slot === slotIdx)
          : live[live.length - 1];
      if (!target) return prev;
      return prev.map((it) => (it.key === target.key ? { ...it, leftAt: now } : it));
    });
    setTimeout(() => {
      setItems((prev) => prev.filter((it) => it.leftAt === null));
    }, 480);
  };

  const handleOneOfEach = () => {
    const liveIds = new Set(activeItems.map((i) => i.beer.id));
    const missing = BEERS.filter((b) => !liveIds.has(b.id));
    const queue = [...missing, ...BEERS].slice(0, Math.max(0, 6 - activeItems.length));
    queue.forEach((b, i) => {
      setTimeout(() => addBeer(b, "tile"), i * 110);
    });
  };

  const handleSurpriseMe = () => {
    const needed = Math.max(0, 6 - activeItems.length);
    for (let i = 0; i < needed; i++) {
      const randBeer = BEERS[Math.floor(Math.random() * BEERS.length)];
      setTimeout(() => addBeer(randBeer, "tile"), i * 110);
    }
  };

  const handleEmptyIt = () => {
    const now = performance.now() / 1000;
    setPackedDone(false);
    setItems((prev) => prev.map((it) => ({ ...it, leftAt: now })));
    setTimeout(() => setItems([]), 480);
  };

  const handleCheckout = () => {
    if (activeItems.length < 6) {
      nudge();
      return;
    }
    setHopSignal((v) => v + 1);

    const trayRect = trayRef.current?.getBoundingClientRect();
    activeItems.forEach((it, k) => {
      setTimeout(() => {
        const slotRect = trayRect
          ? new DOMRect(
              trayRect.left + ((it.slot + 0.5) / 6) * trayRect.width - 24,
              trayRect.top + trayRect.height * 0.45,
              48,
              96
            )
          : null;
        flyToCart(slotRect, it.beer, true);
      }, 650 + k * 70);
    });

    setTimeout(() => {
      setPackedDone(true);
      showToast(
        `Your six-pack is in the cart: 6 cans for ${formatINR(finalPrice)}`
      );
    }, 650 + activeItems.length * 70 + 300);
  };

  // Drag from tile -> carrier (mouse/pen only)
  const dragRef = useRef<{ beer: Beer; el: HTMLImageElement; moved: boolean; sx: number; sy: number } | null>(null);
  const swallowClickRef = useRef(false);

  const onTilePointerDown = (beer: Beer, previewUrl: string | undefined, e: React.PointerEvent) => {
    if (e.pointerType === "touch" || !previewUrl) return;
    const sx = e.clientX;
    const sy = e.clientY;
    const img = document.createElement("img");
    img.src = previewUrl;
    img.style.position = "fixed";
    img.style.width = "48px";
    img.style.height = "90px";
    img.style.pointerEvents = "none";
    img.style.zIndex = "92";
    img.style.display = "none";
    document.body.appendChild(img);
    dragRef.current = { beer, el: img, moved: false, sx, sy };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dist = Math.hypot(e.clientX - d.sx, e.clientY - d.sy);
      if (!d.moved && dist > 6) {
        d.moved = true;
        d.el.style.display = "block";
      }
      if (d.moved) {
        d.el.style.left = `${e.clientX - 24}px`;
        d.el.style.top = `${e.clientY - 45}px`;
      }
    };
    const onUp = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      if (d.moved) {
        swallowClickRef.current = true;
        setTimeout(() => {
          swallowClickRef.current = false;
        }, 50);
        const r = trayRef.current?.getBoundingClientRect();
        if (
          r &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          addBeer(d.beer, "drag");
        }
      }
      d.el.remove();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [addBeer]);

  const remaining = 6 - activeItems.length;
  const buttonLabel = packedDone
    ? "Packed! In your cart ✓"
    : activeItems.length === 0
    ? "Pick 6 cans"
    : remaining > 0
    ? `Pick ${remaining} more`
    : "Add the six-pack →";

  return (
    <section
      id="six-pack"
      ref={sectionRef}
      style={{
        position: "relative",
        zIndex: 15,
        background: "var(--paper)",
        padding: "clamp(12px, 3vw, 32px)",
      }}
    >
      <div
        style={{
          position: "relative",
          maxWidth: 1380,
          margin: "0 auto",
          borderRadius: 28,
          background:
            "radial-gradient(circle at 76% 42%, rgba(210, 58, 34, 0.14) 0%, #16120e 58%)",
          color: "#f2ece1",
          padding: "clamp(20px, 3.5vw, 44px)",
          overflow: "hidden",
          minHeight: "min(92svh, 760px)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Spinning "ANY SIX ✦ ANY MIX ✦" stamp */}
        <div
          className="kh-desktop-only"
          style={{
            position: "absolute",
            top: 24,
            right: 28,
            width: 84,
            height: 84,
            borderRadius: "50%",
            background: "var(--accent)",
            color: "#ffffff",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            boxShadow: "0 10px 24px rgba(0,0,0,0.3)",
          }}
        >
          <svg
            viewBox="0 0 100 100"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              animation: "spinSlow 16s linear infinite",
            }}
          >
            <defs>
              <path
                id="sixpack-stamp"
                d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
              />
            </defs>
            <text
              fill="#ffffff"
              fontSize="8.2"
              fontWeight="800"
              letterSpacing="1.6"
            >
              <textPath href="#sixpack-stamp">
                ANY SIX ✦ ANY MIX ✦ ANY SIX ✦
              </textPath>
            </text>
          </svg>
          <div style={{ fontSize: 10, fontWeight: 700, lineHeight: 1.1 }}>
            <div>save</div>
            <div style={{ fontSize: 16, fontWeight: 900 }}>12%</div>
          </div>
        </div>

        {/* Main 2-column grid (stacked cleanly on phone) */}
        <div className="kh-sixpack-layout">
          {/* Left: heading + 6 beer tiles */}
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <p
                style={{
                  fontFamily: "var(--font-serif)",
                  fontStyle: "italic",
                  color: "var(--accent)",
                  fontSize: "clamp(16px, 1.8vw, 22px)",
                  margin: "0 0 4px",
                }}
              >
                can&apos;t pick one?
              </p>
              <h2
                style={{
                  margin: 0,
                  fontFamily: "var(--font-display)",
                  fontWeight: 900,
                  fontSize: "clamp(28px, 3.6vw, 48px)",
                  lineHeight: 0.96,
                }}
              >
                BUILD YOUR{" "}
                <span
                  style={{
                    display: "inline-block",
                    background: "#ffffff",
                    color: "#16120e",
                    borderRadius: 10,
                    padding: "2px 10px",
                    margin: "0 2px",
                  }}
                >
                  6
                </span>{" "}
                PACK &amp;
                <br />
                <span
                  style={{
                    color: "transparent",
                    WebkitTextStroke: "1.4px rgba(242,236,225,0.85)",
                  }}
                >
                  SAVE 12%
                </span>
              </h2>
            </div>

            {/* 2x3 tiles on desktop, 6 in one row on mobile */}
            <div className="kh-tiles-grid">
              {BEERS.map((beer, idx) => {
                const count = countsByBeer[beer.id] ?? 0;
                const preview = tilePreviews[idx];
                return (
                  <div
                    key={beer.id}
                    onPointerDown={(e) => onTilePointerDown(beer, preview, e)}
                    onClick={() => {
                      if (!swallowClickRef.current) addBeer(beer, "tile");
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 4,
                      cursor: "pointer",
                      userSelect: "none",
                    }}
                  >
                    <div
                      className="kh-lg-only"
                      style={{ textAlign: "center" }}
                    >
                      <div
                        style={{
                          fontFamily: "var(--font-display)",
                          fontWeight: 900,
                          fontSize: 12,
                          letterSpacing: "0.02em",
                        }}
                      >
                        {beer.canWord}
                      </div>
                      <div style={{ fontSize: 10, opacity: 0.55 }}>{beer.style}</div>
                    </div>

                    <div
                      style={{
                        position: "relative",
                        width: "100%",
                        aspectRatio: "1 / 1.15",
                        borderRadius: 14,
                        border: `1.5px solid color-mix(in srgb, ${beer.colors.accent} 65%, transparent)`,
                        background: `radial-gradient(circle at 50% 60%, color-mix(in srgb, ${beer.colors.accent} 32%, #1a1510), #14100c)`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: 6,
                      }}
                    >
                      {count > 0 && (
                        <span
                          style={{
                            position: "absolute",
                            top: 5,
                            right: 5,
                            background: "#ffffff",
                            color: "#16120e",
                            fontSize: 10,
                            fontWeight: 800,
                            borderRadius: 999,
                            padding: "1px 6px",
                            zIndex: 2,
                          }}
                        >
                          ×{count}
                        </span>
                      )}

                      {preview && (
                        <img
                          src={preview}
                          alt={beer.name}
                          draggable={false}
                          style={{
                            height: "84%",
                            width: "auto",
                            objectFit: "contain",
                            pointerEvents: "none",
                          }}
                        />
                      )}

                      <span
                        style={{
                          position: "absolute",
                          bottom: -9,
                          width: 22,
                          height: 22,
                          borderRadius: "50%",
                          background: "#26201b",
                          border: "1px solid rgba(255,255,255,0.22)",
                          color: "#ffffff",
                          fontSize: 13,
                          fontWeight: 700,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        +
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="kh-lg-only"
              style={{
                fontSize: 10,
                letterSpacing: "0.14em",
                opacity: 0.45,
                textAlign: "center",
                marginTop: 4,
              }}
            >
              TAP A CAN, OR DRAG IT INTO THE CARRIER
            </div>
          </div>

          {/* Right: 3D Kraft Carrier + chips + checkout bar */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 12,
            }}
          >
            {/* 3D Carrier Tray Canvas */}
            <div
              ref={trayRef}
              onClick={(e) => {
                if (!trayRef.current || activeItems.length === 0) return;
                const r = trayRef.current.getBoundingClientRect();
                const frac = (e.clientX - r.left) / r.width;
                const approxSlot = Math.max(0, Math.min(5, Math.floor(frac * 6)));
                const hasSlot = activeItems.some((i) => i.slot === approxSlot);
                removeLastOrSlot(hasSlot ? approxSlot : undefined);
              }}
              title="Tap a can in the carrier to take it out"
              style={{
                width: "100%",
                height: "clamp(210px, 34vh, 340px)",
                cursor: activeItems.length > 0 ? "pointer" : "default",
              }}
            >
              {mountCanvas && (
                <Canvas
                  dpr={[1, 1.75]}
                  frameloop={isVisible ? "always" : "never"}
                  camera={{ position: [0, 0.35, 6.2], fov: 32 }}
                  gl={{ alpha: true, antialias: true }}
                >
                  <SixPackCarrierScene
                    items={items}
                    nudgeSignal={nudgeSignal}
                    hopSignal={hopSignal}
                  />
                </Canvas>
              )}
            </div>

            {/* Quick action chips */}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {[
                { label: "ONE OF EACH", onClick: handleOneOfEach },
                { label: "SURPRISE ME", onClick: handleSurpriseMe },
                { label: "EMPTY IT", onClick: handleEmptyIt },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={chip.onClick}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.16)",
                    color: "#f2ece1",
                    borderRadius: 999,
                    padding: "7px 14px",
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.1em",
                    cursor: "pointer",
                  }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Big bar button with progress pips + price */}
            <button
              ref={btnRef}
              type="button"
              onClick={handleCheckout}
              style={{
                width: "min(560px, 100%)",
                borderRadius: 16,
                border: "none",
                padding: "14px 20px",
                background:
                  activeItems.length === 6
                    ? "var(--accent)"
                    : "rgba(255,255,255,0.1)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                cursor: "pointer",
                boxShadow:
                  activeItems.length === 6
                    ? "0 14px 32px rgba(0,0,0,0.3)"
                    : "none",
                transition: "background 0.3s ease",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {/* 6 progress pips */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 8px)",
                    gap: 4,
                  }}
                >
                  {Array.from({ length: 6 }, (_, i) => {
                    const filled = activeItems.find((it) => it.slot === i);
                    return (
                      <span
                        key={i}
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: filled
                            ? filled.beer.colors.accent
                            : "rgba(255,255,255,0.22)",
                          border: "1px solid rgba(255,255,255,0.45)",
                        }}
                      />
                    );
                  })}
                </div>
                <span
                  style={{
                    fontFamily: "var(--font-display)",
                    fontWeight: 900,
                    fontSize: "clamp(15px, 1.7vw, 20px)",
                    textTransform: "uppercase",
                  }}
                >
                  {buttonLabel}
                </span>
              </div>

              {rawSum > 0 && (
                <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                  <span
                    style={{
                      fontSize: 13,
                      textDecoration: "line-through",
                      opacity: 0.65,
                    }}
                  >
                    {formatINR(rawSum)}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      fontSize: "clamp(18px, 2vw, 24px)",
                    }}
                  >
                    {formatINR(finalPrice)}
                  </span>
                </div>
              )}
            </button>

            <div
              style={{
                fontSize: 10,
                letterSpacing: "0.14em",
                opacity: 0.45,
              }}
            >
              TAP A CAN IN THE CARRIER TO PUT IT BACK
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

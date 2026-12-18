"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { CAN_HEIGHT, CanPose, RIG, clamp01, damp, lerp } from "@/lib/rig";
import { VIEW } from "@/lib/view";
import { getCanGeometries } from "@/three/canGeometry";
import {
  LabelMetrics,
  ensureLabelFonts,
  paintBeerLabelSync,
  paintAllLabelsOnePerFrame,
} from "@/three/labelPainter";
import { generateCondensationMaps } from "@/three/condensation";
import {
  LabelUniforms,
  createLabelMaterial,
  createMetalMaterial,
  createSheenMaterial,
} from "@/three/labelMaterial";
import { DiveTideSystem } from "@/three/diveTide";
import { FlavourStormSystem } from "@/three/flavourStorm";
import { ChillFizzSystem } from "@/three/chillFizz";
import { PourSystem, solveLipOverRim } from "@/three/pourSystem";
import { HeroGarnishManager, RangePeekManager } from "@/three/garnishKit";

function createShadowPlaneTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, "rgba(22,18,14,0.34)");
  grad.addColorStop(0.55, "rgba(22,18,14,0.12)");
  grad.addColorStop(1, "rgba(22,18,14,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

interface CanInstance {
  group: THREE.Group;
  labelUniforms: LabelUniforms;
  sheenUniforms: { uFrost: { value: number }; uCondData: { value: THREE.Texture | null } };
  sheenMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  metrics: LabelMetrics;
  currentPose: CanPose & { z: number; spin: number };
  openSpin: number;
  wasOpen: boolean;
}

export function BeerScene() {
  const { gl, scene, camera } = useThree();
  const rootGroupRef = useRef<THREE.Group>(null);

  const active = useKilnhouseStore((s) => s.active);
  const dir = useKilnhouseStore((s) => s.dir);
  const hoveredCard = useKilnhouseStore((s) => s.hoveredCard);
  const openCard = useKilnhouseStore((s) => s.openCard);
  const entered = useKilnhouseStore((s) => s.entered);
  const setReady = useKilnhouseStore((s) => s.setReady);

  // Lights refs
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const keyRef = useRef<THREE.DirectionalLight>(null);
  const fillRef = useRef<THREE.DirectionalLight>(null);
  const rimLRef = useRef<THREE.DirectionalLight>(null);
  const rimRRef = useRef<THREE.DirectionalLight>(null);

  // Core geometries & sub-systems
  const geoms = useMemo(() => getCanGeometries(), []);
  const shadowTex = useMemo(() => createShadowPlaneTexture(), []);

  const cans = useMemo<CanInstance[]>(() => {
    const placeholderTex = new THREE.DataTexture(new Uint8Array([210, 58, 34, 255]), 1, 1);
    placeholderTex.needsUpdate = true;

    return BEERS.map((beer, i) => {
      const group = new THREE.Group();
      const { material: labelMat, uniforms: labelUniforms } = createLabelMaterial(placeholderTex);
      const { material: sheenMat, uniforms: sheenUniforms } = createSheenMaterial();
      const shoulderMat = createMetalMaterial("#d9dfe5");
      const metalMat = createMetalMaterial(beer.colors.lid);

      const labelMesh = new THREE.Mesh(geoms.label, labelMat);
      const sheenMesh = new THREE.Mesh(geoms.sheen, sheenMat);
      sheenMesh.visible = false;
      const shoulderMesh = new THREE.Mesh(geoms.shoulder, shoulderMat);
      const metalMesh = new THREE.Mesh(geoms.metal, metalMat);

      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.34), shadowMat);
      shadowMesh.rotation.x = -Math.PI * 0.45;
      shadowMesh.position.set(0, -CAN_HEIGHT * 0.56, 0);

      group.add(labelMesh, sheenMesh, shoulderMesh, metalMesh, shadowMesh);
      group.visible = i === 0;

      return {
        group,
        labelUniforms,
        sheenUniforms,
        sheenMesh,
        shadowMesh,
        metrics: { panelTop: 0.14, descTop: 0.3, descBottom: 0.58, panelEnd: 0.9 },
        currentPose: {
          x: 0.01,
          y: -0.02,
          s: 0.56,
          rx: 0.08,
          ry: -0.18,
          rz: -0.14,
          z: 0,
          spin: 0,
        },
        openSpin: 0,
        wasOpen: false,
      };
    });
  }, [geoms, shadowTex]);

  const diveSystem = useMemo(() => new DiveTideSystem(), []);
  const stormSystem = useMemo(() => new FlavourStormSystem(), []);
  const chillSystem = useMemo(() => new ChillFizzSystem(), []);
  const pourSystem = useMemo(() => new PourSystem(), []);
  const garnishManager = useMemo(() => new HeroGarnishManager(), []);
  const rangePeekManager = useMemo(() => new RangePeekManager(), []);

  // Mount procedural objects into scene
  useEffect(() => {
    const root = rootGroupRef.current;
    if (!root) return;

    cans.forEach((c) => root.add(c.group));
    root.add(
      diveSystem.group,
      stormSystem.group,
      chillSystem.group,
      pourSystem.group,
      garnishManager.group,
      rangePeekManager.group
    );

    return () => {
      cans.forEach((c) => root.remove(c.group));
      root.remove(
        diveSystem.group,
        stormSystem.group,
        chillSystem.group,
        pourSystem.group,
        garnishManager.group,
        rangePeekManager.group
      );
    };
  }, [
    cans,
    diveSystem,
    stormSystem,
    chillSystem,
    pourSystem,
    garnishManager,
    rangePeekManager,
  ]);

  // Preloader Warm-Up: paint 1 label per frame, build condensation maps, compile shaders, cap 2.5s
  useEffect(() => {
    let cancelled = false;
    let readyTimer: ReturnType<typeof setTimeout> | null = null;

    async function warmUp() {
      await ensureLabelFonts();
      if (cancelled) return;

      // Paint active beer first immediately so frame 0 has real art
      const firstPainted = paintBeerLabelSync(BEERS[0]);
      const firstLabelMesh = cans[0].group.children[0] as THREE.Mesh;
      (firstLabelMesh.material as THREE.MeshPhysicalMaterial).map = firstPainted.texture;
      (firstLabelMesh.material as THREE.MeshPhysicalMaterial).needsUpdate = true;
      cans[0].metrics = firstPainted.metrics;

      // Start 2.5s safety cap after first label
      readyTimer = setTimeout(() => {
        if (!cancelled) setReady(true);
      }, 2400);

      // Paint remaining labels one per animation frame + generate condensation in worker
      const [paintedList, condMaps] = await Promise.all([
        paintAllLabelsOnePerFrame((idx, painted) => {
          if (cancelled) return;
          const mesh = cans[idx].group.children[0] as THREE.Mesh;
          const mat = mesh.material as THREE.MeshPhysicalMaterial;
          mat.map = painted.texture;
          mat.needsUpdate = true;
          cans[idx].metrics = painted.metrics;
        }),
        generateCondensationMaps(),
      ]);

      if (cancelled) return;

      // Attach condensation textures
      cans.forEach((c, idx) => {
        c.labelUniforms.uCondData.value = condMaps.dataMap;
        c.labelUniforms.uCondMist.value = condMaps.mistMap;
        c.sheenUniforms.uCondData.value = condMaps.dataMap;
        if (paintedList[idx]) {
          c.metrics = paintedList[idx].metrics;
        }
      });

      // Compile shaders asynchronously without stalling
      try {
        if ("compileAsync" in gl && typeof gl.compileAsync === "function") {
          await gl.compileAsync(scene, camera);
        } else {
          gl.compile(scene, camera);
        }
      } catch {
        // Fallback if WebGL context is still warming
      }

      // Upload big textures gently one per frame
      for (const p of paintedList) {
        if (cancelled) return;
        gl.initTexture(p.texture);
        await new Promise<void>((r) => requestAnimationFrame(() => r()));
      }

      if (!cancelled) {
        if (readyTimer) clearTimeout(readyTimer);
        setReady(true);
      }
    }

    warmUp();

    return () => {
      cancelled = true;
      if (readyTimer) clearTimeout(readyTimer);
    };
  }, [cans, gl, scene, camera, setReady]);

  // Prewarm all garnish kits once gate opens
  useEffect(() => {
    if (!entered) return;
    garnishManager.prewarmAllIdle(gl, scene, camera);
  }, [entered, garnishManager, gl, scene, camera]);

  // Notify garnish manager on beer switch
  const clockTimeRef = useRef(0);
  const lastActiveRef = useRef(active);
  useEffect(() => {
    if (active !== lastActiveRef.current) {
      lastActiveRef.current = active;
      garnishManager.switchBeer(BEERS[active], dir, clockTimeRef.current);
    }
  }, [active, dir, garnishManager]);

  // Frame loop throttle behind preloader (~4fps)
  const gateAccumRef = useRef(0);
  const canWorldPositions = useMemo(() => BEERS.map(() => new THREE.Vector3()), []);
  const canWorldScales = useMemo(() => BEERS.map(() => 1), []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(0.05, Math.max(0.001, rawDelta));
    clockTimeRef.current += dt;
    const t = clockTimeRef.current;

    // While preloader gate is up, tick scene lightly at ~4 fps
    if (!entered) {
      gateAccumRef.current += dt;
      if (gateAccumRef.current < 0.25) return;
      gateAccumRef.current = 0;
    }

    const persp = camera as THREE.PerspectiveCamera;
    const vFovRad = THREE.MathUtils.degToRad(persp.fov);
    const dist = Math.abs(persp.position.z);
    const worldH = 2 * Math.tan(vFovRad * 0.5) * dist;
    const worldW = worldH * persp.aspect;
    const camCenterY = persp.position.y;

    const spot = RIG.progress.spot;
    const story = RIG.progress.story;
    const range = RIG.progress.range;
    const intro = RIG.progress.intro;
    const frost = RIG.progress.frost;

    // 1. Lights & environment intensity for Read-the-can dark room
    const diveBoost = 1 + 0.35 * RIG.progress.dive * (1 - spot);
    if (ambientRef.current) ambientRef.current.intensity = 0.5 * (1 - 0.9 * spot) * diveBoost;
    if (keyRef.current) keyRef.current.intensity = 1.6 * (1 - 0.9 * spot) * diveBoost;
    if (fillRef.current) fillRef.current.intensity = 0.95 * (1 - 0.92 * spot) * diveBoost;
    if (rimLRef.current) rimLRef.current.intensity = 5.0 * spot;
    if (rimRRef.current) rimRRef.current.intensity = 3.2 * spot;
    scene.environmentIntensity = (1 - 0.8 * spot) * diveBoost;

    const restBase: CanPose = VIEW.isMobile
      ? { x: 0.0, y: -0.02, s: 0.44, rx: 0.08, ry: -0.16, rz: -0.12 }
      : { x: 0.01, y: -0.02, s: 0.56, rx: 0.08, ry: -0.18, rz: -0.14 };

    const activeBeer = BEERS[active];

    // 2. Update all six cans
    for (let i = 0; i < cans.length; i++) {
      const can = cans[i];
      const offState = RIG.canOffsets[i] ?? { off: 1, side: 1 };
      const off = i === active ? offState.off : Math.min(1, offState.off || 1);
      const side = offState.side;

      // Hero slider pose
      const heroX = restBase.x + side * off * 0.22;
      const heroY =
        restBase.y -
        off * 1.15 +
        Math.sin(0.9 * t + i) * 0.01 +
        (1 - easeOutCubic(intro)) * -0.95;
      const heroZ = off * 0.8;
      const heroRx = restBase.rx + off * 0.35;
      const heroRy = restBase.ry + Math.sin(0.6 * t + i) * 0.32 + side * off * 1.3 * Math.PI;
      const heroRz = restBase.rz + side * off * 0.85;
      const heroVis = i === active ? clamp01((1 - off) * 25) : clamp01((1 - off) * 12);

      // Story pose
      const storyTarget =
        i === active
          ? RIG.pose
          : {
              x: heroX + side * 0.9,
              y: heroY - 1.2,
              s: restBase.s * 0.8,
              rx: heroRx,
              ry: heroRy,
              rz: heroRz,
            };

      const storyEase = easeInOutQuad(story);
      let tx = lerp(heroX, storyTarget.x, storyEase);
      let ty = lerp(heroY, storyTarget.y, storyEase);
      let ts = lerp(restBase.s, storyTarget.s, storyEase);
      let trx = lerp(heroRx, storyTarget.rx, storyEase);
      let try_ = lerp(heroRy, storyTarget.ry, storyEase);
      let trz = lerp(heroRz, storyTarget.rz, storyEase);
      let tz = lerp(heroZ, 0, storyEase);

      // Range pose (cards in Section 06)
      const box = RIG.rangeBoxes[i];
      const rLand =
        i === active
          ? easeInOutQuad(range)
          : easeOutCubic(clamp01(range * 1.6 - 0.3 - 0.07 * i));

      if (rLand > 0.001 && box) {
        const scrollShiftY = (VIEW.y - RIG.rangeTop) / Math.max(1, VIEW.height);
        const isHover = hoveredCard === i;
        const isOpen = openCard === i;

        if (isOpen && !can.wasOpen) {
          can.openSpin += Math.PI * 2;
        }
        can.wasOpen = isOpen;

        const rangeX = box.x;
        const rangeY = box.y + scrollShiftY + (isHover ? 0.025 : 0);
        const rangeS = box.s * (isHover ? 1.06 : 1);
        const turns = Math.round(try_ / (Math.PI * 2)) * (Math.PI * 2);
        const rangeRy =
          turns +
          can.openSpin +
          (isHover ? Math.sin(t * 2.5) * 0.25 : 0);

        tx = lerp(tx, rangeX, rLand);
        ty = lerp(ty, rangeY, rLand);
        ts = lerp(ts, rangeS, rLand);
        trx = lerp(trx, 0.04, rLand);
        try_ = lerp(try_, rangeRy, rLand);
        trz = lerp(trz, 0, rLand);
        tz = lerp(tz, isHover || isOpen ? 0.28 : 0, rLand);
      }

      // Read-the-can spotlight row locking
      if (i === active && spot > 0.005) {
        const r = Math.min(1, RIG.progress.read / 0.9);
        const m = can.metrics;
        const litRow =
          r < 0.1
            ? lerp(m.panelTop, m.descTop, r / 0.1)
            : r < 0.86
            ? lerp(m.descTop, m.descBottom, (r - 0.1) / 0.76)
            : lerp(m.descBottom, m.panelEnd, (r - 0.86) / 0.14);
        RIG.litRow = litRow;

        // Keep lit row at RIG.readY on screen
        const yFromCenter = 0.5 - (geoms.wallBottomRatio + geoms.wallSpanRatio * (1 - litRow));
        const lockedY = RIG.readY - yFromCenter * ts;
        ty = lerp(ty, lockedY, spot);

        can.labelUniforms.uSpot.value = spot;
        can.labelUniforms.uLitRow.value = litRow;
      } else {
        can.labelUniforms.uSpot.value = 0;
      }

      // Pour lip locking
      if (i === active && RIG.progress.lock > 0.005) {
        const solved = solveLipOverRim(
          trz,
          RIG.pour.gx,
          RIG.pour.gy,
          RIG.pour.gs,
          persp.aspect
        );
        tx = lerp(tx, solved.x, RIG.progress.lock);
        ty = lerp(ty, solved.y, RIG.progress.lock);
      }

      // Scroll velocity lean & pointer parallax
      const lock = RIG.progress.lock;
      const lean =
        Math.max(-0.55, Math.min(0.55, RIG.vel * 0.00032)) *
        (1 - lock) *
        (1 - 0.8 * spot) *
        (1 - range);
      try_ += lean;
      trx += lean * 0.22;
      trz -= lean * 0.14;

      const pFactor = (1 - 0.7 * story) * (1 - range) * (1 - lock);
      tx += RIG.pointerX * 0.015 * pFactor;
      ty += RIG.pointerY * 0.01 * pFactor;
      try_ += RIG.pointerX * 0.25 * pFactor;
      trx -= RIG.pointerY * 0.08 * pFactor;

      const totalVis =
        i === active
          ? Math.max(heroVis, story, rLand)
          : Math.max(heroVis * (1 - story), rLand);

      can.group.visible = totalVis > 0.015;
      if (!can.group.visible) continue;

      // Snap if barely visible to avoid streaking across screen, otherwise damp smoothly
      if (totalVis < 0.04) {
        can.currentPose.x = tx;
        can.currentPose.y = ty;
        can.currentPose.s = ts;
        can.currentPose.rx = trx;
        can.currentPose.ry = try_;
        can.currentPose.rz = trz;
        can.currentPose.z = tz;
      } else {
        can.currentPose.x = damp(can.currentPose.x, tx, 7, dt);
        can.currentPose.y = damp(can.currentPose.y, ty, 7, dt);
        can.currentPose.s = damp(can.currentPose.s, ts, 7, dt);
        can.currentPose.rx = damp(can.currentPose.rx, trx, 7, dt);
        can.currentPose.ry = damp(can.currentPose.ry, try_, 7, dt);
        can.currentPose.rz = damp(can.currentPose.rz, trz, 7, dt);
        can.currentPose.z = damp(can.currentPose.z, tz, 7, dt);
      }

      const wx = can.currentPose.x * worldW;
      const wy = can.currentPose.y * worldH + camCenterY * (1 - range);
      const wScale = (can.currentPose.s * worldH) / CAN_HEIGHT;

      can.group.position.set(wx, wy, can.currentPose.z);
      can.group.rotation.set(can.currentPose.rx, can.currentPose.ry, can.currentPose.rz);
      can.group.scale.setScalar(wScale);

      canWorldPositions[i].set(wx, wy, can.currentPose.z);
      canWorldScales[i] = wScale;

      // Frost condensation shader values
      const activeFrost = i === active ? frost : 0;
      can.labelUniforms.uFrost.value = activeFrost;
      can.sheenUniforms.uFrost.value = activeFrost;
      can.sheenMesh.visible = activeFrost > 0.02;

      // Shadow plane visible on hero & range
      const shadowVis = Math.max((1 - story) * heroVis, rLand) * (1 - RIG.progress.dive);
      (can.shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * shadowVis;
      can.shadowMesh.visible = shadowVis > 0.02;
    }

    const actPos = canWorldPositions[active];
    const actScale = canWorldScales[active];

    // 3. Update Garnish, Dive, Flavour Storm, Chill Fizz, Pour, and Range Peeks
    garnishManager.update(dt, t, actPos, actScale, persp.quaternion);
    diveSystem.update(
      dt,
      t,
      worldW,
      worldH,
      activeBeer.colors.liquid,
      activeBeer.colors.deep,
      activeBeer.colors.foam
    );
    stormSystem.update(dt, t, active, actPos, actScale, worldW, worldH);
    chillSystem.update(dt, t, actPos, actScale, worldW, worldH);
    pourSystem.update(
      dt,
      t,
      worldW,
      worldH,
      actPos,
      actScale,
      cans[active].currentPose.rz,
      activeBeer.colors.liquid,
      activeBeer.colors.deep,
      activeBeer.colors.foam
    );
    rangePeekManager.update(
      dt,
      t,
      canWorldPositions,
      canWorldScales,
      hoveredCard,
      openCard,
      persp.quaternion
    );
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.5} />
      <directionalLight
        ref={keyRef}
        position={[4, 6, 6]}
        intensity={1.6}
        color="#fff6e9"
      />
      <directionalLight
        ref={fillRef}
        position={[-6, 2, 3]}
        intensity={0.95}
        color="#d7e8ff"
      />
      <directionalLight
        ref={rimLRef}
        position={[-5, 1, -3]}
        intensity={0}
        color="#ff7a33"
      />
      <directionalLight
        ref={rimRRef}
        position={[5, -1, -2]}
        intensity={0}
        color="#ff8c42"
      />

      <Environment resolution={512}>
        {/* Top softbox */}
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#ffffff"
          position={[0, 8, 1]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[10, 6, 1]}
        />
        {/* Tall left & right strips */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#eef5ff"
          position={[-7, 0, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[2.2, 12, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#fff3e2"
          position={[7, 0, 2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[2.4, 12, 1]}
        />
        {/* Warm front panel */}
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#fff4e6"
          position={[0, 1, 8]}
          scale={[8, 6, 1]}
        />
        {/* Warm floor bounce */}
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#f7dfc2"
          position={[0, -7, 1]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[12, 8, 1]}
        />
        {/* Ring light */}
        <Lightformer
          form="ring"
          intensity={1.6}
          color="#ffffff"
          position={[0, 2, 7]}
          scale={[4, 4, 1]}
        />
        {/* Thin rear strips for crisp metal edge highlights */}
        <Lightformer
          form="rect"
          intensity={4.5}
          color="#ffffff"
          position={[-4, 1, -6]}
          rotation={[0, 0.4, 0]}
          scale={[0.45, 12, 1]}
        />
        <Lightformer
          form="rect"
          intensity={4.5}
          color="#fff2dd"
          position={[4, 1, -6]}
          rotation={[0, -0.4, 0]}
          scale={[0.45, 12, 1]}
        />
      </Environment>

      <group ref={rootGroupRef} />
    </>
  );
}

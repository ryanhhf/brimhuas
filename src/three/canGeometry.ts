import * as THREE from "three";
import { CAN_HEIGHT } from "@/lib/rig";

export interface CanGeometries {
  label: THREE.BufferGeometry;
  sheen: THREE.BufferGeometry;
  shoulder: THREE.BufferGeometry;
  metal: THREE.BufferGeometry;
  wallBottomRatio: number;
  wallSpanRatio: number;
}

let cachedGeoms: CanGeometries | null = null;
let cachedBrushTex: THREE.CanvasTexture | null = null;

/**
 * Builds a procedural 500 ml aluminium can proportioned to CAN_HEIGHT (1.68).
 * Split into label wall (UV u=0.5 faces +Z, seam at -Z), sheen shell,
 * shoulder/chime taper, and metal (lid, countersink, rivet, pull-tab, base).
 */
export function getCanGeometries(): CanGeometries {
  if (cachedGeoms) return cachedGeoms;

  const R = 0.335;
  const R_NECK = 0.278;
  const R_BASE = 0.268;
  const H_HALF = CAN_HEIGHT * 0.5; // 0.84

  const Y_WALL_BOT = -0.625;
  const Y_WALL_TOP = 0.585;
  const wallH = Y_WALL_TOP - Y_WALL_BOT; // 1.21

  // 1. Label cylinder wall: thetaStart = Math.PI puts seam (u=0 / u=1) at -Z and u=0.5 at +Z
  const label = new THREE.CylinderGeometry(
    R,
    R,
    wallH,
    72,
    1,
    true,
    Math.PI,
    Math.PI * 2
  );
  label.translate(0, (Y_WALL_BOT + Y_WALL_TOP) * 0.5, 0);
  // Flip V? CylinderGeometry v=1 at top, v=0 at bottom — canvas textures have flipY=true so v=1 is canvas y=0 (top). Matches!

  // 2. Slightly larger droplet-sheen shell for Ice Cold specular glints
  const sheen = new THREE.CylinderGeometry(
    R * 1.005,
    R * 1.005,
    wallH,
    64,
    1,
    true,
    Math.PI,
    Math.PI * 2
  );
  sheen.translate(0, (Y_WALL_BOT + Y_WALL_TOP) * 0.5, 0);

  // 3. Shoulder & base taper (brushed upper neck + lower chime)
  const shoulderPts: THREE.Vector2[] = [
    new THREE.Vector2(R, Y_WALL_TOP - 0.002),
    new THREE.Vector2(R * 0.996, Y_WALL_TOP + 0.025),
    new THREE.Vector2(R * 0.955, Y_WALL_TOP + 0.075),
    new THREE.Vector2(R_NECK * 1.04, Y_WALL_TOP + 0.14),
    new THREE.Vector2(R_NECK, Y_WALL_TOP + 0.175),
  ];
  const topShoulder = new THREE.LatheGeometry(shoulderPts, 72);

  const botPts: THREE.Vector2[] = [
    new THREE.Vector2(R_BASE, -H_HALF + 0.055),
    new THREE.Vector2(R * 0.94, Y_WALL_BOT - 0.065),
    new THREE.Vector2(R, Y_WALL_BOT + 0.002),
  ];
  const botShoulder = new THREE.LatheGeometry(botPts, 72);
  const shoulder = mergeGeometriesSimple([topShoulder, botShoulder]);

  // 4. Metal: top rolled rim, countersink lid, base rim, pull-tab, rivet
  const lidPts: THREE.Vector2[] = [
    new THREE.Vector2(R_NECK, Y_WALL_TOP + 0.174),
    new THREE.Vector2(R_NECK + 0.013, Y_WALL_TOP + 0.195),
    new THREE.Vector2(R_NECK + 0.011, Y_WALL_TOP + 0.222),
    new THREE.Vector2(R_NECK - 0.006, Y_WALL_TOP + 0.232),
    new THREE.Vector2(R_NECK - 0.022, Y_WALL_TOP + 0.215),
    new THREE.Vector2(R_NECK - 0.032, Y_WALL_TOP + 0.188),
    new THREE.Vector2(0.0, Y_WALL_TOP + 0.185),
  ];
  const lid = new THREE.LatheGeometry(lidPts, 72);

  const basePts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -H_HALF + 0.025),
    new THREE.Vector2(R_BASE - 0.04, -H_HALF + 0.022),
    new THREE.Vector2(R_BASE - 0.015, -H_HALF),
    new THREE.Vector2(R_BASE, -H_HALF + 0.015),
    new THREE.Vector2(R_BASE, -H_HALF + 0.058),
  ];
  const baseMetal = new THREE.LatheGeometry(basePts, 64);

  // Pull-tab on the top lid
  const tabShape = new THREE.Shape();
  tabShape.moveTo(-0.055, -0.02);
  tabShape.bezierCurveTo(-0.06, 0.07, -0.045, 0.16, 0, 0.165);
  tabShape.bezierCurveTo(0.045, 0.16, 0.06, 0.07, 0.055, -0.02);
  tabShape.bezierCurveTo(0.05, -0.07, -0.05, -0.07, -0.055, -0.02);

  const hole = new THREE.Path();
  hole.absarc(0, 0.088, 0.028, 0, Math.PI * 2, true);
  tabShape.holes.push(hole);

  const tab = new THREE.ExtrudeGeometry(tabShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 16,
  });
  tab.rotateX(-Math.PI / 2);
  tab.rotateY(0.18);
  tab.translate(0.01, Y_WALL_TOP + 0.194, -0.03);

  const rivet = new THREE.CylinderGeometry(0.018, 0.02, 0.022, 16);
  rivet.translate(0.01, Y_WALL_TOP + 0.198, -0.025);

  const metal = mergeGeometriesSimple([lid, baseMetal, tab, rivet]);

  cachedGeoms = {
    label,
    sheen,
    shoulder,
    metal,
    wallBottomRatio: (Y_WALL_BOT + H_HALF) / CAN_HEIGHT,
    wallSpanRatio: wallH / CAN_HEIGHT,
  };
  return cachedGeoms;
}

/**
 * Simple indexed/non-indexed geometry merger for Three.js without extra imports.
 */
export function mergeGeometriesSimple(
  geometries: THREE.BufferGeometry[]
): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;

    for (let i = 0; i < pos.count; i++) {
      const idx3 = (offset + i) * 3;
      const idx2 = (offset + i) * 2;
      positions[idx3] = pos.getX(i);
      positions[idx3 + 1] = pos.getY(i);
      positions[idx3 + 2] = pos.getZ(i);

      normals[idx3] = norm.getX(i);
      normals[idx3 + 1] = norm.getY(i);
      normals[idx3 + 2] = norm.getZ(i);

      if (uv) {
        uvs[idx2] = uv.getX(i);
        uvs[idx2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/**
 * Brushed aluminium roughness strip texture for the label's clearcoat/roughness modulation.
 */
export function getBrushedRoughnessTexture(): THREE.CanvasTexture {
  if (cachedBrushTex) return cachedBrushTex;
  const w = 128;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  // Fine horizontal brushing lines
  for (let y = 0; y < h; y++) {
    const v = 215 + Math.floor((Math.sin(y * 1.7) * 0.5 + 0.5) * 38);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, w, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  cachedBrushTex = tex;
  return tex;
}

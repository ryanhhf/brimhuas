import * as THREE from "three";
import { IngredientType } from "@/data/beers";
import { mergeGeometriesSimple } from "@/three/canGeometry";

export interface IngredientTemplate {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const templateCache = new Map<string, IngredientTemplate>();

function createGradientTex(stops: [number, string][]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [pos, col] of stops) grad.addColorStop(pos, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildHopGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1);
    const y = -0.34 + t * 0.68;
    const rad = Math.sin(t * Math.PI * 0.85 + 0.3) * 0.24;
    const count = r === 0 || r === rows - 1 ? 4 : 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + r * 0.55;
      const scale = new THREE.SphereGeometry(0.16, 10, 8);
      scale.scale(0.8, 1.35, 0.38);
      scale.rotateX(0.32);
      scale.rotateY(ang);
      scale.translate(Math.sin(ang) * rad, y, Math.cos(ang) * rad);
      parts.push(scale);
    }
  }
  const core = new THREE.SphereGeometry(0.24, 12, 10);
  core.scale(0.95, 1.45, 0.95);
  parts.push(core);
  return mergeGeometriesSimple(parts);
}

function buildCitrusGeometry(kind: "lime" | "lemon" | "grapefruit"): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.36, 20, 16);
  if (kind === "lime" || kind === "lemon") {
    g.scale(0.92, 1.18, 0.92);
  } else {
    g.scale(1.04, 0.94, 1.04);
  }
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dimple =
      1 + 0.015 * Math.sin(x * 38) * Math.cos(y * 38) * Math.sin(z * 38);
    pos.setXYZ(i, x * dimple, y * dimple, z * dimple);
  }
  g.computeVertexNormals();
  return g;
}

function buildMangoGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.38, 22, 18);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    // Kidney/teardrop taper
    const t = y / 0.38;
    const widthCurve = 1.0 - t * 0.25;
    x *= widthCurve * 0.88;
    z *= widthCurve * 0.78;
    x += Math.sin(t * 1.4) * 0.05;
    pos.setXYZ(i, x, y * 1.24, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildBeanGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.26, 16, 14);
  g.scale(0.75, 1.15, 0.62);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    if (z > 0 && Math.abs(x) < 0.06) {
      z -= (0.06 - Math.abs(x)) * 0.85;
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function buildKokumGeometry(): THREE.BufferGeometry {
  const body = new THREE.SphereGeometry(0.35, 20, 16);
  body.scale(1.04, 0.9, 1.04);
  const parts: THREE.BufferGeometry[] = [body];
  // 4 green-style calyx lobes at top (will inherit fruit or use calyx accent)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const lobe = new THREE.SphereGeometry(0.11, 8, 6);
    lobe.scale(1.2, 0.45, 0.8);
    lobe.rotateY(a);
    lobe.translate(Math.cos(a) * 0.12, 0.31, Math.sin(a) * 0.12);
    parts.push(lobe);
  }
  return mergeGeometriesSimple(parts);
}

function buildBerryGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 4; r++) {
    const y = -0.18 + r * 0.12;
    const rad = 0.17 - Math.abs(r - 1.5) * 0.03;
    const count = r === 3 ? 5 : 7;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r * 0.4;
      const d = new THREE.SphereGeometry(0.085, 8, 6);
      d.translate(Math.cos(a) * rad, y, Math.sin(a) * rad);
      parts.push(d);
    }
  }
  return mergeGeometriesSimple(parts);
}

function buildLeafGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.35);
  shape.quadraticCurveTo(0.22, -0.05, 0.16, 0.18);
  shape.quadraticCurveTo(0.06, 0.34, 0, 0.42);
  shape.quadraticCurveTo(-0.06, 0.34, -0.16, 0.18);
  shape.quadraticCurveTo(-0.22, -0.05, 0, -0.35);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 0.015,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 12,
  });
  // Slight curl along length
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bend = y * y * 0.45 - Math.abs(x) * 0.2;
    pos.setZ(i, z + bend);
  }
  g.computeVertexNormals();
  return g;
}

export function getIngredientTemplate(
  type: IngredientType | "leaf",
  color?: string
): IngredientTemplate {
  const key = `${type}:${color ?? "default"}`;
  const cached = templateCache.get(key);
  if (cached) return cached;

  let geometry: THREE.BufferGeometry;
  let material: THREE.Material;

  switch (type) {
    case "hop":
      geometry = buildHopGeometry();
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#78b337",
        roughness: 0.55,
        metalness: 0.02,
      });
      break;

    case "citrus": {
      const kind =
        color && color.toLowerCase().includes("f2")
          ? "lemon"
          : color && color.toLowerCase().includes("68")
          ? "lime"
          : "grapefruit";
      geometry = buildCitrusGeometry(kind);
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#ef6c57",
        roughness: 0.36,
        metalness: 0.02,
      });
      break;
    }

    case "mango": {
      geometry = buildMangoGeometry();
      const tex = createGradientTex([
        [0, "#c93026"],
        [0.45, "#f08a24"],
        [1, "#f7c431"],
      ]);
      material = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.34,
        metalness: 0.02,
      });
      break;
    }

    case "bean":
      geometry = buildBeanGeometry();
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#4d2c19",
        roughness: 0.38,
        metalness: 0.05,
      });
      break;

    case "nib":
      geometry = new THREE.DodecahedronGeometry(0.22, 0);
      geometry.scale(1.1, 0.7, 0.9);
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#3b2217",
        roughness: 0.65,
        metalness: 0.04,
      });
      break;

    case "grain":
      geometry = new THREE.SphereGeometry(0.24, 14, 12);
      geometry.scale(0.85, 1.25, 0.85);
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#b87a38",
        roughness: 0.55,
        metalness: 0.04,
      });
      break;

    case "oat":
      geometry = new THREE.SphereGeometry(0.22, 12, 10);
      geometry.scale(1.1, 0.35, 0.85);
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#dfc99b",
        roughness: 0.72,
        metalness: 0.0,
      });
      break;

    case "salt":
      geometry = new THREE.OctahedronGeometry(0.22, 0);
      geometry.scale(1, 1.15, 0.9);
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#efc0cf",
        roughness: 0.22,
        metalness: 0.1,
      });
      break;

    case "berry":
      geometry = buildBerryGeometry();
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#b82555",
        roughness: 0.32,
        metalness: 0.02,
      });
      break;

    case "kokum":
      geometry = buildKokumGeometry();
      material = new THREE.MeshStandardMaterial({
        color: color ?? "#4a1739",
        roughness: 0.28,
        metalness: 0.04,
      });
      break;

    case "leaf":
    default: {
      geometry = buildLeafGeometry();
      const leafTex = createGradientTex([
        [0, "#3b801e"],
        [0.6, "#6cb536"],
        [1, "#90d64d"],
      ]);
      material = new THREE.MeshStandardMaterial({
        map: leafTex,
        roughness: 0.36,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });
      break;
    }
  }

  const tpl = { geometry, material };
  templateCache.set(key, tpl);
  return tpl;
}

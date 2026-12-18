import * as THREE from "three";
import { CAN_HEIGHT, CAN_LIP_LOCAL_X, CAN_LIP_LOCAL_Y, RIG, clamp01, smoothstep } from "@/lib/rig";

export const GLASS_HEIGHT = 1.45;
export const GLASS_RIM_RADIUS = 0.43;

/**
 * Given the can's z-rotation and the glass screen position/scale, computes
 * the can's (x, y) in viewport units so its pouring lip sits just above the glass rim.
 */
export function solveLipOverRim(
  rz: number,
  gx: number,
  gy: number,
  gs: number,
  aspect: number
): { x: number; y: number } {
  const canScale = RIG.pose.s;
  // Lip in world-height fraction relative to can center (x right, y up)
  const lx = (CAN_LIP_LOCAL_X / CAN_HEIGHT) * canScale;
  const ly = (CAN_LIP_LOCAL_Y / CAN_HEIGHT) * canScale;

  // Rotate (lx, ly) by rz
  const c = Math.cos(rz);
  const s = Math.sin(rz);
  const rx = lx * c - ly * s;
  const ry = lx * s + ly * c;

  // Target lip position just above left-center of glass rim
  const targetLipY = gy + gs * 0.58;
  const targetLipX = gx - (gs * 0.14) / Math.max(0.5, aspect);

  return {
    x: targetLipX - rx / Math.max(0.5, aspect),
    y: targetLipY - ry,
  };
}

function createFoamBubbleTextures(): {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 128;
  const cCol = document.createElement("canvas");
  cCol.width = w;
  cCol.height = h;
  const ctxCol = cCol.getContext("2d")!;

  const cBump = document.createElement("canvas");
  cBump.width = w;
  cBump.height = h;
  const ctxBump = cBump.getContext("2d")!;

  ctxCol.fillStyle = "#fbf3e4";
  ctxCol.fillRect(0, 0, w, h);
  ctxBump.fillStyle = "#808080";
  ctxBump.fillRect(0, 0, w, h);

  let s = 777;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1.5 + rand() * 5.5;
    ctxCol.fillStyle = rand() > 0.35 ? "rgba(255,255,255,0.75)" : "rgba(232,212,180,0.6)";
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();

    const g = Math.floor(140 + rand() * 115);
    ctxBump.fillStyle = `rgb(${g},${g},${g})`;
    ctxBump.beginPath();
    ctxBump.arc(x, y, r, 0, Math.PI * 2);
    ctxBump.fill();
  }

  const colorMap = new THREE.CanvasTexture(cCol);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { colorMap, bumpMap };
}

function createCounterPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.4)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class PourSystem {
  group: THREE.Group;
  glassGroup: THREE.Group;

  private glassMesh: THREE.Mesh;
  private glassMat: THREE.ShaderMaterial;

  private liquidMesh: THREE.Mesh;
  private liquidMat: THREE.ShaderMaterial;

  private headGroup: THREE.Group;
  private headCylinder: THREE.Mesh;
  private headDome: THREE.Mesh;
  private headMat: THREE.MeshStandardMaterial;

  private streamMesh: THREE.Mesh;
  private streamMat: THREE.ShaderMaterial;

  private churnDome: THREE.Mesh;
  private churnMat: THREE.MeshStandardMaterial;

  private carbPoints: THREE.Points;
  private carbMat: THREE.PointsMaterial;
  private carbSeeds: { angle: number; r: number; y: number; speed: number }[] = [];

  private condPoints: THREE.Points;
  private condMat: THREE.PointsMaterial;

  private lightPool: THREE.Mesh;
  private lightPoolMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group = new THREE.Group();
    this.glassGroup = new THREE.Group();

    // 1. Pint Glass (0..GLASS_HEIGHT) — thick base, slight tulip bulge, rolled rim
    const outerPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.32, 0.0),
      new THREE.Vector2(0.335, 0.07),
      new THREE.Vector2(0.36, 0.45),
      new THREE.Vector2(0.415, 0.92),
      new THREE.Vector2(0.445, 1.18),
      new THREE.Vector2(0.435, 1.43),
      new THREE.Vector2(0.422, GLASS_HEIGHT),
      new THREE.Vector2(0.405, GLASS_HEIGHT),
      new THREE.Vector2(0.408, 1.42),
      new THREE.Vector2(0.418, 1.18),
      new THREE.Vector2(0.39, 0.92),
      new THREE.Vector2(0.335, 0.45),
      new THREE.Vector2(0.305, 0.11),
      new THREE.Vector2(0.0, 0.1),
    ];
    const glassGeom = new THREE.LatheGeometry(outerPts, 64);

    // Reflection-only premultiplied shader (black body, alpha from fresnel & reflection)
    this.glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      premultipliedAlpha: true,
      uniforms: {
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        uniform float uOpacity;
        void main() {
          vec3 N = normalize(vNormalW);
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(vViewDir);
          float ndotv = abs(dot(N, V));
          float fresnel = pow(1.0 - ndotv, 2.8);

          // Studio softbox highlights
          vec3 R = reflect(-V, N);
          float stripL = smoothstep(0.68, 0.92, dot(R, normalize(vec3(-0.82, 0.25, 0.52))));
          float stripR = smoothstep(0.72, 0.95, dot(R, normalize(vec3(0.84, 0.3, 0.45))));
          float rimGlow = smoothstep(0.6, 0.98, R.y) * 0.35;

          float refl = stripL * 0.72 + stripR * 0.85 + rimGlow;
          vec3 specCol = vec3(1.0, 0.97, 0.92) * (refl + fresnel * 0.55);
          float alpha = clamp(0.025 + fresnel * 0.55 + refl * 0.35, 0.0, 0.95) * uOpacity;
          gl_FragColor = vec4(specCol * alpha, alpha);
        }
      `,
    });

    this.glassMesh = new THREE.Mesh(glassGeom, this.glassMat);
    this.glassMesh.renderOrder = 12;

    // 2. Liquid inside the glass (clipped in shader at uLiquidY * GLASS_HEIGHT)
    const liqPts: THREE.Vector2[] = [
      new THREE.Vector2(0.0, 0.1),
      new THREE.Vector2(0.302, 0.11),
      new THREE.Vector2(0.332, 0.45),
      new THREE.Vector2(0.388, 0.92),
      new THREE.Vector2(0.415, 1.18),
      new THREE.Vector2(0.405, 1.42),
    ];
    const liqGeom = new THREE.LatheGeometry(liqPts, 56);
    this.liquidMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uLiquidWorldY: { value: 0.1 },
        uBeerColor: { value: new THREE.Color("#c85b18") },
        uDeepColor: { value: new THREE.Color("#6e170a") },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vLocalPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vLocalPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        uniform float uLiquidWorldY;
        uniform vec3 uBeerColor;
        uniform vec3 uDeepColor;
        uniform float uOpacity;
        void main() {
          if (vLocalPos.y > uLiquidWorldY) discard;
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(vViewDir);
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          float depthFade = clamp(vLocalPos.y / 1.4, 0.0, 1.0);
          vec3 col = mix(uDeepColor * 0.85, uBeerColor * 1.18, depthFade * 0.7 + (1.0 - fres) * 0.3);
          // Warm internal backlight glow
          col += uBeerColor * 0.28 * (1.0 - fres);
          gl_FragColor = vec4(col, 0.94 * uOpacity);
        }
      `,
    });
    this.liquidMesh = new THREE.Mesh(liqGeom, this.liquidMat);
    this.liquidMesh.renderOrder = 8;

    // 3. Foam Head (cylinder + domed top)
    const { colorMap, bumpMap } = createFoamBubbleTextures();
    this.headMat = new THREE.MeshStandardMaterial({
      color: "#f8ecd7",
      map: colorMap,
      bumpMap,
      bumpScale: 0.015,
      roughness: 0.75,
      metalness: 0.0,
      transparent: true,
    });
    this.headGroup = new THREE.Group();
    this.headCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 0.98, 1, 48, 1, true),
      this.headMat
    );
    this.headDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.headMat
    );
    this.headGroup.add(this.headCylinder, this.headDome);
    this.headGroup.renderOrder = 9;

    // 4. Churn dome at liquid impact point
    this.churnMat = new THREE.MeshStandardMaterial({
      color: "#fbf3e4",
      map: colorMap,
      roughness: 0.65,
      transparent: true,
    });
    this.churnDome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      this.churnMat
    );
    this.churnDome.renderOrder = 10;

    // 5. Carbonation strings inside liquid
    const carbCount = 160;
    const carbPos = new Float32Array(carbCount * 3);
    for (let i = 0; i < carbCount; i++) {
      const a = (i % 16) * ((Math.PI * 2) / 16) + Math.random() * 0.25;
      const r = 0.05 + Math.random() * 0.26;
      this.carbSeeds.push({
        angle: a,
        r,
        y: 0.12 + Math.random() * 1.1,
        speed: 0.45 + Math.random() * 0.55,
      });
    }
    const carbGeom = new THREE.BufferGeometry();
    carbGeom.setAttribute("position", new THREE.BufferAttribute(carbPos, 3));
    this.carbMat = new THREE.PointsMaterial({
      color: "#fff7df",
      size: 0.016,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    this.carbPoints = new THREE.Points(carbGeom, this.carbMat);
    this.carbPoints.renderOrder = 10;

    // 6. Glass condensation beads below liquidY
    const condCount = 180;
    const condPos = new Float32Array(condCount * 3);
    for (let i = 0; i < condCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const hFrac = 0.1 + Math.random() * 0.85;
      const r = 0.33 + hFrac * 0.095;
      condPos[i * 3] = Math.cos(a) * r;
      condPos[i * 3 + 1] = hFrac * GLASS_HEIGHT;
      condPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const condGeom = new THREE.BufferGeometry();
    condGeom.setAttribute("position", new THREE.BufferAttribute(condPos, 3));
    this.condMat = new THREE.PointsMaterial({
      color: "#ffffff",
      size: 0.018,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.condPoints = new THREE.Points(condGeom, this.condMat);
    this.condPoints.renderOrder = 13;

    // 7. Light pool on counter under glass
    this.lightPoolMat = new THREE.MeshBasicMaterial({
      map: createCounterPoolTexture(),
      color: "#c85b18",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.lightPool = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.55), this.lightPoolMat);
    this.lightPool.rotation.x = -Math.PI * 0.46;
    this.lightPool.position.set(0, -0.02, 0.1);
    this.lightPool.renderOrder = 4;

    this.glassGroup.add(
      this.lightPool,
      this.liquidMesh,
      this.headGroup,
      this.churnDome,
      this.carbPoints,
      this.glassMesh,
      this.condPoints
    );

    // 8. Ballistic-arc stream (unit tube 32 x 160 deformed in vertex shader)
    const streamGeom = new THREE.CylinderGeometry(1, 1, 1, 32, 160, false);
    // Shift Y from [-0.5, 0.5] to [0, 1] where u=0 is top (lip) and u=1 is bottom (hit)
    streamGeom.translate(0, -0.5, 0);
    streamGeom.scale(1, -1, 1);

    this.streamMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uLip: { value: new THREE.Vector3() },
        uV0: { value: new THREE.Vector3(0.4, -0.1, 0) },
        uGravity: { value: new THREE.Vector3(0, -9.8, 0) },
        uTotalT: { value: 0.4 },
        uU0: { value: 0 },
        uU1: { value: 1 },
        uBaseRadius: { value: 0.042 },
        uTime: { value: 0 },
        uBeerColor: { value: new THREE.Color("#c85b18") },
        uFoamColor: { value: new THREE.Color("#f8ecd7") },
        uOpacity: { value: 1 },
      },
      vertexShader: `
        uniform vec3 uLip;
        uniform vec3 uV0;
        uniform vec3 uGravity;
        uniform float uTotalT;
        uniform float uU0;
        uniform float uU1;
        uniform float uBaseRadius;
        uniform float uTime;

        varying float vU;
        varying vec3 vNormalW;
        varying vec3 vViewDir;

        void main() {
          float rawU = clamp(position.y, 0.0, 1.0);
          float u = mix(uU0, uU1, rawU);
          vU = u;

          float t = u * uTotalT;
          vec3 centre = uLip + uV0 * t + 0.5 * uGravity * t * t;
          vec3 vel = uV0 + uGravity * t;
          vec3 tang = normalize(vel);
          vec3 side = normalize(cross(tang, vec3(0.0, 0.0, 1.0)));
          vec3 binorm = cross(side, tang);

          float fall = max(0.0, uLip.y - centre.y);
          float r = uBaseRadius * pow(1.0 + fall / 0.06, -0.25);

          // Varicose ripples + twist
          float waveA = sin(u * 24.0 - uTime * 16.0);
          float waveB = sin(u * 42.0 - uTime * 23.0);
          r *= 1.0 + (0.07 * waveA + 0.03 * waveB) * smoothstep(0.05, 0.5, u);

          // Cap rounding near free ends uU0 and uU1
          float endCap = smoothstep(0.0, 0.04, rawU) * smoothstep(1.0, 0.96, rawU);
          r *= mix(0.25, 1.0, endCap);

          // Flatten near lip & twist
          float flatDecay = exp(-u * 6.0);
          float ang = atan(position.z, position.x) + u * 2.5;
          vec2 ring = vec2(cos(ang) * (1.0 + 0.2 * flatDecay), sin(ang) * (1.0 - 0.2 * flatDecay));

          vec3 offset = (side * ring.x + binorm * ring.y) * r;
          vec3 wp = centre + offset;

          vNormalW = normalize(offset);
          vViewDir = normalize(cameraPosition - wp);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uBeerColor;
        uniform vec3 uFoamColor;
        uniform float uOpacity;
        varying float vU;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(vViewDir);
          float fres = pow(1.0 - abs(dot(N, V)), 2.2);
          vec3 col = mix(uBeerColor * 1.15, uFoamColor, fres * 0.55 + 0.1);
          gl_FragColor = vec4(col, 0.92 * uOpacity);
        }
      `,
    });

    this.streamMesh = new THREE.Mesh(streamGeom, this.streamMat);
    this.streamMesh.frustumCulled = false;
    this.streamMesh.renderOrder = 11;

    this.group.add(this.glassGroup, this.streamMesh);
    this.group.visible = false;
  }

  update(
    dt: number,
    time: number,
    worldW: number,
    worldH: number,
    canPos: THREE.Vector3,
    canScale: number,
    canRz: number,
    beerColorHex: string,
    deepColorHex: string,
    foamColorHex: string
  ): void {
    const glassVis = RIG.progress.glass;
    const rangeFade = 1 - RIG.progress.range;
    const visible = glassVis > 0.005 && rangeFade > 0.01;
    this.group.visible = visible;
    if (!visible) return;

    const pour = RIG.progress.pour;
    const lock = RIG.progress.lock;

    // Position and scale glass in world space
    const glassScale = (RIG.pour.gs * worldH) / GLASS_HEIGHT;
    const glassWorldX = RIG.pour.gx * worldW;
    const riseOffset = (1 - glassVis) * -0.45 * worldH;
    const glassWorldY = (RIG.pour.gy - RIG.pour.gs * 0.5) * worldH + riseOffset;

    this.glassGroup.position.set(glassWorldX, glassWorldY, 0);
    this.glassGroup.scale.setScalar(glassScale);

    // Fill & head curves
    const fill = smoothstep(0.12, 0.8, pour);
    const liquidNormY = 0.065 + (0.84 - 0.065) * fill;
    const liquidLocalY = liquidNormY * GLASS_HEIGHT;
    const headFrac = smoothstep(0.32, 0.96, pour) * 0.12;
    const headLocalH = headFrac * GLASS_HEIGHT;

    const hasLiquid = fill > 0.004;
    this.liquidMesh.visible = hasLiquid;
    this.liquidMat.uniforms.uLiquidWorldY.value = liquidLocalY;
    this.liquidMat.uniforms.uBeerColor.value.set(beerColorHex);
    this.liquidMat.uniforms.uDeepColor.value.set(deepColorHex);
    this.liquidMat.uniforms.uOpacity.value = glassVis * rangeFade;

    this.glassMat.uniforms.uOpacity.value = glassVis * rangeFade;

    // Radius interpolation along inner glass wall
    const innerR = 0.305 + (liquidNormY / 0.95) * 0.11;

    this.headGroup.visible = headLocalH > 0.005;
    if (this.headGroup.visible) {
      this.headGroup.position.y = liquidLocalY;
      this.headCylinder.scale.set(innerR, headLocalH, innerR);
      this.headCylinder.position.y = headLocalH * 0.5;
      this.headDome.position.y = headLocalH;
      this.headDome.scale.set(innerR, headLocalH * 0.32, innerR);
      this.headMat.color.set(foamColorHex);
      this.headMat.opacity = glassVis * rangeFade;
    }

    // Flow window: 0.075 .. 0.86
    const flow = smoothstep(0.075, 0.11, pour) * (1 - smoothstep(0.81, 0.86, pour));
    const u0 = smoothstep(0.075, 0.125, pour);
    const u1 = smoothstep(0.8, 0.86, pour);
    this.streamMesh.visible = pour > 0.072 && pour < 0.87 && lock > 0.2;

    const hitWorldX = glassWorldX - 0.06 * glassScale;
    const hitWorldY = glassWorldY + (liquidLocalY + headLocalH * 0.5) * glassScale;

    if (this.streamMesh.visible) {
      const c = Math.cos(canRz);
      const s = Math.sin(canRz);
      const lipX = canPos.x + (CAN_LIP_LOCAL_X * c - CAN_LIP_LOCAL_Y * s) * canScale;
      const lipY = canPos.y + (CAN_LIP_LOCAL_X * s + CAN_LIP_LOCAL_Y * c) * canScale;

      const totalT = 0.36;
      const v0x = (hitWorldX - lipX) / totalT;
      const v0y = -0.15;
      const gY = (2 * (hitWorldY - lipY - v0y * totalT)) / (totalT * totalT);

      this.streamMat.uniforms.uLip.value.set(lipX, lipY, canPos.z + 0.02);
      this.streamMat.uniforms.uV0.value.set(v0x, v0y, 0);
      this.streamMat.uniforms.uGravity.value.set(0, Math.min(-2.0, gY), 0);
      this.streamMat.uniforms.uTotalT.value = totalT;
      this.streamMat.uniforms.uU0.value = 1 - u0; // Wait: u0=0..1 falls IN from 0 to 1 -> at start, u spans [0, u0]!
      // Let's fix so front falls IN: start [0, u0], tail lets go [u1, 1]
      this.streamMat.uniforms.uU0.value = u1;
      this.streamMat.uniforms.uU1.value = u0;
      this.streamMat.uniforms.uBaseRadius.value =
        0.042 * canScale * (0.55 + 0.45 * lock);
      this.streamMat.uniforms.uTime.value = time;
      this.streamMat.uniforms.uBeerColor.value.set(beerColorHex);
      this.streamMat.uniforms.uFoamColor.value.set(foamColorHex);
      this.streamMat.uniforms.uOpacity.value = glassVis * rangeFade;
    }

    // Churn foam dome at impact
    this.churnDome.visible = flow > 0.02 && hasLiquid;
    if (this.churnDome.visible) {
      const cs = Math.sqrt(flow) * 0.085;
      this.churnDome.position.set(-0.06, liquidLocalY + headLocalH * 0.4, 0);
      this.churnDome.scale.set(cs * 1.4, cs * 0.85, cs * 1.4);
      this.churnDome.rotation.y = time * 4;
      this.churnMat.color.set(foamColorHex);
    }

    // Carbonation strings
    this.carbPoints.visible = hasLiquid;
    if (hasLiquid) {
      const posAttr = this.carbPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < this.carbSeeds.length; i++) {
        const cb = this.carbSeeds[i];
        cb.y += cb.speed * dt;
        if (cb.y > liquidLocalY) cb.y = 0.11;
        const maxR = 0.28 + (cb.y / GLASS_HEIGHT) * 0.08;
        const rr = Math.min(cb.r, maxR);
        posAttr.setXYZ(i, Math.cos(cb.angle) * rr, cb.y, Math.sin(cb.angle) * rr);
      }
      posAttr.needsUpdate = true;
      this.carbMat.opacity = 0.72 * glassVis * rangeFade;
    }

    // Glass condensation below liquid line
    const condPos = this.condPoints.geometry.attributes.position as THREE.BufferAttribute;
    this.condMat.opacity = smoothstep(0.15, 0.9, pour) * 0.65 * glassVis * rangeFade;
    this.condPoints.visible = this.condMat.opacity > 0.02 && condPos.count > 0;

    // Counter light pool
    this.lightPoolMat.color.set(beerColorHex);
    this.lightPoolMat.opacity = 0.34 * fill * glassVis * rangeFade;
  }
}

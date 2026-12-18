import * as THREE from "three";
import { VIEW } from "@/lib/view";
import { RIG } from "@/lib/rig";

const DIVE_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const DIVE_FRAG = `
precision highp float;
varying vec2 vUv;

uniform float uDive;
uniform float uDeep;
uniform float uTime;
uniform float uIsFront;
uniform vec3 uBeerColor;
uniform vec3 uDeepColor;
uniform vec3 uFoamColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  if (uDive <= 0.002) discard;

  // Screen y in -1..1
  float y = vUv.y * 2.0 - 1.0;
  float x = vUv.x * 2.0 - 1.0;

  float level = -1.08 + 2.38 * uDive;
  float wave = 0.014 * sin(6.0 * x + uTime * 1.4)
             + 0.008 * sin(15.0 * x - uTime * 1.9)
             + 0.004 * sin(33.0 * x + uTime * 2.8);
  float surface = level + wave;

  float rag = (noise(vec2(x * 16.0 + uTime * 0.4, y * 12.0)) - 0.5) * 0.032;
  float foamBand = 0.048 + 0.015 * sin(x * 11.0 - uTime);

  if (y > surface + foamBand + rag) {
    discard;
  }

  float distSurf = surface - y;

  // Foam head band
  if (distSurf < foamBand + rag && distSurf > -foamBand * 0.7) {
    float cell = noise(vec2(x * 38.0, (y - surface) * 65.0 + uTime * 0.5));
    float cell2 = noise(vec2(x * 85.0 - uTime * 0.3, (y - surface) * 110.0));
    float foamMask = smoothstep(-foamBand * 0.65, 0.0, distSurf) *
                     (1.0 - smoothstep(0.01, foamBand + rag, distSurf));
    vec3 fCol = mix(uFoamColor * 0.9, vec3(1.0), cell * 0.55 + cell2 * 0.35);
    float alpha = mix(0.88, 0.97, uIsFront) * foamMask;
    if (alpha < 0.02) discard;
    gl_FragColor = vec4(fCol, alpha);
    return;
  }

  float depth = clamp(distSurf * 0.52, 0.0, 1.0);

  // Body color with warm glow near surface and darkening deeper
  vec3 glowCol = mix(uBeerColor * 1.35, uFoamColor, 0.28);
  vec3 col = mix(glowCol, uBeerColor, smoothstep(0.0, 0.25, depth));
  col = mix(col, uBeerColor * 0.46, smoothstep(0.25, 0.9, depth));

  // Slanted light shafts
  float rayU = x * 0.85 + y * 0.42;
  float shaft = pow(max(0.0, sin(rayU * 11.0 + uTime * 0.45) * 0.5 + 0.5), 4.0)
              + pow(max(0.0, sin(rayU * 19.0 - uTime * 0.3) * 0.5 + 0.5), 6.0) * 0.5;
  float rayFade = (1.0 - smoothstep(0.0, 0.75, depth)) * (1.0 - uDeep * 0.6);
  col += vec3(0.32, 0.24, 0.14) * shaft * rayFade;

  // Caustics near surface
  float caust = noise(vec2(x * 14.0 + uTime * 0.8, y * 10.0 - uTime * 0.6));
  col += vec3(0.2, 0.16, 0.1) * smoothstep(0.65, 0.95, caust) * (1.0 - smoothstep(0.0, 0.22, depth));

  // Subtle haze specks
  float speck = hash(floor(vec2(x * 120.0, y * 90.0 + uTime * 2.0)));
  if (speck > 0.992) col += 0.12;

  // Deep darkening toward dark mood (keep rich beer clarity so can stays clearly visible)
  col = mix(col, uDeepColor * 0.45, uDeep * 0.42);

  float baseAlpha = uIsFront > 0.5 ? (0.13 + shaft * 0.08 * rayFade) : 0.94;
  // Smooth fade out as we transition out of dive into read
  float outFade = 1.0 - smoothstep(0.75, 1.0, RIG_SPOT_PLACEHOLDER);
  gl_FragColor = vec4(col, baseAlpha * outFade);
}
`.replace("RIG_SPOT_PLACEHOLDER", "0.0");

function createBubbleTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 64, 64);

  // Soft outer rim + crescent highlight for DOF look
  const grad = ctx.createRadialGradient(32, 32, 12, 32, 32, 28);
  grad.addColorStop(0, "rgba(255,255,255,0.03)");
  grad.addColorStop(0.72, "rgba(255,255,255,0.22)");
  grad.addColorStop(0.88, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(23, 22, 4.5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

interface BubbleItem {
  x: number;
  y: number;
  z: number;
  speed: number;
  size: number;
  wobblePhase: number;
}

export class DiveTideSystem {
  group: THREE.Group;
  backSheet: THREE.Mesh;
  frontSheet: THREE.Mesh;
  bubblesMesh: THREE.Points;

  private backMat: THREE.ShaderMaterial;
  private frontMat: THREE.ShaderMaterial;
  private bubbleMat: THREE.ShaderMaterial;
  private bubbles: BubbleItem[] = [];
  private bubblePositions: Float32Array;
  private bubbleSizes: Float32Array;
  private bubbleAlphas: Float32Array;

  constructor() {
    this.group = new THREE.Group();

    const makeSheetMat = (isFront: number) =>
      new THREE.ShaderMaterial({
        vertexShader: DIVE_VERT,
        fragmentShader: DIVE_FRAG.replace(
          "float outFade = 1.0 - smoothstep(0.75, 1.0, 0.0);",
          "float outFade = uFade;"
        ).replace(
          "uniform float uIsFront;",
          "uniform float uIsFront;\nuniform float uFade;"
        ),
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uDive: { value: 0 },
          uDeep: { value: 0 },
          uTime: { value: 0 },
          uIsFront: { value: isFront },
          uFade: { value: 1 },
          uBeerColor: { value: new THREE.Color("#c85b18") },
          uDeepColor: { value: new THREE.Color("#2b0d06") },
          uFoamColor: { value: new THREE.Color("#f8ecd7") },
        },
      });

    this.backMat = makeSheetMat(0);
    this.frontMat = makeSheetMat(1);

    // Full-screen planes sized generously for camera FOV 30 at z=10
    this.backSheet = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), this.backMat);
    this.backSheet.position.z = -3.0;
    this.backSheet.renderOrder = 1;

    this.frontSheet = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), this.frontMat);
    this.frontSheet.position.z = 2.6;
    this.frontSheet.renderOrder = 15;

    // DOF Bubbles via custom Points shader
    const count = VIEW.isMobile ? 170 : 320;
    this.bubblePositions = new Float32Array(count * 3);
    this.bubbleSizes = new Float32Array(count);
    this.bubbleAlphas = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const z = -2.2 + Math.random() * 4.4;
      const distFromCan = Math.abs(z);
      const size = (0.04 + Math.random() * 0.09) * (1 + distFromCan * 0.65);
      const b: BubbleItem = {
        x: (Math.random() - 0.5) * 11,
        y: (Math.random() - 0.5) * 6.5,
        z,
        speed: 0.45 + Math.random() * 0.95,
        size,
        wobblePhase: Math.random() * Math.PI * 2,
      };
      this.bubbles.push(b);
      this.bubblePositions[i * 3] = b.x;
      this.bubblePositions[i * 3 + 1] = b.y;
      this.bubblePositions[i * 3 + 2] = b.z;
      this.bubbleSizes[i] = b.size;
      this.bubbleAlphas[i] = 0.25 + (1 - Math.min(1, distFromCan / 2.2)) * 0.55;
    }

    const bGeom = new THREE.BufferGeometry();
    bGeom.setAttribute("position", new THREE.BufferAttribute(this.bubblePositions, 3));
    bGeom.setAttribute("aSize", new THREE.BufferAttribute(this.bubbleSizes, 1));
    bGeom.setAttribute("aAlpha", new THREE.BufferAttribute(this.bubbleAlphas, 1));

    const bTex = createBubbleTexture();
    this.bubbleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTex: { value: bTex },
        uOpacity: { value: 0 },
        uPixelRatio: { value: Math.min(2, window.devicePixelRatio || 1) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        varying float vAlpha;
        uniform float uPixelRatio;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (460.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float a = tex.a * vAlpha * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(tex.rgb, a);
        }
      `,
    });

    this.bubblesMesh = new THREE.Points(bGeom, this.bubbleMat);
    this.bubblesMesh.renderOrder = 16;

    this.group.add(this.backSheet, this.frontSheet, this.bubblesMesh);
    this.group.visible = false;
  }

  update(
    dt: number,
    time: number,
    worldW: number,
    worldH: number,
    beerColorHex: string,
    deepColorHex: string,
    foamColorHex: string
  ): void {
    const dive = RIG.progress.dive;
    const spot = RIG.progress.spot;
    const pastDive =
      RIG.progress.read > 0.15 ||
      RIG.progress.burst > 0.05 ||
      RIG.progress.chillCircle > 0.05 ||
      RIG.progress.taproom > 0.05 ||
      RIG.progress.range > 0.05;
    const visible = dive > 0.005 && spot < 0.96 && !pastDive;
    this.group.visible = visible;
    if (!visible) return;

    const fade =
      (1 - Math.min(1, spot * 1.4)) *
      (1 - Math.min(1, RIG.progress.burst * 4)) *
      (1 - Math.min(1, RIG.progress.chillCircle * 4));

    // Fit sheets exactly to visible frustum at their Z planes
    const camZ = 10;
    const backScale = (camZ - this.backSheet.position.z) / camZ;
    const frontScale = (camZ - this.frontSheet.position.z) / camZ;
    this.backSheet.scale.set((worldW * backScale) / 24, (worldH * backScale) / 14, 1);
    this.frontSheet.scale.set((worldW * frontScale) / 14, (worldH * frontScale) / 8, 1);
    this.backSheet.position.y = 0.35 * (1 - backScale);
    this.frontSheet.position.y = 0.35 * (1 - frontScale);

    for (const mat of [this.backMat, this.frontMat]) {
      mat.uniforms.uDive.value = dive;
      mat.uniforms.uDeep.value = RIG.progress.deep;
      mat.uniforms.uTime.value = time;
      mat.uniforms.uFade.value = fade;
      mat.uniforms.uBeerColor.value.set(beerColorHex);
      mat.uniforms.uDeepColor.value.set(deepColorHex);
      mat.uniforms.uFoamColor.value.set(foamColorHex);
    }

    // Surface world Y in visible frustum
    const levelNorm = -1.08 + 2.38 * dive;
    const surfaceWorldY = levelNorm * (worldH * 0.5);
    const velBoost = 0.9 + Math.min(4.0, Math.abs(RIG.vel) / 500);

    const halfH = worldH * 0.58;
    const posAttr = this.bubblesMesh.geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i];
      b.y += b.speed * velBoost * dt;
      if (b.y > surfaceWorldY - 0.1 || b.y > halfH) {
        b.y = -halfH + Math.random() * 0.5;
        b.x = (Math.random() - 0.5) * worldW * 1.05;
      }
      const wx = b.x + Math.sin(time * 2.1 + b.wobblePhase) * 0.05;
      posAttr.setXYZ(i, wx, b.y, b.z);
    }
    posAttr.needsUpdate = true;

    this.bubbleMat.uniforms.uOpacity.value = Math.min(1, dive * 1.8) * fade;
  }
}

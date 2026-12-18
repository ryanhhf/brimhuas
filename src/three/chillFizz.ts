import * as THREE from "three";
import { CAN_HEIGHT, RIG } from "@/lib/rig";
import { VIEW } from "@/lib/view";

interface FizzParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  isLidFizz: boolean;
  phase: number;
}

function makeChillParticleTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 48;
  c.height = 48;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
  grad.addColorStop(0, "rgba(255,255,255,0.95)");
  grad.addColorStop(0.5, "rgba(215,240,255,0.55)");
  grad.addColorStop(1, "rgba(215,240,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(24, 24, 22, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class ChillFizzSystem {
  group: THREE.Group;
  points: THREE.Points;
  private particles: FizzParticle[] = [];
  private positions: Float32Array;
  private sizes: Float32Array;
  private mat: THREE.ShaderMaterial;

  constructor() {
    this.group = new THREE.Group();
    const total = VIEW.isMobile ? 90 : 180;
    const fizzCount = Math.floor(total * 0.4);

    this.positions = new Float32Array(total * 3);
    this.sizes = new Float32Array(total);

    for (let i = 0; i < total; i++) {
      const isLidFizz = i < fizzCount;
      this.particles.push({
        x: (Math.random() - 0.5) * 6,
        y: (Math.random() - 0.5) * 4,
        z: (Math.random() - 0.5) * 2.5,
        vx: (Math.random() - 0.5) * (isLidFizz ? 0.9 : 0.12),
        vy: isLidFizz ? 0.9 + Math.random() * 1.6 : 0.35 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.6,
        size: isLidFizz ? 0.03 + Math.random() * 0.045 : 0.035 + Math.random() * 0.055,
        isLidFizz,
        phase: Math.random() * Math.PI * 2,
      });
      this.sizes[i] = this.particles[i].size;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    geom.setAttribute("aSize", new THREE.BufferAttribute(this.sizes, 1));

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTex: { value: makeChillParticleTex() },
        uOpacity: { value: 0 },
        uPixelRatio: { value: Math.min(2, window.devicePixelRatio || 1) },
      },
      vertexShader: `
        attribute float aSize;
        uniform float uPixelRatio;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (460.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uOpacity;
        void main() {
          vec4 t = texture2D(uTex, gl_PointCoord);
          float a = t.a * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(t.rgb, a);
        }
      `,
    });

    this.points = new THREE.Points(geom, this.mat);
    this.points.renderOrder = 14;
    this.group.add(this.points);
    this.group.visible = false;
  }

  update(
    dt: number,
    time: number,
    canPos: THREE.Vector3,
    canScale: number,
    worldW: number,
    worldH: number
  ): void {
    const frost = RIG.progress.frost;
    const fizz = RIG.progress.fizz;
    const bubbles = RIG.progress.bubbles;
    const active = (frost > 0.02 || bubbles > 0.02) && RIG.progress.range < 0.9;
    this.group.visible = active;
    if (!active) return;

    const lidY = canPos.y + canScale * CAN_HEIGHT * 0.48;
    const posAttr = this.points.geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.isLidFizz) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y > lidY + 1.4 || fizz < 0.05) {
          p.x = canPos.x + (Math.random() - 0.5) * 0.25;
          p.y = lidY + Math.random() * 0.08;
          p.z = canPos.z + (Math.random() - 0.5) * 0.2;
          p.vx = (Math.random() - 0.5) * 0.85;
          p.vy = 0.8 + Math.random() * 1.4;
        }
      } else {
        p.y += p.vy * dt;
        p.x += Math.sin(time * 1.5 + p.phase) * 0.08 * dt;
        if (p.y > worldH * 0.55) {
          p.y = -worldH * 0.55;
          p.x = (Math.random() - 0.5) * worldW * 0.9;
        }
      }
      posAttr.setXYZ(i, p.x, p.y, p.z);
    }
    posAttr.needsUpdate = true;

    this.mat.uniforms.uOpacity.value =
      Math.max(frost, bubbles) * (1 - RIG.progress.range) * 0.75;
  }
}

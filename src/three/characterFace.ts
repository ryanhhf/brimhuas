import * as THREE from "three";
import { BreathType } from "@/data/beers";

interface BreathParticle {
  mesh: THREE.Sprite;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
  spin: number;
}

const spriteTexCache = new Map<string, THREE.CanvasTexture>();

function getBreathTexture(kind: BreathType): THREE.CanvasTexture {
  const cached = spriteTexCache.get(kind);
  if (cached) return cached;

  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 96, 96);

  switch (kind) {
    case "fire": {
      const grad = ctx.createRadialGradient(54, 48, 4, 48, 48, 42);
      grad.addColorStop(0, "#fff8b8");
      grad.addColorStop(0.35, "#ffae2b");
      grad.addColorStop(0.75, "#e63917");
      grad.addColorStop(1, "rgba(230,57,23,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(88, 48);
      ctx.quadraticCurveTo(36, 12, 12, 48);
      ctx.quadraticCurveTo(36, 84, 88, 48);
      ctx.fill();
      break;
    }
    case "frost": {
      const grad = ctx.createRadialGradient(48, 48, 4, 48, 48, 42);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.45, "#a6dbff");
      grad.addColorStop(1, "rgba(64,140,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, Math.PI * 2);
      ctx.fill();
      // Snowflake cross
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(48, 48);
        ctx.rotate((i * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case "steam": {
      const grad = ctx.createRadialGradient(48, 48, 6, 48, 48, 42);
      grad.addColorStop(0, "rgba(255,245,220,0.92)");
      grad.addColorStop(0.55, "rgba(220,200,165,0.45)");
      grad.addColorStop(1, "rgba(220,200,165,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(48, 48, 42, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sparkle": {
      ctx.fillStyle = "#fff5b0";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i % 2 === 0 ? 40 : 12;
        if (i === 0) ctx.moveTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r);
        else ctx.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "juice": {
      const grad = ctx.createRadialGradient(48, 48, 6, 48, 48, 40);
      grad.addColorStop(0, "#ffe575");
      grad.addColorStop(0.5, "#ff8b2b");
      grad.addColorStop(1, "rgba(255,100,40,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(48, 48, 40, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "sour": {
      const grad = ctx.createRadialGradient(48, 48, 6, 48, 48, 38);
      grad.addColorStop(0, "rgba(255,220,245,0.95)");
      grad.addColorStop(0.6, "rgba(223,96,184,0.75)");
      grad.addColorStop(1, "rgba(155,47,124,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(48, 48, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(48, 48, 22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  spriteTexCache.set(kind, tex);
  return tex;
}

export class CharacterFaceRig {
  group: THREE.Group;
  breathGroup: THREE.Group;

  private leftPupil: THREE.Mesh;
  private rightPupil: THREE.Mesh;
  private leftEyeGroup: THREE.Group;
  private rightEyeGroup: THREE.Group;
  private leftBrow: THREE.Mesh;
  private rightBrow: THREE.Mesh;
  private smileMesh: THREE.Mesh;
  private oMouthMesh: THREE.Mesh;
  private leftCheek: THREE.Mesh;
  private rightCheek: THREE.Mesh;

  private breathType: BreathType;
  private particles: BreathParticle[] = [];
  private breathTex: THREE.CanvasTexture;

  private pupilX = 0;
  private pupilY = 0;
  private nextBlink = 1.8;
  private blinkTimer = 0;
  private gaspClock = 0;
  private breathClock = -1.6; // First breath 1.6s after landing
  private breathing = false;
  private breathTimer = 0;
  private emitAccum = 0;

  constructor(breathType: BreathType) {
    this.breathType = breathType;
    this.group = new THREE.Group();
    this.breathGroup = new THREE.Group();
    this.breathTex = getBreathTexture(breathType);

    const blackMat = new THREE.MeshBasicMaterial({ color: "#16120e" });
    const whiteMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
    const pinkCheekMat = new THREE.MeshBasicMaterial({
      color: "#ff728a",
      transparent: true,
      opacity: 0.78,
    });
    const tongueMat = new THREE.MeshBasicMaterial({ color: "#ff5c78" });

    // Eyes
    const makeEye = (x: number) => {
      const eg = new THREE.Group();
      eg.position.set(x, 0.08, 0.01);

      const rim = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), blackMat);
      const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.098, 24), whiteMat);
      sclera.position.z = 0.002;

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.048, 20), blackMat);
      pupil.position.z = 0.004;

      const glint = new THREE.Mesh(new THREE.CircleGeometry(0.017, 12), whiteMat);
      glint.position.set(0.018, 0.018, 0.006);
      pupil.add(glint);

      eg.add(rim, sclera, pupil);
      return { eg, pupil };
    };

    const lEye = makeEye(-0.125);
    const rEye = makeEye(0.125);
    this.leftEyeGroup = lEye.eg;
    this.rightEyeGroup = rEye.eg;
    this.leftPupil = lEye.pupil;
    this.rightPupil = rEye.pupil;

    // Arched brows
    const browGeom = new THREE.PlaneGeometry(0.14, 0.028);
    this.leftBrow = new THREE.Mesh(browGeom, blackMat);
    this.leftBrow.position.set(-0.125, 0.23, 0.01);
    this.leftBrow.rotation.z = 0.15;

    this.rightBrow = new THREE.Mesh(browGeom, blackMat);
    this.rightBrow.position.set(0.125, 0.23, 0.01);
    this.rightBrow.rotation.z = -0.15;

    // Smile + tongue
    const smileShape = new THREE.Shape();
    smileShape.moveTo(-0.12, 0);
    smileShape.quadraticCurveTo(0, -0.02, 0.12, 0);
    smileShape.quadraticCurveTo(0, -0.18, -0.12, 0);
    this.smileMesh = new THREE.Mesh(new THREE.ShapeGeometry(smileShape), blackMat);
    this.smileMesh.position.set(0, -0.06, 0.01);

    const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.048, 16, 0, Math.PI), tongueMat);
    tongue.position.set(0, -0.085, 0.002);
    this.smileMesh.add(tongue);

    // Hidden "O" mouth for gasping / breathing
    this.oMouthMesh = new THREE.Mesh(new THREE.CircleGeometry(0.075, 20), blackMat);
    this.oMouthMesh.position.set(0, -0.11, 0.01);
    const oInner = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), tongueMat);
    oInner.position.z = 0.002;
    this.oMouthMesh.add(oInner);
    this.oMouthMesh.visible = false;

    // Blush cheeks
    const cheekGeom = new THREE.CircleGeometry(0.062, 16);
    this.leftCheek = new THREE.Mesh(cheekGeom, pinkCheekMat);
    this.leftCheek.position.set(-0.22, -0.04, 0.005);

    this.rightCheek = new THREE.Mesh(cheekGeom, pinkCheekMat);
    this.rightCheek.position.set(0.22, -0.04, 0.005);

    this.group.add(
      this.leftEyeGroup,
      this.rightEyeGroup,
      this.leftBrow,
      this.rightBrow,
      this.smileMesh,
      this.oMouthMesh,
      this.leftCheek,
      this.rightCheek
    );
  }

  triggerBreath(): void {
    this.breathing = true;
    this.breathTimer = 0;
  }

  resetBreathClock(): void {
    this.breathClock = -1.6;
    this.breathing = false;
  }

  update(
    dt: number,
    pointerX: number,
    pointerY: number,
    cameraQuat: THREE.Quaternion,
    fruitWorldPos: THREE.Vector3,
    breathDirX = -1
  ): void {
    // Keep face camera-facing, upright, just in front of the fruit
    this.group.quaternion.copy(cameraQuat);

    // Pupils chase cursor
    const targetPx = Math.max(-0.036, Math.min(0.036, pointerX * 0.038));
    const targetPy = Math.max(-0.036, Math.min(0.036, pointerY * 0.038));
    this.pupilX += (targetPx - this.pupilX) * (1 - Math.exp(-10 * dt));
    this.pupilY += (targetPy - this.pupilY) * (1 - Math.exp(-10 * dt));
    this.leftPupil.position.set(this.pupilX, this.pupilY, 0.004);
    this.rightPupil.position.set(this.pupilX, this.pupilY, 0.004);

    // Blink
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkTimer = 0.16;
      this.nextBlink = 2.2 + Math.random() * 2.6;
    }
    if (this.blinkTimer > 0) {
      this.blinkTimer -= dt;
      const blinkScale = Math.max(0.08, Math.abs(this.blinkTimer - 0.08) / 0.08);
      this.leftEyeGroup.scale.y = blinkScale;
      this.rightEyeGroup.scale.y = blinkScale;
    } else {
      this.leftEyeGroup.scale.y = 1;
      this.rightEyeGroup.scale.y = 1;
    }

    // Periodic gasp every 7.2s
    this.gaspClock += dt;
    const isGasping = this.gaspClock % 7.2 > 6.85;

    // Periodic breath (1.6s after landing, then every 9s)
    this.breathClock += dt;
    if (!this.breathing && this.breathClock >= 0) {
      this.breathing = true;
      this.breathTimer = 0;
      this.breathClock = -9.0;
    }

    if (this.breathing) {
      this.breathTimer += dt;
      const dur = 0.95;
      if (this.breathTimer >= dur) {
        this.breathing = false;
      } else {
        this.emitAccum += dt * 26;
        while (this.emitAccum >= 1) {
          this.emitAccum -= 1;
          const mat = new THREE.SpriteMaterial({
            map: this.breathTex,
            transparent: true,
            depthTest: false,
            depthWrite: false,
          });
          const sp = new THREE.Sprite(mat);
          sp.renderOrder = 25;
          sp.position.set(
            fruitWorldPos.x + breathDirX * 0.16,
            fruitWorldPos.y - 0.06,
            fruitWorldPos.z + 0.35
          );
          const baseScale = 0.16 + Math.random() * 0.18;
          sp.scale.setScalar(baseScale);
          this.breathGroup.add(sp);
          this.particles.push({
            mesh: sp,
            vx: breathDirX * (1.8 + Math.random() * 1.4),
            vy: (Math.random() - 0.35) * 0.65,
            vz: 0.15,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.3,
            baseScale,
            spin: (Math.random() - 0.5) * 4,
          });
        }
      }
    }

    // Facial expression while breathing or gasping
    const breathActive = this.breathing && this.breathTimer < 0.75;
    this.smileMesh.visible = !breathActive && !isGasping;
    this.oMouthMesh.visible = breathActive || isGasping;
    const cheekSwell = breathActive ? 1.75 : 1.0;
    this.leftCheek.scale.setScalar(cheekSwell);
    this.rightCheek.scale.setScalar(cheekSwell);
    this.leftBrow.position.y = isGasping ? 0.27 : breathActive ? 0.21 : 0.23;
    this.rightBrow.position.y = isGasping ? 0.27 : breathActive ? 0.21 : 0.23;

    // Update active breath particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.breathGroup.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const sc = p.baseScale * (0.65 + t * 1.15);
      p.mesh.scale.setScalar(sc);
      p.mesh.material.opacity = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      p.mesh.material.rotation += p.spin * dt;
    }
  }
}

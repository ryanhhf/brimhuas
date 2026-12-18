import * as THREE from "three";
import { BEERS, Beer } from "@/data/beers";
import { CAN_HEIGHT, RIG, clamp01, lerp } from "@/lib/rig";
import { VIEW } from "@/lib/view";
import { getIngredientTemplate } from "@/three/ingredients";
import { CharacterFaceRig } from "@/three/characterFace";

interface GarnishSlot {
  x: number; // in can-height units
  y: number;
  z: number;
  size: number;
  rx: number;
  ry: number;
  rz: number;
  delay: number;
  depthWeight: number;
  phase: number;
  isCharacter?: boolean;
}

const DESKTOP_SLOTS: GarnishSlot[] = [
  { x: -0.62, y: 0.34, z: 0.25, size: 0.56, rx: 0.2, ry: 0.4, rz: -0.3, delay: 0.05, depthWeight: 0.22 },
  { x: 0.64, y: -0.14, z: 0.36, size: 0.46, rx: 0.05, ry: -0.2, rz: 0.1, delay: 0.14, depthWeight: 0.28, isCharacter: true },
  { x: -0.88, y: -0.12, z: -0.15, size: 0.26, rx: 0.5, ry: 0.8, rz: 0.4, delay: 0.18, depthWeight: 0.16 },
  { x: 0.88, y: 0.38, z: -0.1, size: 0.28, rx: -0.4, ry: 0.3, rz: -0.5, delay: 0.24, depthWeight: 0.18 },
  { x: 1.18, y: 0.04, z: -0.25, size: 0.24, rx: 0.3, ry: -0.5, rz: 0.7, delay: 0.29, depthWeight: 0.14 },
  { x: -0.68, y: -0.68, z: 0.12, size: 0.48, rx: 0.3, ry: 0.2, rz: -0.8, delay: 0.12, depthWeight: 0.2 },
  { x: 0.82, y: -0.58, z: 0.18, size: 0.52, rx: -0.2, ry: 0.5, rz: 0.9, delay: 0.2, depthWeight: 0.24 },
  { x: 1.28, y: -0.78, z: -0.2, size: 0.46, rx: 0.4, ry: -0.3, rz: 0.4, delay: 0.28, depthWeight: 0.16 },
  { x: 1.12, y: 0.68, z: 0.05, size: 0.44, rx: -0.3, ry: 0.4, rz: -0.6, delay: 0.32, depthWeight: 0.19 },
].map((s, idx) => ({ ...s, phase: idx * 1.17 }));

const MOBILE_SLOTS: GarnishSlot[] = [
  { x: -0.56, y: 0.28, z: 0.22, size: 0.42, rx: 0.2, ry: 0.4, rz: -0.3, delay: 0.05, depthWeight: 0.14 },
  { x: 0.56, y: -0.14, z: 0.32, size: 0.38, rx: 0.05, ry: -0.2, rz: 0.1, delay: 0.14, depthWeight: 0.18, isCharacter: true },
  { x: -0.72, y: -0.22, z: -0.1, size: 0.2, rx: 0.5, ry: 0.8, rz: 0.4, delay: 0.18, depthWeight: 0.1 },
  { x: 0.74, y: 0.3, z: -0.1, size: 0.2, rx: -0.4, ry: 0.3, rz: -0.5, delay: 0.24, depthWeight: 0.12 },
  { x: -0.58, y: -0.56, z: 0.1, size: 0.36, rx: 0.3, ry: 0.2, rz: -0.8, delay: 0.15, depthWeight: 0.12 },
  { x: 0.64, y: -0.52, z: 0.14, size: 0.38, rx: -0.2, ry: 0.5, rz: 0.9, delay: 0.22, depthWeight: 0.14 },
].map((s, idx) => ({ ...s, phase: idx * 1.17 }));

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export interface BeerGarnishKit {
  beerId: string;
  group: THREE.Group;
  pieces: THREE.Mesh[];
  slots: GarnishSlot[];
  face: CharacterFaceRig;
  characterMesh: THREE.Mesh;
  state: "pooled" | "arriving" | "resting" | "leaving";
  arriveStart: number;
  arriveSide: number;
  leaveStart: number;
  leaveDir: number;
}

export function buildBeerGarnishKit(beer: Beer): BeerGarnishKit {
  const slots = VIEW.isMobile ? MOBILE_SLOTS : DESKTOP_SLOTS;
  const group = new THREE.Group();
  group.visible = false;

  // Lead large ingredient & small secondary (prefer hop if beer has one)
  const leadIng = beer.ingredients[0];
  const smallIng =
    beer.ingredients.find((i) => i.type === "hop") ?? beer.ingredients[1];

  const pieces: THREE.Mesh[] = [];
  let characterMesh!: THREE.Mesh;

  slots.forEach((slot, idx) => {
    let tpl;
    if (idx < 2) {
      tpl = getIngredientTemplate(leadIng.type, leadIng.color);
    } else if (idx < (VIEW.isMobile ? 4 : 5)) {
      tpl = getIngredientTemplate(smallIng.type, smallIng.color);
    } else {
      tpl = getIngredientTemplate("leaf");
    }

    const mat = tpl.material.clone();
    mat.transparent = true;
    const mesh = new THREE.Mesh(tpl.geometry, mat);
    mesh.castShadow = false;
    group.add(mesh);
    pieces.push(mesh);

    if (slot.isCharacter) {
      characterMesh = mesh;
    }
  });

  const face = new CharacterFaceRig(beer.breath);
  group.add(face.group, face.breathGroup);

  return {
    beerId: beer.id,
    group,
    pieces,
    slots,
    face,
    characterMesh,
    state: "pooled",
    arriveStart: 0,
    arriveSide: 1,
    leaveStart: 0,
    leaveDir: -1,
  };
}

export class HeroGarnishManager {
  group: THREE.Group;
  private kits = new Map<string, BeerGarnishKit>();
  private activeBeerId = BEERS[0].id;
  private leavingKits: BeerGarnishKit[] = [];
  private tmpPos = new THREE.Vector3();

  constructor() {
    this.group = new THREE.Group();
    // Build initial active beer kit right away
    const first = buildBeerGarnishKit(BEERS[0]);
    first.state = "arriving";
    first.arriveStart = -1;
    this.kits.set(BEERS[0].id, first);
    this.group.add(first.group);
  }

  getOrBuildKit(beer: Beer): BeerGarnishKit {
    let kit = this.kits.get(beer.id);
    if (!kit) {
      kit = buildBeerGarnishKit(beer);
      this.kits.set(beer.id, kit);
      this.group.add(kit.group);
    }
    return kit;
  }

  prewarmAllIdle(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera
  ): void {
    let idx = 1;
    const scheduleNext = () => {
      if (idx >= BEERS.length) return;
      const beer = BEERS[idx++];
      const kit = this.getOrBuildKit(beer);
      const prevVis = kit.group.visible;
      kit.group.visible = true;
      try {
        renderer.compile(scene, camera);
      } catch {
        // ignore if context not ready
      }
      kit.group.visible = prevVis;

      if (typeof requestIdleCallback !== "undefined") {
        requestIdleCallback(scheduleNext, { timeout: 1200 });
      } else {
        setTimeout(scheduleNext, 120);
      }
    };

    setTimeout(() => {
      if (typeof requestIdleCallback !== "undefined") {
        requestIdleCallback(scheduleNext, { timeout: 1200 });
      } else {
        setTimeout(scheduleNext, 120);
      }
    }, 1200);
  }

  switchBeer(newBeer: Beer, dir: 1 | -1, now: number): void {
    if (newBeer.id === this.activeBeerId) return;

    const oldKit = this.kits.get(this.activeBeerId);
    if (oldKit && oldKit.state !== "pooled") {
      oldKit.state = "leaving";
      oldKit.leaveStart = now;
      oldKit.leaveDir = -dir;
      if (!this.leavingKits.includes(oldKit)) {
        this.leavingKits.push(oldKit);
      }
    }

    this.activeBeerId = newBeer.id;
    const nextKit = this.getOrBuildKit(newBeer);
    // Remove from leaving if it was still leaving
    const li = this.leavingKits.indexOf(nextKit);
    if (li >= 0) this.leavingKits.splice(li, 1);

    nextKit.state = "arriving";
    nextKit.arriveStart = now;
    nextKit.arriveSide = dir;
    nextKit.group.visible = true;
    nextKit.face.resetBreathClock();
  }

  update(
    dt: number,
    now: number,
    canPos: THREE.Vector3,
    canScale: number,
    cameraQuat: THREE.Quaternion
  ): void {
    const heroPresence =
      clamp01((RIG.progress.intro - 0.15) / 0.85) *
      (1 - clamp01(RIG.progress.story * 2.2));
    const spread = 1 + 1.4 * RIG.progress.story;
    const canH = canScale * CAN_HEIGHT;

    if (heroPresence <= 0.005) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    const updateKit = (kit: BeerGarnishKit) => {
      if (kit.state === "pooled") {
        kit.group.visible = false;
        return;
      }

      if (kit.state === "arriving" && kit.arriveStart < 0) {
        kit.arriveStart = now;
      }

      if (kit.state === "leaving") {
        const age = now - kit.leaveStart;
        if (age > 1.4) {
          kit.state = "pooled";
          kit.group.visible = false;
          return;
        }
        const q = clamp01(age / 0.75);
        const q2 = q * q;
        kit.pieces.forEach((mesh, i) => {
          const sl = kit.slots[i];
          const px = canPos.x + (sl.x * spread + kit.leaveDir * 2.5 * q2) * canH;
          const py = canPos.y + (sl.y * spread + 1.2 * q2) * canH;
          const pz = canPos.z + sl.z * canH;
          mesh.position.set(px, py, pz);
          mesh.rotation.set(sl.rx + q * 4, sl.ry + q * 6, sl.rz + q * 3);
          mesh.scale.setScalar(sl.size * canScale * (1 - 0.65 * q));
          (mesh.material as THREE.MeshStandardMaterial).opacity =
            (1 - q) * heroPresence;
        });
        kit.face.group.visible = false;
        kit.face.breathGroup.visible = false;
        return;
      }

      // Arriving or resting
      const age = now - kit.arriveStart;
      let allDone = true;

      kit.pieces.forEach((mesh, i) => {
        const sl = kit.slots[i];
        let p = 1;
        if (kit.state === "arriving") {
          p = clamp01((age - 0.25 - sl.delay * 0.8) / 1.0);
          if (p < 1) allDone = false;
        }

        const scaleFactor = kit.state === "arriving" ? easeOutBack(p) : 1;
        const startOffset = 1.6 + (i % 3) * 0.35;
        const offX =
          kit.state === "arriving"
            ? kit.arriveSide * lerp(startOffset, 0, easeOutCubic(p))
            : 0;
        const spinExtra = kit.state === "arriving" ? 4.0 * (1 - p) : 0;

        const bob = Math.sin(now * 1.4 + sl.phase) * 0.022;
        const px =
          canPos.x +
          (sl.x * spread + offX) * canH +
          RIG.pointerX * sl.depthWeight * 0.35;
        const py =
          canPos.y +
          (sl.y * spread + bob) * canH +
          RIG.pointerY * sl.depthWeight * 0.25;
        const pz = canPos.z + sl.z * canH;

        mesh.position.set(px, py, pz);
        mesh.rotation.set(
          sl.rx + Math.sin(now * 0.7 + sl.phase) * 0.14,
          sl.ry + now * 0.18 + spinExtra,
          sl.rz + Math.cos(now * 0.55 + sl.phase) * 0.12
        );
        mesh.scale.setScalar(Math.max(0.001, sl.size * canScale * scaleFactor));
        (mesh.material as THREE.MeshStandardMaterial).opacity =
          heroPresence * clamp01(p * 3);
      });

      if (kit.state === "arriving" && allDone) {
        kit.state = "resting";
      }

      // Position character face right in front of characterMesh
      const charVisible = heroPresence > 0.35;
      kit.face.group.visible = charVisible;
      kit.face.breathGroup.visible = charVisible;
      if (charVisible) {
        this.tmpPos.copy(kit.characterMesh.position);
        const charR = 0.24 * canScale;
        kit.face.group.position.set(this.tmpPos.x, this.tmpPos.y, this.tmpPos.z + charR);
        kit.face.group.scale.setScalar(
          Math.max(0.001, kit.characterMesh.scale.x * 1.35)
        );
        kit.face.update(dt, RIG.pointerX, RIG.pointerY, cameraQuat, this.tmpPos, -1);
      }
    };

    const activeKit = this.kits.get(this.activeBeerId);
    if (activeKit) {
      activeKit.group.visible = true;
      updateKit(activeKit);
    }

    for (let i = this.leavingKits.length - 1; i >= 0; i--) {
      const lk = this.leavingKits[i];
      updateKit(lk);
      if (lk.state === "pooled") {
        this.leavingKits.splice(i, 1);
      }
    }
  }
}

interface RangePeekItem {
  beer: Beer;
  group: THREE.Group;
  fruitMesh: THREE.Mesh;
  face: CharacterFaceRig;
  burstGroup: THREE.Group;
  burstMeshes: THREE.Mesh[];
  openAnim: number;
  wasOpen: boolean;
}

export class RangePeekManager {
  group: THREE.Group;
  private items: RangePeekItem[] = [];
  private tmpPos = new THREE.Vector3();

  constructor() {
    this.group = new THREE.Group();

    for (const beer of BEERS) {
      const itemGroup = new THREE.Group();
      const lead = beer.ingredients[0];
      const tpl = getIngredientTemplate(lead.type, lead.color);
      const fruitMesh = new THREE.Mesh(tpl.geometry, tpl.material);
      const face = new CharacterFaceRig(beer.breath);

      const burstGroup = new THREE.Group();
      const burstMeshes: THREE.Mesh[] = [];
      for (let b = 0; b < 6; b++) {
        const ing = beer.ingredients[b % 3];
        const bTpl = getIngredientTemplate(ing.type, ing.color);
        const m = new THREE.Mesh(bTpl.geometry, bTpl.material);
        burstGroup.add(m);
        burstMeshes.push(m);
      }

      itemGroup.add(fruitMesh, face.group, face.breathGroup, burstGroup);
      this.group.add(itemGroup);
      this.items.push({
        beer,
        group: itemGroup,
        fruitMesh,
        face,
        burstGroup,
        burstMeshes,
        openAnim: 0,
        wasOpen: false,
      });
    }
    this.group.visible = false;
  }

  update(
    dt: number,
    now: number,
    canPositions: THREE.Vector3[],
    canScales: number[],
    hoveredCard: number | null,
    openCard: number | null,
    cameraQuat: THREE.Quaternion
  ): void {
    const range = RIG.progress.range;
    const vis = range > 0.15;
    this.group.visible = vis;
    if (!vis) return;

    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      const out = easeOutBack(clamp01(range * 1.6 - 0.5 - 0.07 * i));
      if (out <= 0.01) {
        it.group.visible = false;
        continue;
      }
      it.group.visible = true;

      const canPos = canPositions[i];
      const canScale = canScales[i];
      const canH = canScale * CAN_HEIGHT;
      const isHover = hoveredCard === i;
      const isOpen = openCard === i;

      if (isOpen && !it.wasOpen) {
        it.face.triggerBreath();
      }
      it.wasOpen = isOpen;
      it.openAnim += ((isOpen ? 1 : 0) - it.openAnim) * (1 - Math.exp(-8 * dt));

      // Desktop slides right from behind shoulder; phone peeks on left margin of card
      const sideDir = VIEW.isMobile ? -1 : 1;
      const slideX =
        sideDir *
        canH *
        (0.28 + 0.19 * out + (isHover ? 0.08 : 0) + it.openAnim * 0.08);
      const slideY =
        canH * ((VIEW.isMobile ? 0.05 : -0.02) + (isHover ? 0.04 : 0));

      const px = canPos.x + slideX;
      const py = canPos.y + slideY;
      const pz = canPos.z + (isHover || isOpen ? 0.18 : -0.08);

      const fScale =
        canScale * 0.52 * out * (isHover ? 1.14 : 1.0) * (1 + it.openAnim * 0.08);

      it.fruitMesh.position.set(px, py, pz);
      it.fruitMesh.scale.setScalar(fScale);
      it.fruitMesh.rotation.set(0.1, now * 0.4 + i, Math.sin(now + i) * 0.1);

      this.tmpPos.set(px, py, pz);
      it.face.group.position.set(px, py, pz + fScale * 0.42);
      it.face.group.scale.setScalar(fScale * 1.15);
      it.face.update(
        dt,
        RIG.pointerX,
        RIG.pointerY,
        cameraQuat,
        this.tmpPos,
        VIEW.isMobile ? 1 : -1
      );

      // Burst ingredients when card is opened
      it.burstGroup.visible = it.openAnim > 0.02;
      if (it.burstGroup.visible) {
        it.burstMeshes.forEach((bm, bi) => {
          const ang = (bi / it.burstMeshes.length) * Math.PI * 2 + now * 0.8;
          const r = canH * 0.52 * it.openAnim;
          bm.position.set(
            canPos.x + Math.cos(ang) * r,
            canPos.y + Math.sin(ang * 1.5) * r * 0.6,
            canPos.z + 0.16 + Math.sin(ang) * 0.12
          );
          bm.scale.setScalar(canScale * 0.25 * it.openAnim);
          bm.rotation.set(now + bi, now * 1.2 + bi, 0);
        });
      }
    }
  }
}

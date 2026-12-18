import * as THREE from "three";
import { BEERS } from "@/data/beers";
import { CAN_HEIGHT, RIG, clamp01, damp } from "@/lib/rig";
import { VIEW } from "@/lib/view";
import { getIngredientTemplate } from "@/three/ingredients";

interface PieceSpec {
  ingredientIdx: number;
  isOrbit: boolean;
  angle0: number;
  speed: number;
  radiusFrac: number;
  heightOff: number;
  y0: number;
  riseSpeed: number;
  varScale: number;
  delay: number;
  tumbleAxis: THREE.Vector3;
  tumbleSpeed: number;
}

interface BeerStormPool {
  group: THREE.Group;
  meshes: THREE.InstancedMesh[]; // 1 per ingredient type (3 ingredients)
  specsByIng: PieceSpec[][];
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export class FlavourStormSystem {
  group: THREE.Group;
  private pools: BeerStormPool[] = [];
  private dummy = new THREE.Object3D();

  public wind = 1;
  private windPhase = 0;

  constructor() {
    this.group = new THREE.Group();

    const orbitCount = VIEW.isMobile ? 4 : 5;
    const stormCount = VIEW.isMobile ? 5 : 10;
    const totalPerBeer = orbitCount + stormCount;

    for (const beer of BEERS) {
      const bGroup = new THREE.Group();
      bGroup.visible = false;

      const specsByIng: PieceSpec[][] = [[], [], []];

      for (let k = 0; k < totalPerBeer; k++) {
        const isOrbit = k < orbitCount;
        const ingIdx = k % 3;
        const axis = new THREE.Vector3(
          Math.sin(k * 1.7 + 0.5),
          Math.cos(k * 2.3 + 0.2),
          Math.sin(k * 3.1 - 0.4)
        ).normalize();

        specsByIng[ingIdx].push({
          ingredientIdx: ingIdx,
          isOrbit,
          angle0: (k / totalPerBeer) * Math.PI * 2 + beer.index * 0.7,
          speed: isOrbit ? 0.5 + (k % 3) * 0.22 : 0.28 + (k % 4) * 0.14,
          radiusFrac: isOrbit
            ? 0.48 + ((k * 0.37) % 1) * 0.42
            : 0.25 + ((k * 0.61) % 1) * 0.75,
          heightOff: ((k % 5) - 2) * 0.22,
          y0: ((k * 0.43) % 1) * 2 - 1,
          riseSpeed: 0.42 + (k % 4) * 0.2,
          varScale: isOrbit ? 0.75 + (k % 3) * 0.25 : 0.9 + (k % 4) * 0.28,
          delay: (k % 5) * 0.08,
          tumbleAxis: axis,
          tumbleSpeed: 0.9 + (k % 4) * 0.55,
        });
      }

      const meshes: THREE.InstancedMesh[] = beer.ingredients.map((ing, idx) => {
        const tpl = getIngredientTemplate(ing.type, ing.color);
        const count = Math.max(1, specsByIng[idx].length);
        const im = new THREE.InstancedMesh(tpl.geometry, tpl.material, count);
        im.frustumCulled = false;
        bGroup.add(im);
        return im;
      });

      this.group.add(bGroup);
      this.pools.push({ group: bGroup, meshes, specsByIng });
    }
  }

  update(
    dt: number,
    time: number,
    activeBeerIndex: number,
    canPos: THREE.Vector3,
    canScale: number,
    worldW: number,
    worldH: number
  ): void {
    const burst = RIG.progress.burst;
    const targetWind = 1 + Math.min(2.6, Math.abs(RIG.vel) / 650);
    const rate = targetWind > this.wind ? 5 : 1.4;
    this.wind = damp(this.wind, targetWind, rate, dt);
    RIG.wind = this.wind;
    this.windPhase += this.wind * dt;

    const active = burst > 0.005;
    this.group.visible = active;
    if (!active) return;

    const halfW = worldW * 0.5;
    const halfH = worldH * 0.5;
    const canWorldH = canScale * CAN_HEIGHT;

    for (let bi = 0; bi < this.pools.length; bi++) {
      const pool = this.pools[bi];
      const isCurr = bi === activeBeerIndex;
      pool.group.visible = isCurr;
      if (!isCurr) continue;

      for (let ingIdx = 0; ingIdx < pool.meshes.length; ingIdx++) {
        const im = pool.meshes[ingIdx];
        const specs = pool.specsByIng[ingIdx];

        for (let k = 0; k < specs.length; k++) {
          const sp = specs[k];
          const appear = easeOutBack(clamp01(burst * 1.5 - sp.delay));

          if (sp.isOrbit) {
            const angle = sp.angle0 + RIG.progress.orbit * sp.speed * 1.4 * Math.PI + this.windPhase * 0.55;
            const r = sp.radiusFrac * canWorldH * (0.3 + 0.7 * appear);
            this.dummy.position.set(
              canPos.x + Math.cos(angle) * r,
              canPos.y + sp.heightOff * canWorldH * appear,
              canPos.z + Math.sin(angle) * r
            );
            const sc = 0.24 * canScale * sp.varScale * Math.max(0.001, appear);
            this.dummy.scale.setScalar(sc);
          } else {
            const angle = sp.angle0 + this.windPhase * sp.speed;
            const r = 0.55 + halfW * 1.15 * sp.radiusFrac;
            const spanY = halfH * 2.3;
            const rawY = sp.y0 * halfH + this.windPhase * sp.riseSpeed;
            const wrappedY = ((((rawY + halfH * 1.15) % spanY) + spanY) % spanY) - halfH * 1.15;
            const edgeFade = Math.min(1, (halfH * 1.15 - Math.abs(wrappedY)) * 2.5);
            const z = Math.max(-4.2, Math.min(3.5, Math.sin(angle) * r * 0.65));
            this.dummy.position.set(Math.cos(angle) * r * 0.92, wrappedY, z);
            const sc = 0.34 * sp.varScale * Math.max(0.001, appear * Math.max(0, edgeFade));
            this.dummy.scale.setScalar(sc);
          }

          this.dummy.quaternion.setFromAxisAngle(
            sp.tumbleAxis,
            time * sp.tumbleSpeed + sp.angle0
          );
          this.dummy.updateMatrix();
          im.setMatrixAt(k, this.dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      }
    }
  }
}

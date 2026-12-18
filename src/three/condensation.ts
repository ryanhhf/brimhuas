import * as THREE from "three";
import { VIEW } from "@/lib/view";

export interface CondensationMaps {
  normalMap: THREE.DataTexture;
  dataMap: THREE.DataTexture;
  mistMap: THREE.DataTexture;
}

const WORKER_SRC = `
self.onmessage = function(e) {
  var w = e.data.w;
  var h = e.data.h;
  var seed = e.data.seed || 1337;

  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  // Value noise wrapping horizontally
  var gw = 14, gh = 9;
  var grid = new Float32Array(gw * gh);
  for (var i = 0; i < grid.length; i++) grid[i] = rand();

  function sampleGrid(gx, gy) {
    var x0 = ((Math.floor(gx) % gw) + gw) % gw;
    var x1 = (x0 + 1) % gw;
    var y0 = Math.max(0, Math.min(gh - 1, Math.floor(gy)));
    var y1 = Math.max(0, Math.min(gh - 1, y0 + 1));
    var fx = gx - Math.floor(gx);
    var fy = gy - Math.floor(gy);
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var v00 = grid[y0 * gw + x0];
    var v10 = grid[y0 * gw + x1];
    var v01 = grid[y1 * gw + x0];
    var v11 = grid[y1 * gw + x1];
    var vx0 = v00 + (v10 - v00) * fx;
    var vx1 = v01 + (v11 - v01) * fx;
    return vx0 + (vx1 - vx0) * fy;
  }

  var mist = new Float32Array(w * h);
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      var n = sampleGrid((x / w) * gw, (y / h) * gh);
      var speck = 0.72 + 0.28 * rand();
      mist[y * w + x] = Math.min(1, Math.max(0, (0.35 + n * 0.65) * speck));
    }
  }

  var height = new Float32Array(w * h);
  var coverage = new Float32Array(w * h);

  function stampBead(cx, cy, r, sag, haloFactor) {
    var hr = Math.ceil(r * haloFactor);
    var r2 = r * r;
    var hr2 = (r * haloFactor) * (r * haloFactor);
    for (var dy = -hr; dy <= hr; dy++) {
      var py = Math.round(cy + dy);
      if (py < 0 || py >= h) continue;
      for (var dx = -hr; dx <= hr; dx++) {
        var px = ((Math.round(cx + dx) % w) + w) % w;
        var d2 = dx * dx + dy * dy;
        if (d2 < hr2) {
          var hFade = 1 - Math.sqrt(d2) / (r * haloFactor);
          mist[py * w + px] *= Math.max(0, 1 - hFade * 1.45);
        }
        // Slight vertical sag on larger beads
        var sy = dy / (1 + (dy > 0 ? sag : -sag * 0.25));
        var sd2 = dx * dx + sy * sy;
        if (sd2 < r2) {
          var t = Math.sqrt(sd2) / r;
          var cap = Math.sqrt(Math.max(0, 1 - t * t));
          var idx = py * w + px;
          var val = cap * (0.65 + 0.35 * (r / 17));
          if (val > height[idx]) height[idx] = val;
          if (1 - t > coverage[idx]) coverage[idx] = Math.min(1, (1 - t) * 1.4);
        }
      }
    }
  }

  var scale = w / 1024;
  var passes = [
    [90, 9 * scale, 17 * scale, 0.4, 1.55],
    [850, 4 * scale, 9 * scale, 0.15, 1.45],
    [4200, 1.4 * scale, 4 * scale, 0.0, 1.3],
    [7500, 0.7 * scale, 1.6 * scale, 0.0, 1.15]
  ];

  for (var p = 0; p < passes.length; p++) {
    var tries = passes[p][0];
    var rMin = passes[p][1];
    var rMax = passes[p][2];
    var sag = passes[p][3];
    var halo = passes[p][4];
    for (var t = 0; t < tries; t++) {
      var cx = rand() * w;
      var cy = rand() * h;
      var r = rMin + rand() * (rMax - rMin);
      var icx = ((Math.round(cx) % w) + w) % w;
      var icy = Math.min(h - 1, Math.max(0, Math.round(cy)));
      if (coverage[icy * w + icx] > 0.25) continue;
      stampBead(cx, cy, r, sag, halo);
    }
  }

  // 9 runners sliding down leaving clean channels + trail beads
  for (var k = 0; k < 9; k++) {
    var rx = rand() * w;
    var ry = rand() * h * 0.55;
    var len = (90 + rand() * 230) * scale;
    var stepSinceDrop = 0;
    var dropNext = (7 + rand() * 16) * scale;
    for (var step = 0; step < len; step += 2) {
      rx += (rand() - 0.5) * 0.8;
      var py = Math.min(h - 1, Math.round(ry + step));
      var px = ((Math.round(rx) % w) + w) % w;
      // wipe clean channel
      for (var cw = -4; cw <= 4; cw++) {
        var cpx = ((px + cw) % w + w) % w;
        mist[py * w + cpx] *= 0.12;
        if (Math.abs(cw) <= 2) {
          height[py * w + cpx] *= 0.2;
          coverage[py * w + cpx] *= 0.2;
        }
      }
      stepSinceDrop += 2;
      if (stepSinceDrop >= dropNext) {
        stepSinceDrop = 0;
        dropNext = (7 + rand() * 16) * scale;
        stampBead(rx, py, (2.2 + rand() * 2.5) * scale, 0.1, 1.3);
      }
    }
    stampBead(rx, Math.min(h - 1, ry + len), (8 + rand() * 5) * scale, 0.45, 1.5);
  }

  var normalRGBA = new Uint8Array(w * h * 4);
  var dataRGBA = new Uint8Array(w * h * 4);
  var mistRGBA = new Uint8Array(w * h * 4);

  for (var y = 0; y < h; y++) {
    var yUp = Math.max(0, y - 1);
    var yDn = Math.min(h - 1, y + 1);
    for (var x = 0; x < w; x++) {
      var xL = (x - 1 + w) % w;
      var xR = (x + 1) % w;
      var idx = y * w + x;
      var gx = (height[y * w + xL] - height[y * w + xR]) * 2.6;
      var gy = (height[yUp * w + x] - height[yDn * w + x]) * 2.6;
      var nz = 1.0;
      var inv = 1.0 / Math.sqrt(gx * gx + gy * gy + nz * nz);
      var nx = gx * inv;
      var ny = gy * inv;
      nz = nz * inv;

      var o = idx * 4;
      normalRGBA[o] = Math.round((nx * 0.5 + 0.5) * 255);
      normalRGBA[o + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalRGBA[o + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normalRGBA[o + 3] = 255;

      // data.rg = refraction offset, data.b = coverage
      var hVal = height[idx];
      var refX = 0.5 + nx * hVal * 0.38;
      var refY = 0.5 + ny * hVal * 0.38;
      dataRGBA[o] = Math.min(255, Math.max(0, Math.round(refX * 255)));
      dataRGBA[o + 1] = Math.min(255, Math.max(0, Math.round(refY * 255)));
      dataRGBA[o + 2] = Math.min(255, Math.max(0, Math.round(coverage[idx] * 255)));
      dataRGBA[o + 3] = 255;

      var mVal = Math.min(255, Math.max(0, Math.round(mist[idx] * 255)));
      mistRGBA[o] = mVal;
      mistRGBA[o + 1] = mVal;
      mistRGBA[o + 2] = mVal;
      mistRGBA[o + 3] = 255;
    }
  }

  self.postMessage(
    { w: w, h: h, normal: normalRGBA.buffer, data: dataRGBA.buffer, mist: mistRGBA.buffer },
    [normalRGBA.buffer, dataRGBA.buffer, mistRGBA.buffer]
  );
};
`;

let cachedCondMaps: CondensationMaps | null = null;
let condPromise: Promise<CondensationMaps> | null = null;

export function generateCondensationMaps(): Promise<CondensationMaps> {
  if (cachedCondMaps) return Promise.resolve(cachedCondMaps);
  if (condPromise) return condPromise;

  condPromise = new Promise((resolve) => {
    const scale = VIEW.isMobile ? 0.6 : 1;
    const w = Math.round(1024 * scale);
    const h = Math.round(658 * scale);

    const blob = new Blob([WORKER_SRC], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    worker.onmessage = (ev) => {
      URL.revokeObjectURL(url);
      worker.terminate();

      const { normal, data, mist } = ev.data as {
        w: number;
        h: number;
        normal: ArrayBuffer;
        data: ArrayBuffer;
        mist: ArrayBuffer;
      };

      const makeTex = (buf: ArrayBuffer, linear: boolean) => {
        const tex = new THREE.DataTexture(new Uint8Array(buf), w, h, THREE.RGBAFormat);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        tex.magFilter = THREE.LinearFilter;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        return tex;
      };

      cachedCondMaps = {
        normalMap: makeTex(normal, true),
        dataMap: makeTex(data, true),
        mistMap: makeTex(mist, true),
      };
      resolve(cachedCondMaps);
    };

    worker.postMessage({ w, h, seed: 42069 });
  });

  return condPromise;
}

export interface CanPose {
  x: number;
  y: number;
  s: number;
  rx: number;
  ry: number;
  rz: number;
}

export interface RangeBoxMetric {
  x: number;
  y: number;
  s: number;
}

export interface RigState {
  pose: CanPose;
  progress: {
    intro: number;
    story: number;
    range: number;
    bubbles: number;
    dive: number;
    deep: number;
    spot: number;
    read: number;
    burst: number;
    pop: number;
    orbit: number;
    frost: number;
    fizz: number;
    glass: number;
    lock: number;
    pour: number;
    // DOM-synced backdrop/section progress values
    darkBackdrop: number;
    chillCircle: number;
    chillCopy: number;
    taproom: number;
    pourCopy: number;
  };
  pour: {
    gx: number;
    gy: number;
    gs: number;
  };
  readY: number;
  litRow: number;
  vel: number;
  wind: number;
  rangeTop: number;
  rangeEnd: number;
  pointerX: number;
  pointerY: number;
  heroSlidePos: number;
  heroSlideSpeed: number;
  canOffsets: { off: number; side: number }[];
  rangeBoxes: RangeBoxMetric[];
}

export const CAN_HEIGHT = 1.68; // World height of the 500ml can
export const CAN_LIP_LOCAL_Y = CAN_HEIGHT * 0.49;
export const CAN_LIP_LOCAL_X = 0.23;

export const RIG: RigState = {
  pose: {
    x: 0.01,
    y: -0.02,
    s: 0.56,
    rx: 0.08,
    ry: -0.18,
    rz: -0.14,
  },
  progress: {
    intro: 0,
    story: 0,
    range: 0,
    bubbles: 0,
    dive: 0,
    deep: 0,
    spot: 0,
    read: 0,
    burst: 0,
    pop: 0,
    orbit: 0,
    frost: 0,
    fizz: 0,
    glass: 0,
    lock: 0,
    pour: 0,
    darkBackdrop: 0,
    chillCircle: 0,
    chillCopy: 0,
    taproom: 0,
    pourCopy: 0,
  },
  pour: {
    gx: 0.14,
    gy: -0.18,
    gs: 0.44,
  },
  readY: 0.02,
  litRow: 0.35,
  vel: 0,
  wind: 1,
  rangeTop: 6000,
  rangeEnd: 7500,
  pointerX: 0,
  pointerY: 0,
  heroSlidePos: 0,
  heroSlideSpeed: 0,
  canOffsets: Array.from({ length: 6 }, () => ({ off: 0, side: 1 })),
  rangeBoxes: Array.from({ length: 6 }, (_, i) => ({
    x: -0.35 + i * 0.14,
    y: -0.05,
    s: 0.24,
  })),
};

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export function damp(current: number, target: number, rate: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-rate * dt));
}

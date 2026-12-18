import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { VIEW } from "@/lib/view";
import { RIG, CanPose } from "@/lib/rig";

gsap.registerPlugin(ScrollTrigger);

interface StagePair {
  from: CanPose;
  to: CanPose;
}

interface PoseSet {
  dive: StagePair;
  read: StagePair;
  tasting: StagePair;
  chill: StagePair;
  pour: StagePair;
  pourGlass: { gx: number; gy: number; gs: number };
  readY: number;
}

const DESKTOP_POSES: PoseSet = {
  dive: {
    from: { x: 0.01, y: -0.02, s: 0.56, rx: 0.08, ry: -0.18, rz: -0.14 },
    to: { x: 0.17, y: 0.02, s: 0.56, rx: 0.12, ry: 0.48, rz: -0.36 },
  },
  read: {
    from: { x: 0.21, y: -0.08, s: 1.02, rx: 0.02, ry: Math.PI - 0.08, rz: -0.04 },
    to: { x: 0.21, y: 0.08, s: 1.02, rx: 0.02, ry: Math.PI - 0.14, rz: -0.04 },
  },
  tasting: {
    from: { x: 0.0, y: -0.02, s: 0.55, rx: 0.06, ry: Math.PI * 2 - 0.15, rz: -0.06 },
    to: { x: 0.0, y: -0.01, s: 0.56, rx: 0.06, ry: Math.PI * 2 + 0.18, rz: -0.04 },
  },
  chill: {
    from: { x: -0.01, y: -0.02, s: 0.61, rx: 0.05, ry: Math.PI * 2 + 0.08, rz: 0.03 },
    to: { x: -0.01, y: -0.02, s: 0.62, rx: 0.04, ry: Math.PI * 2 - 0.12, rz: 0.03 },
  },
  pour: {
    from: { x: 0.02, y: 0.14, s: 0.49, rx: 0.06, ry: Math.PI * 2 + 0.15, rz: -0.35 },
    to: { x: 0.02, y: 0.14, s: 0.49, rx: 0.08, ry: Math.PI * 2 + 0.18, rz: -1.14 },
  },
  pourGlass: { gx: 0.14, gy: -0.19, gs: 0.44 },
  readY: -0.03,
};

const MOBILE_POSES: PoseSet = {
  dive: {
    from: { x: 0.0, y: -0.03, s: 0.42, rx: 0.08, ry: -0.15, rz: -0.12 },
    to: { x: 0.21, y: 0.16, s: 0.4, rx: 0.12, ry: 0.48, rz: -0.32 },
  },
  read: {
    from: { x: 0.14, y: 0.08, s: 0.72, rx: 0.02, ry: Math.PI - 0.06, rz: -0.03 },
    to: { x: 0.14, y: 0.16, s: 0.72, rx: 0.02, ry: Math.PI - 0.12, rz: -0.03 },
  },
  tasting: {
    from: { x: 0.0, y: -0.02, s: 0.42, rx: 0.06, ry: Math.PI * 2 - 0.12, rz: -0.05 },
    to: { x: 0.0, y: -0.02, s: 0.43, rx: 0.06, ry: Math.PI * 2 + 0.16, rz: -0.04 },
  },
  chill: {
    from: { x: 0.0, y: -0.02, s: 0.46, rx: 0.05, ry: Math.PI * 2 + 0.06, rz: 0.03 },
    to: { x: 0.0, y: -0.02, s: 0.47, rx: 0.04, ry: Math.PI * 2 - 0.1, rz: 0.03 },
  },
  pour: {
    from: { x: -0.06, y: 0.16, s: 0.36, rx: 0.05, ry: Math.PI * 2 + 0.14, rz: -0.35 },
    to: { x: -0.06, y: 0.16, s: 0.36, rx: 0.06, ry: Math.PI * 2 + 0.16, rz: -1.12 },
  },
  pourGlass: { gx: 0.12, gy: -0.15, gs: 0.32 },
  readY: 0.12,
};

const MOBILE_SHORT_POSES: PoseSet = {
  ...MOBILE_POSES,
  dive: {
    from: { x: 0.0, y: -0.03, s: 0.39, rx: 0.08, ry: -0.15, rz: -0.12 },
    to: { x: 0.22, y: 0.14, s: 0.37, rx: 0.12, ry: 0.48, rz: -0.3 },
  },
  pour: {
    from: { x: -0.06, y: 0.15, s: 0.34, rx: 0.05, ry: Math.PI * 2 + 0.14, rz: -0.35 },
    to: { x: -0.06, y: 0.15, s: 0.34, rx: 0.06, ry: Math.PI * 2 + 0.16, rz: -1.1 },
  },
  pourGlass: { gx: 0.12, gy: -0.16, gs: 0.3 },
};

function choosePoseSet(): PoseSet {
  if (VIEW.isShortPhone) return MOBILE_SHORT_POSES;
  if (VIEW.isMobile) return MOBILE_POSES;
  return DESKTOP_POSES;
}

let masterTl: gsap.core.Timeline | null = null;
let masterTrigger: ScrollTrigger | null = null;

function docTop(id: string): number {
  const el = document.getElementById(id);
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  return rect.top + (window.scrollY || VIEW.y);
}

function docHeight(id: string): number {
  const el = document.getElementById(id);
  return el ? el.offsetHeight : VIEW.height;
}

export type DirectorListener = () => void;
const listeners = new Set<DirectorListener>();
export function subscribeDirector(fn: DirectorListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function buildDirector(): void {
  if (typeof document === "undefined") return;

  masterTrigger?.kill();
  masterTl?.kill();

  const vh = Math.max(300, VIEW.height);
  const P = choosePoseSet();

  RIG.pour.gx = P.pourGlass.gx;
  RIG.pour.gy = P.pourGlass.gy;
  RIG.pour.gs = P.pourGlass.gs;
  RIG.readY = P.readY;

  const K = docTop("dive");
  const Rd = docTop("read");
  const T = docTop("flavour");
  const C = docTop("chill");
  const Po = docTop("pour");
  const R = docTop("range");

  const divePin = Math.max(vh * 0.5, docHeight("dive") - vh);
  const readPin = Math.max(vh * 0.5, docHeight("read") - vh);
  const tastingPin = Math.max(vh * 0.5, docHeight("flavour") - vh);
  const chillPin = Math.max(vh * 0.5, docHeight("chill") - vh);
  const pourPin = Math.max(vh * 0.5, docHeight("pour") - vh);
  const rangeH = docHeight("range");

  RIG.rangeTop = R;
  RIG.rangeEnd = R + rangeH;

  const maxScroll = Math.max(
    1,
    document.documentElement.scrollHeight - vh
  );

  const tl = gsap.timeline({
    paused: true,
    onUpdate: () => {
      listeners.forEach((fn) => fn());
    },
  });

  // At 0: initialize
  tl.set(
    RIG.progress,
    {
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
    0
  );
  tl.set(RIG.pose, { ...P.dive.from }, 0);

  // Hero -> Solo flight
  if (K > 1) {
    tl.to(RIG.progress, { story: 1, ease: "none", duration: K }, 0);
  }

  // 01 Dive in
  const diveStart = Math.max(0, K - 0.3 * vh);
  tl.to(
    RIG.progress,
    { dive: 1, ease: "none", duration: 0.3 * vh + 0.4 * divePin },
    diveStart
  );
  tl.to(
    RIG.pose,
    { ...P.dive.to, ease: "power2.inOut", duration: 0.85 * divePin },
    K + 0.12 * divePin
  );
  tl.to(
    RIG.progress,
    { deep: 1, ease: "power2.in", duration: 0.38 * divePin + 0.1 * vh },
    K + 0.62 * divePin
  );

  // 02 Read the can
  tl.to(
    RIG.pose,
    { ...P.read.from, ease: "power2.inOut", duration: vh },
    Math.max(0, Rd - vh)
  );
  tl.to(
    RIG.progress,
    { spot: 1, darkBackdrop: 1, dive: 0, deep: 0, ease: "power2.out", duration: 0.9 * vh },
    Math.max(0, Rd - vh)
  );
  tl.to(
    RIG.progress,
    { read: 1, ease: "none", duration: 0.9 * readPin },
    Rd
  );
  tl.to(
    RIG.pose,
    { ...P.read.to, ease: "none", duration: readPin },
    Rd
  );
  tl.to(
    RIG.progress,
    { spot: 0, darkBackdrop: 0, ease: "power2.in", duration: 0.85 * vh },
    Math.max(0, T - vh)
  );

  // 03 Flavour (tasting)
  tl.to(
    RIG.pose,
    { ...P.tasting.from, ease: "power2.inOut", duration: vh },
    Math.max(0, T - vh)
  );
  tl.to(
    RIG.progress,
    { burst: 1, ease: "power2.out", duration: 0.8 * vh },
    Math.max(0, T - 0.55 * vh)
  );
  tl.to(
    RIG.pose,
    { ...P.tasting.to, ease: "none", duration: tastingPin },
    T
  );
  tl.to(
    RIG.progress,
    { orbit: 1, ease: "none", duration: tastingPin },
    T
  );
  tl.to(
    RIG.progress,
    { burst: 0, ease: "power2.in", duration: 0.6 * vh },
    Math.max(0, C - vh)
  );

  // 04 Served ice cold
  tl.to(
    RIG.progress,
    { chillCircle: 1, ease: "power2.out", duration: 0.85 * vh },
    Math.max(0, C - 0.9 * vh)
  );
  tl.to(
    RIG.progress,
    { chillCopy: 1, ease: "power2.out", duration: 0.6 * vh },
    Math.max(0, C - 0.8 * vh)
  );
  tl.to(
    RIG.progress,
    { frost: 1, ease: "power2.out", duration: 0.9 * vh },
    Math.max(0, C - 0.5 * vh)
  );
  tl.to(
    RIG.progress,
    { fizz: 1, ease: "power2.out", duration: 0.55 * chillPin },
    C
  );
  tl.to(
    RIG.pose,
    { ...P.chill.to, ease: "none", duration: chillPin },
    C
  );
  tl.to(
    RIG.progress,
    { bubbles: 1, ease: "none", duration: chillPin },
    C
  );

  // 05 The perfect pour
  tl.to(
    RIG.pose,
    { ...P.pour.from, ease: "power2.inOut", duration: vh },
    Math.max(0, Po - vh)
  );
  tl.to(
    RIG.progress,
    { taproom: 1, pourCopy: 1, ease: "power2.out", duration: 0.9 * vh },
    Math.max(0, Po - 0.95 * vh)
  );
  tl.to(
    RIG.progress,
    { glass: 1, ease: "power2.out", duration: 0.8 * vh },
    Po
  );
  tl.to(
    RIG.progress,
    { lock: 1, ease: "power2.inOut", duration: 0.9 * vh },
    Po
  );
  tl.to(
    RIG.progress,
    { pour: 1, ease: "none", duration: 0.92 * pourPin },
    Po
  );
  tl.to(
    RIG.pose,
    { rz: P.pour.to.rz, ease: "none", duration: 0.92 * pourPin },
    Po
  );

  // 06 Range line-up
  const rStart = Math.max(0, R - vh);
  tl.to(
    RIG.progress,
    {
      range: 1,
      lock: 0,
      glass: 0,
      frost: 0,
      bubbles: 0,
      chillCircle: 0,
      chillCopy: 0,
      taproom: 0,
      pourCopy: 0,
      ease: "power2.inOut",
      duration: vh,
    },
    rStart
  );

  // Pad timeline to maxScroll
  tl.to({}, { duration: 0.001 }, maxScroll);

  masterTl = tl;
  masterTrigger = ScrollTrigger.create({
    start: 0,
    end: maxScroll,
    scrub: true,
    animation: tl,
  });

  // Ensure initial values reflect current scroll position
  const curProgress = Math.max(0, Math.min(1, VIEW.y / maxScroll));
  tl.progress(curProgress);
  listeners.forEach((fn) => fn());
}

export function refreshDirector(): void {
  ScrollTrigger.refresh();
  buildDirector();
}

import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { VIEW, refreshViewDimensions } from "@/lib/view";
import { RIG, damp } from "@/lib/rig";

gsap.registerPlugin(ScrollTrigger);

let lenisInstance: Lenis | null = null;
let scrollInitDone = false;

const observedVisible = new Set<HTMLElement>();
let io: IntersectionObserver | null = null;
let observedCount = 0;

function observeTaggedElements(): void {
  if (typeof document === "undefined" || !io) return;
  const nodes = document.querySelectorAll<HTMLElement>("[data-vel-type]");
  if (nodes.length === observedCount) return;
  observedCount = nodes.length;
  nodes.forEach((el) => io!.observe(el));
}

export function getLenis(): Lenis | null {
  return lenisInstance;
}

export function scrollToTarget(target: string | number): void {
  if (lenisInstance) {
    lenisInstance.scrollTo(target, {
      duration: VIEW.reducedMotion ? 0 : 1.35,
      easing: (t) => 1 - Math.pow(1 - t, 4),
    });
  } else if (typeof window !== "undefined") {
    if (typeof target === "number") {
      window.scrollTo({ top: target, behavior: "smooth" });
    } else {
      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior: "smooth" });
    }
  }
}

export function initSmoothScroll(onResizeRebuild: () => void): () => void {
  if (typeof window === "undefined" || scrollInitDone) return () => {};
  scrollInitDone = true;

  refreshViewDimensions();
  VIEW.y = window.scrollY || 0;

  const lenis = new Lenis({
    lerp: VIEW.reducedMotion ? 1 : 0.085,
    wheelMultiplier: 0.95,
    syncTouch: false,
    touchMultiplier: 1,
  });
  lenisInstance = lenis;

  // Start locked until preloader gate opens (unless reduced motion)
  if (!VIEW.reducedMotion) {
    lenis.stop();
  }

  lenis.on("scroll", (e: { scroll: number }) => {
    VIEW.y = e.scroll;
    ScrollTrigger.update();
  });

  // Fallback native scroll listener for mobile momentum
  const onNativeScroll = () => {
    VIEW.y = window.scrollY || window.pageYOffset || 0;
    ScrollTrigger.update();
  };
  window.addEventListener("scroll", onNativeScroll, { passive: true });

  // IntersectionObserver for velocity skew/stretch (only mutate elements near viewport)
  io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          observedVisible.add(el);
        } else {
          observedVisible.delete(el);
        }
      }
    },
    { rootMargin: "25% 0px" }
  );
  observeTaggedElements();

  // Velocity tracking state
  let lastY = VIEW.y;
  let skew = 0;
  let lastWrittenSkew = 0;
  let tickCount = 0;

  gsap.ticker.lagSmoothing(0);

  const tickerFn = (time: number, deltaTime: number) => {
    lenis.raf(time * 1000);

    const dt = Math.min(0.05, Math.max(0.001, (deltaTime || 16.67) / 1000));
    const v = (VIEW.y - lastY) / dt;
    lastY = VIEW.y;

    RIG.vel = damp(RIG.vel, v, 10, dt);
    if (Math.abs(RIG.vel) < 0.5) RIG.vel = 0;

    if (!VIEW.reducedMotion) {
      const targetSkew = Math.max(-2.5, Math.min(2.5, RIG.vel * -0.0016));
      skew = damp(skew, targetSkew, 8, dt);

      if (Math.abs(skew - lastWrittenSkew) > 0.015) {
        lastWrittenSkew = skew;
        const stretch = Math.min(46, Math.abs(skew) * 18);
        const skewStr = `${skew.toFixed(3)}deg`;
        const stretchStr = stretch.toFixed(2);
        observedVisible.forEach((el) => {
          el.style.setProperty("--vskew", skewStr);
          el.style.setProperty("--vst", stretchStr);
        });
      }
    }

    tickCount++;
    if (tickCount % 120 === 0) {
      observeTaggedElements();
    }
  };

  // Add as the very first ticker callback
  gsap.ticker.add(tickerFn, false, true);

  // Debounced resize handler (180ms, ignore height-only resizes on touch devices)
  let prevW = VIEW.width;
  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  const onResize = () => {
    const nextW = window.innerWidth;
    if (VIEW.isTouch && Math.abs(nextW - prevW) < 2) {
      return;
    }
    prevW = nextW;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      refreshViewDimensions();
      onResizeRebuild();
    }, 180);
  };
  window.addEventListener("resize", onResize, { passive: true });

  // Pointer normalized coordinates
  const onPointerMove = (e: PointerEvent) => {
    if (VIEW.width <= 0 || VIEW.height <= 0) return;
    RIG.pointerX = (e.clientX / VIEW.width) * 2 - 1;
    RIG.pointerY = -((e.clientY / VIEW.height) * 2 - 1);
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  return () => {
    scrollInitDone = false;
    gsap.ticker.remove(tickerFn);
    window.removeEventListener("scroll", onNativeScroll);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointermove", onPointerMove);
    io?.disconnect();
    observedVisible.clear();
    lenis.destroy();
    lenisInstance = null;
  };
}

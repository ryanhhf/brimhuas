export const VIEW = {
  y: 0,
  width: 1440,
  height: 900,
  isMobile: false,
  isShortPhone: false,
  isTouch: false,
  reducedMotion: false,
};

export function refreshViewDimensions(): void {
  if (typeof window === "undefined") return;
  const probe = document.getElementById("vh-probe");
  const w = window.innerWidth;
  const h = probe && probe.clientHeight > 0 ? probe.clientHeight : window.innerHeight;
  VIEW.width = w;
  VIEW.height = h;
  VIEW.isMobile = w < 768 || w / Math.max(1, h) < 0.8;
  VIEW.isShortPhone = VIEW.isMobile && h / Math.max(1, w) < 1.95;
  VIEW.isTouch =
    typeof window !== "undefined" &&
    ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  VIEW.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function isSafariOrWebKit(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg|Firefox/i.test(ua);
}

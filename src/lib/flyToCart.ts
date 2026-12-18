import gsap from "gsap";
import { Beer } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { VIEW } from "@/lib/view";
import { lerp } from "@/lib/rig";
import { getCachedLabel } from "@/three/labelPainter";

function buildCylinderCanToken(beer: Beer, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);

  const rimH = Math.max(4, h * 0.065);
  const bodyTop = rimH;
  const bodyH = h - rimH * 2;
  const radius = Math.min(5, w * 0.14);

  // Rounded clip for can silhouette
  ctx.beginPath();
  ctx.roundRect(1, 1, w - 2, h - 2, radius);
  ctx.clip();

  // Top & bottom metallic rims
  const rimGrad = ctx.createLinearGradient(0, 0, w, 0);
  rimGrad.addColorStop(0, "#7f868d");
  rimGrad.addColorStop(0.28, "#f0f4f8");
  rimGrad.addColorStop(0.55, "#b5bdc4");
  rimGrad.addColorStop(0.85, "#eef2f5");
  rimGrad.addColorStop(1, "#6c737a");
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, w, rimH + 2);
  ctx.fillRect(0, h - rimH - 2, w, rimH + 2);

  // Sample painted label with arcsine cylinder foreshortening
  const painted = getCachedLabel(beer.id);
  if (painted) {
    const src = painted.canvas;
    const sw = src.width;
    const sh = src.height;
    for (let x = 0; x < w; x++) {
      const nx = ((x + 0.5) / w) * 2 - 1; // -1..1
      const u = 0.5 + (Math.asin(Math.max(-0.98, Math.min(0.98, nx))) / Math.PI) * 0.44;
      const sx = Math.max(0, Math.min(sw - 2, Math.floor(u * sw)));
      ctx.drawImage(src, sx, 0, 2, sh, x, bodyTop, 1.2, bodyH);
    }
  } else {
    ctx.fillStyle = beer.colors.can;
    ctx.fillRect(0, bodyTop, w, bodyH);
  }

  // Cylindrical specular & edge shading strip
  const shade = ctx.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, "rgba(0,0,0,0.34)");
  shade.addColorStop(0.24, "rgba(255,255,255,0.22)");
  shade.addColorStop(0.5, "rgba(255,255,255,0.03)");
  shade.addColorStop(0.82, "rgba(0,0,0,0.08)");
  shade.addColorStop(1, "rgba(0,0,0,0.36)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  return canvas;
}

export function flyToCart(
  sourceElOrRect: HTMLElement | DOMRect | null,
  beer: Beer,
  quiet = false,
  customToast?: string
): void {
  const store = useKilnhouseStore.getState();

  const sourceRect =
    sourceElOrRect instanceof HTMLElement
      ? sourceElOrRect.getBoundingClientRect()
      : sourceElOrRect;

  const badgeEl = document.getElementById("nav-cart-badge");
  const cartPillEl = document.getElementById("nav-cart-pill");

  if (VIEW.reducedMotion || !sourceRect || !badgeEl) {
    store.addToCart(beer.id, 1, quiet, customToast);
    return;
  }

  const badgeRect = badgeEl.getBoundingClientRect();

  const h = Math.max(44, Math.min(sourceRect.height, sourceRect.width * 2.1, 150));
  const w = h / 1.9;

  const token = buildCylinderCanToken(beer, w, h);
  token.style.position = "fixed";
  token.style.left = "0px";
  token.style.top = "0px";
  token.style.width = `${w}px`;
  token.style.height = `${h}px`;
  token.style.pointerEvents = "none";
  token.style.zIndex = "90";
  token.style.opacity = "0";
  token.style.transformOrigin = "center center";
  token.style.filter = "drop-shadow(0 12px 20px rgba(0,0,0,0.24))";
  document.body.appendChild(token);

  // Re-read endpoints at take-off
  const p0x = sourceRect.left + sourceRect.width * 0.5;
  const p0y = sourceRect.top + sourceRect.height * 0.5;
  const p2x = badgeRect.left + badgeRect.width * 0.5;
  const p2y = badgeRect.top + badgeRect.height * 0.5;

  const dy = Math.abs(p2y - p0y);
  const lift = Math.max(70, Math.min(220, 0.35 * dy + 60));
  const p1x = lerp(p0x, p2x, 0.35);
  const p1y = Math.min(p0y, p2y) - lift;

  const rotDir = p2x >= p0x ? 1 : -1;
  const rotPeak = rotDir * (14 + Math.random() * 10);
  const endScale = (badgeRect.height * 1.15) / h;

  gsap.to(token, { opacity: 1, duration: 0.12, ease: "power1.out" });

  const proxy = { t: 0 };
  gsap.to(proxy, {
    t: 1,
    duration: 0.85,
    ease: "power2.in",
    onUpdate: () => {
      const t = proxy.t;
      const omt = 1 - t;
      const x = omt * omt * p0x + 2 * omt * t * p1x + t * t * p2x;
      const y = omt * omt * p0y + 2 * omt * t * p1y + t * t * p2y;
      const rot = rotPeak * Math.sin(Math.PI * t);
      const sc = lerp(1, endScale, t * t);

      token.style.transform = `translate3d(${x - w * 0.5}px, ${y - h * 0.5}px, 0) scale(${sc}) rotate(${rot}deg)`;
    },
    onComplete: () => {
      store.addToCart(beer.id, 1, quiet, customToast);

      if (cartPillEl) {
        gsap.fromTo(
          cartPillEl,
          { scaleX: 1.08, scaleY: 0.9 },
          { scaleX: 1, scaleY: 1, duration: 0.55, ease: "elastic.out(1, 0.4)" }
        );
      }

      gsap.to(token, {
        opacity: 0,
        duration: 0.14,
        onComplete: () => token.remove(),
      });
    },
  });
}

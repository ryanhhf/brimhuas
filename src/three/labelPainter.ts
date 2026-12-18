import * as THREE from "three";
import { BEERS, Beer } from "@/data/beers";
import { VIEW } from "@/lib/view";

export interface LabelMetrics {
  panelTop: number; // 0..1 from top of label
  descTop: number;
  descBottom: number;
  panelEnd: number;
}

export interface PaintedLabel {
  beerId: string;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  metrics: LabelMetrics;
}

const BASE_W = 2048;
const BASE_H = 1316;

const labelCache = new Map<string, PaintedLabel>();

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

let fontsReadyPromise: Promise<void> | null = null;
export function ensureLabelFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (!fontsReadyPromise) {
    fontsReadyPromise = Promise.all([
      document.fonts.load('800 40px "Big Shoulders Display"'),
      document.fonts.load('900 180px "Big Shoulders Display"'),
      document.fonts.load('italic 400 36px "Instrument Serif"'),
      document.fonts.load('400 36px "Instrument Serif"'),
      document.fonts.ready,
    ])
      .then(() => undefined)
      .catch(() => undefined);
  }
  return fontsReadyPromise;
}

function drawIngredientArt(
  ctx: CanvasRenderingContext2D,
  beer: Beer,
  cx: number,
  cy: number,
  r: number
): void {
  ctx.save();

  switch (beer.id) {
    case "ember": {
      // Hop cone + leaf + small grapefruit slice in corner
      // Leaf
      ctx.save();
      ctx.translate(cx + r * 0.28, cy + r * 0.08);
      ctx.rotate(-0.35);
      const leafGrad = ctx.createLinearGradient(-r * 0.3, 0, r * 0.3, 0);
      leafGrad.addColorStop(0, "#5c9e2b");
      leafGrad.addColorStop(1, "#8bd149");
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, 0);
      ctx.quadraticCurveTo(0, -r * 0.24, r * 0.38, 0);
      ctx.quadraticCurveTo(0, r * 0.24, -r * 0.2, 0);
      ctx.fill();
      ctx.strokeStyle = "#487c1e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, 0);
      ctx.lineTo(r * 0.3, 0);
      ctx.stroke();
      ctx.restore();

      // Layered hop cone
      const hopRows = 5;
      for (let row = 0; row < hopRows; row++) {
        const yOff = -r * 0.42 + row * r * 0.2;
        const rowW = r * (0.42 - Math.abs(row - 1.5) * 0.06);
        const count = row === 0 || row === 4 ? 2 : 3;
        for (let c = 0; c < count; c++) {
          const xOff = (c - (count - 1) / 2) * rowW * 0.72;
          const grad = ctx.createRadialGradient(
            cx + xOff - 8,
            cy + yOff - 10,
            4,
            cx + xOff,
            cy + yOff,
            r * 0.26
          );
          grad.addColorStop(0, "#b5e05e");
          grad.addColorStop(0.65, "#78b337");
          grad.addColorStop(1, "#4e7c1c");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx + xOff, cy + yOff + r * 0.24);
          ctx.quadraticCurveTo(
            cx + xOff - r * 0.2,
            cy + yOff,
            cx + xOff,
            cy + yOff - r * 0.18
          );
          ctx.quadraticCurveTo(
            cx + xOff + r * 0.2,
            cy + yOff,
            cx + xOff,
            cy + yOff + r * 0.24
          );
          ctx.fill();
          ctx.strokeStyle = "rgba(45, 78, 12, 0.35)";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      }

      // Small grapefruit wheel bottom-left of badge
      ctx.save();
      ctx.translate(cx - r * 0.78, cy + r * 0.58);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = "#f7d4b2";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = "#f4ece1";
      ctx.fill();
      for (let s = 0; s < 8; s++) {
        const a0 = (s * Math.PI * 2) / 8 + 0.08;
        const a1 = ((s + 1) * Math.PI * 2) / 8 - 0.08;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r * 0.28, a0, a1);
        ctx.closePath();
        ctx.fillStyle = "#ef6c57";
        ctx.fill();
      }
      ctx.restore();
      break;
    }

    case "tide": {
      // Sun disc + plump lime
      ctx.fillStyle = "#f5d780";
      ctx.beginPath();
      ctx.arc(cx + r * 0.35, cy - r * 0.32, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      const limeGrad = ctx.createRadialGradient(
        cx - r * 0.15,
        cy - r * 0.18,
        r * 0.05,
        cx,
        cy + r * 0.06,
        r * 0.62
      );
      limeGrad.addColorStop(0, "#a8db58");
      limeGrad.addColorStop(0.55, "#6aa829");
      limeGrad.addColorStop(1, "#356111");
      ctx.fillStyle = limeGrad;
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.02, cy + r * 0.06, r * 0.44, r * 0.52, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Subtle citrus pores
      ctx.fillStyle = "rgba(30, 56, 8, 0.2)";
      for (let i = 0; i < 42; i++) {
        const px = cx - r * 0.3 + ((i * 37) % 100) * 0.006 * r;
        const py = cy - r * 0.25 + ((i * 61) % 100) * 0.006 * r;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "nightjar": {
      // Gold moon disc + crisp nightjar bird silhouette
      const moonGrad = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      moonGrad.addColorStop(0, "#f5d578");
      moonGrad.addColorStop(1, "#c9962f");
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Nightjar silhouette
      ctx.fillStyle = "#15120f";
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.85, cy - r * 0.3);
      ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.15, cx + r * 0.2, cy - r * 0.72);
      ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.12, cx + r * 0.65, cy + r * 0.02);
      ctx.quadraticCurveTo(cx + r * 0.2, cy + r * 0.12, cx - r * 0.05, cy + r * 0.22);
      ctx.quadraticCurveTo(cx - r * 0.35, cy + r * 0.65, cx - r * 0.72, cy + r * 0.76);
      ctx.quadraticCurveTo(cx - r * 0.3, cy + r * 0.22, cx - r * 0.32, cy - r * 0.02);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "golden-hour": {
      // Pale golden badge with two crossed barley ears
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + side * r * 0.14, cy + r * 0.35);
        ctx.rotate(side * 0.28);
        ctx.strokeStyle = "#b88a2e";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.3);
        ctx.lineTo(0, -r * 0.72);
        ctx.stroke();

        for (let k = 0; k < 7; k++) {
          const ky = -r * 0.05 - k * r * 0.1;
          for (const s of [-1, 1]) {
            ctx.save();
            ctx.translate(s * 10, ky);
            ctx.rotate(s * 0.45);
            ctx.fillStyle = "#e3bb58";
            ctx.beginPath();
            ctx.ellipse(0, 0, 12, 26, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#b88a2e";
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      }
      break;
    }

    case "haze": {
      // Pink half circle + yellow circle behind + Alphonso mango
      ctx.fillStyle = "#e6427d";
      ctx.beginPath();
      ctx.arc(cx - r * 0.45, cy + r * 0.05, r * 0.9, Math.PI * 0.45, Math.PI * 1.55);
      ctx.fill();

      ctx.fillStyle = "#f2c629";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.95, 0, Math.PI * 2);
      ctx.fill();

      // Mango body
      const mGrad = ctx.createLinearGradient(cx - r * 0.4, cy - r * 0.6, cx + r * 0.4, cy + r * 0.55);
      mGrad.addColorStop(0, "#d93b2e");
      mGrad.addColorStop(0.55, "#f38b1e");
      mGrad.addColorStop(1, "#f7c431");
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.1, cy - r * 0.65);
      ctx.bezierCurveTo(
        cx + r * 0.6,
        cy - r * 0.45,
        cx + r * 0.52,
        cy + r * 0.52,
        cx - r * 0.04,
        cy + r * 0.64
      );
      ctx.bezierCurveTo(
        cx - r * 0.52,
        cy + r * 0.52,
        cx - r * 0.45,
        cy - r * 0.42,
        cx + r * 0.1,
        cy - r * 0.65
      );
      ctx.fill();

      // Green leaf
      ctx.save();
      ctx.translate(cx + r * 0.12, cy - r * 0.62);
      ctx.rotate(-0.45);
      ctx.fillStyle = "#67a832";
      ctx.beginPath();
      ctx.ellipse(r * 0.18, 0, r * 0.22, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case "kokum": {
      // Two glossy dark-purple kokum/mangosteen fruits + green leaves
      const drawFruit = (fx: number, fy: number, fr: number, withLeaves: boolean) => {
        if (withLeaves) {
          for (const ang of [-0.5, 0.35]) {
            ctx.save();
            ctx.translate(fx, fy - fr * 0.85);
            ctx.rotate(ang);
            ctx.fillStyle = "#76ba3a";
            ctx.beginPath();
            ctx.ellipse(0, -fr * 0.4, fr * 0.26, fr * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        const fGrad = ctx.createRadialGradient(
          fx - fr * 0.25,
          fy - fr * 0.28,
          fr * 0.08,
          fx,
          fy,
          fr
        );
        fGrad.addColorStop(0, "#75255a");
        fGrad.addColorStop(0.55, "#421132");
        fGrad.addColorStop(1, "#1e0717");
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
        // Green calyx crown
        ctx.fillStyle = "#87c947";
        ctx.beginPath();
        ctx.ellipse(fx, fy - fr * 0.78, fr * 0.34, fr * 0.16, 0, 0, Math.PI * 2);
        ctx.fill();
      };

      drawFruit(cx + r * 0.14, cy + r * 0.02, r * 0.54, true);
      drawFruit(cx - r * 0.6, cy + r * 0.44, r * 0.38, false);
      break;
    }
  }

  ctx.restore();
}

function drawBackPanelAt(
  ctx: CanvasRenderingContext2D,
  beer: Beer,
  cx: number,
  w: number,
  h: number
): LabelMetrics {
  const panelW = w * 0.34; // Covers back nicely without colliding with front
  const ink = beer.colors.labelInk;
  const mutedInk =
    ink === "#ffffff"
      ? "rgba(255,255,255,0.68)"
      : ink === "#f4d17a"
      ? "rgba(244,209,122,0.72)"
      : "rgba(22,18,14,0.7)";
  const ruleInk =
    ink === "#ffffff"
      ? "rgba(255,255,255,0.28)"
      : "rgba(22,18,14,0.25)";

  ctx.save();
  ctx.textAlign = "center";

  // Header
  const yHeader = h * 0.145;
  ctx.fillStyle = ink;
  ctx.font = `800 ${Math.round(h * 0.05)}px "Big Shoulders Display", sans-serif`;
  ctx.fillText("BRIMHAUS", cx, yHeader);

  const ySub = h * 0.19;
  ctx.fillStyle = mutedInk;
  ctx.font = `700 ${Math.round(h * 0.019)}px "Inter Tight", sans-serif`;
  ctx.fillText("BREWED & CANNED IN BENGALURU", cx, ySub);

  ctx.strokeStyle = ruleInk;
  ctx.lineWidth = Math.max(1.5, h * 0.002);
  ctx.beginPath();
  ctx.moveTo(cx - panelW * 0.44, h * 0.22);
  ctx.lineTo(cx + panelW * 0.44, h * 0.22);
  ctx.stroke();

  // Description wrapping with marked phrases
  const descTopY = h * 0.305;
  const lineH = h * 0.056;
  const fontSizeSerif = Math.round(h * 0.043);
  const fontSizeCaps = Math.round(h * 0.042);

  // Tokenize description into segments (marked vs normal)
  interface Seg {
    text: string;
    markIdx: number;
  }
  const segments: Seg[] = [];
  let cursor = 0;
  const lowerDesc = beer.description.toLowerCase();

  beer.marks.forEach((m, mIdx) => {
    const pos = lowerDesc.indexOf(m.phrase.toLowerCase(), cursor);
    if (pos >= 0) {
      if (pos > cursor) {
        segments.push({ text: beer.description.slice(cursor, pos), markIdx: -1 });
      }
      segments.push({
        text: beer.description.slice(pos, pos + m.phrase.length),
        markIdx: mIdx,
      });
      cursor = pos + m.phrase.length;
    }
  });
  if (cursor < beer.description.length) {
    segments.push({ text: beer.description.slice(cursor), markIdx: -1 });
  }

  // Flatten into word tokens
  interface WordTok {
    word: string;
    markIdx: number;
    w: number;
  }
  const words: WordTok[] = [];
  for (const seg of segments) {
    const parts = seg.text.trim().split(/\s+/);
    for (const p of parts) {
      if (!p) continue;
      const isMark = seg.markIdx >= 0;
      const text = isMark ? p.toUpperCase() : p;
      ctx.font = isMark
        ? `800 ${fontSizeCaps}px "Big Shoulders Display", sans-serif`
        : `italic 400 ${fontSizeSerif}px "Instrument Serif", serif`;
      words.push({
        word: text,
        markIdx: seg.markIdx,
        w: ctx.measureText(text).width,
      });
    }
  }

  // Greedy line wrap centered
  const maxLineW = panelW * 0.88;
  const spaceW = fontSizeSerif * 0.28;
  const lines: WordTok[][] = [];
  let curLine: WordTok[] = [];
  let curW = 0;

  for (const tok of words) {
    const addW = (curLine.length > 0 ? spaceW : 0) + tok.w;
    if (curLine.length > 0 && curW + addW > maxLineW) {
      lines.push(curLine);
      curLine = [tok];
      curW = tok.w;
    } else {
      curLine.push(tok);
      curW += addW;
    }
  }
  if (curLine.length > 0) lines.push(curLine);

  lines.forEach((line, li) => {
    const ly = descTopY + li * lineH;
    const totalW =
      line.reduce((acc, t) => acc + t.w, 0) +
      Math.max(0, line.length - 1) * spaceW;
    let x = cx - totalW * 0.5;

    line.forEach((tok, ti) => {
      const isMark = tok.markIdx >= 0;
      if (tok.markIdx === 0) {
        // Reversed out of ink band
        ctx.fillStyle = ink;
        ctx.fillRect(
          x - 4,
          ly - fontSizeCaps * 0.82,
          tok.w + (ti < line.length - 1 && line[ti + 1].markIdx === 0 ? spaceW + 4 : 8),
          fontSizeCaps * 0.96
        );
        ctx.fillStyle = beer.colors.can;
      } else {
        ctx.fillStyle = ink;
      }

      ctx.textAlign = "left";
      ctx.font = isMark
        ? `800 ${fontSizeCaps}px "Big Shoulders Display", sans-serif`
        : `italic 400 ${fontSizeSerif}px "Instrument Serif", serif`;
      ctx.fillText(tok.word, x, ly);

      if (tok.markIdx === 1 || tok.markIdx === 2) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = Math.max(2, h * 0.0022);
        ctx.beginPath();
        ctx.moveTo(x, ly + h * 0.007);
        ctx.lineTo(x + tok.w, ly + h * 0.007);
        ctx.stroke();
      }
      x += tok.w + spaceW;
    });
  });

  const descBottomY = descTopY + Math.max(1, lines.length - 1) * lineH;

  // Spec table below description
  const specTopY = Math.max(descBottomY + h * 0.075, h * 0.67);
  ctx.strokeStyle = ruleInk;
  ctx.lineWidth = Math.max(1.5, h * 0.002);
  ctx.beginPath();
  ctx.moveTo(cx - panelW * 0.44, specTopY - h * 0.025);
  ctx.lineTo(cx + panelW * 0.44, specTopY - h * 0.025);
  ctx.stroke();

  const specs = [
    ["ABV", `${beer.abv.toFixed(1)}%`],
    ["IBU", `${beer.ibu}`],
    ["SERVE", `${beer.serveTemp}°C`],
  ];
  specs.forEach(([label, val], idx) => {
    const sy = specTopY + idx * h * 0.052;
    ctx.textAlign = "left";
    ctx.fillStyle = mutedInk;
    ctx.font = `700 ${Math.round(h * 0.024)}px "Inter Tight", sans-serif`;
    ctx.fillText(label, cx - panelW * 0.42, sy);

    ctx.textAlign = "right";
    ctx.fillStyle = ink;
    ctx.font = `800 ${Math.round(h * 0.032)}px "Big Shoulders Display", sans-serif`;
    ctx.fillText(val, cx + panelW * 0.42, sy);

    ctx.strokeStyle = ruleInk;
    ctx.beginPath();
    ctx.moveTo(cx - panelW * 0.44, sy + h * 0.016);
    ctx.lineTo(cx + panelW * 0.44, sy + h * 0.016);
    ctx.stroke();
  });

  // Barcode
  const barY = specTopY + h * 0.16;
  const barH = h * 0.08;
  const barW = panelW * 0.56;
  const rand = seededRand(beer.index * 997 + 41);
  let bx = cx - barW * 0.5;
  ctx.fillStyle = ink;
  while (bx < cx + barW * 0.5) {
    const bw = Math.max(2, Math.floor(rand() * 8) + 2);
    const gap = Math.max(2, Math.floor(rand() * 7) + 2);
    if (bx + bw <= cx + barW * 0.5) {
      ctx.fillRect(bx, barY, bw, barH);
    }
    bx += bw + gap;
  }

  ctx.restore();

  return {
    panelTop: yHeader / h,
    descTop: (descTopY - lineH * 0.6) / h,
    descBottom: (descBottomY + lineH * 0.3) / h,
    panelEnd: (barY + barH) / h,
  };
}

export function paintBeerLabelSync(beer: Beer): PaintedLabel {
  const existing = labelCache.get(beer.id);
  if (existing) return existing;

  const scale = VIEW.isMobile ? 0.62 : 1;
  const w = Math.round(BASE_W * scale);
  const h = Math.round(BASE_H * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // 1. Flat field colour
  ctx.fillStyle = beer.colors.can;
  ctx.fillRect(0, 0, w, h);

  // 2. Motif pattern (wraps seamlessly with integer repeats)
  ctx.save();
  switch (beer.motif) {
    case "flames": {
      // Radiating orange sunrays around front center
      const rCx = w * 0.5;
      const rCy = h * 0.62;
      const rayCount = 36;
      ctx.fillStyle = "rgba(255, 130, 30, 0.25)";
      for (let i = 0; i < rayCount; i++) {
        if (i % 2 === 0) continue;
        const a0 = (i / rayCount) * Math.PI * 2;
        const a1 = ((i + 1) / rayCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(rCx, rCy);
        ctx.lineTo(rCx + Math.cos(a0) * w, rCy + Math.sin(a0) * w);
        ctx.lineTo(rCx + Math.cos(a1) * w, rCy + Math.sin(a1) * w);
        ctx.closePath();
        ctx.fill();
      }
      // Subtle scattered sparks
      ctx.fillStyle = "rgba(255, 224, 130, 0.55)";
      const sparkRand = seededRand(101);
      for (let i = 0; i < 60; i++) {
        ctx.beginPath();
        ctx.arc(sparkRand() * w, sparkRand() * h * 0.78, 2.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      // Licking flames with integer repeats across width
      const peaks = 24;
      const stepW = w / peaks;
      ctx.fillStyle = "#f2a51a";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= peaks; i++) {
        const px = i * stepW;
        const peakY = h * (i % 2 === 0 ? 0.81 : 0.75);
        const midX = px + stepW * 0.5;
        ctx.lineTo(px, peakY);
        ctx.lineTo(midX, h * 0.91);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#b52110";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= peaks; i++) {
        const px = i * stepW;
        ctx.lineTo(px, h * 0.88);
        ctx.lineTo(px + stepW * 0.5, h * 0.95);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "waves": {
      // Subtle starlight dots & cream/light-blue integer wave bands at bottom
      const starRand = seededRand(202);
      ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
      for (let i = 0; i < 80; i++) {
        ctx.beginPath();
        ctx.arc(starRand() * w, starRand() * h * 0.8, 2.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      const drawWave = (yBase: number, amp: number, color: string, cycles: number) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 8) {
          const y = yBase + Math.sin((x / w) * Math.PI * 2 * cycles) * amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      };
      drawWave(h * 0.82, h * 0.025, "#f2ece1", 10);
      drawWave(h * 0.87, h * 0.022, "#1940a8", 10);
      drawWave(h * 0.92, h * 0.02, "#78a7f5", 10);
      drawWave(h * 0.96, h * 0.015, "#112c7a", 10);
      break;
    }

    case "stars": {
      // Gold concentric orbital rings around badge + subtle stars
      ctx.strokeStyle = "rgba(201, 150, 47, 0.24)";
      ctx.lineWidth = 2 * scale;
      for (let ring = 1; ring <= 6; ring++) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.62, (240 + ring * 55) * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      const stRand = seededRand(303);
      ctx.fillStyle = "rgba(244, 209, 122, 0.7)";
      for (let i = 0; i < 90; i++) {
        ctx.beginPath();
        ctx.arc(stRand() * w, stRand() * h, (1.5 + stRand() * 2.5) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "rays": {
      // Warm golden sunburst + orange horizon stripes at bottom
      const gCx = w * 0.5;
      const gCy = h * 0.6;
      const count = 40;
      ctx.fillStyle = "rgba(255, 224, 110, 0.3)";
      for (let i = 0; i < count; i += 2) {
        const a0 = (i / count) * Math.PI * 2;
        const a1 = ((i + 1) / count) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(gCx, gCy);
        ctx.lineTo(gCx + Math.cos(a0) * w, gCy + Math.sin(a0) * w);
        ctx.lineTo(gCx + Math.cos(a1) * w, gCy + Math.sin(a1) * w);
        ctx.closePath();
        ctx.fill();
      }
      const stripes = [
        [0.83, 0.022, "#e0840b"],
        [0.875, 0.028, "#cf640a"],
        [0.925, 0.032, "#b54908"],
        [0.97, 0.035, "#8f3205"],
      ] as const;
      for (const [yFrac, hFrac, col] of stripes) {
        ctx.fillStyle = col;
        ctx.fillRect(0, h * yFrac, w, h * hFrac);
      }
      break;
    }

    case "halftone": {
      // Integer grid halftone dots across lower & upper field
      const cols = 48;
      const rows = 30;
      const dx = w / cols;
      const dy = h / rows;
      ctx.fillStyle = "rgba(230, 66, 125, 0.34)";
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const radius = (r / rows) * 9 * scale;
          if (radius < 1) continue;
          ctx.beginPath();
          ctx.arc(
            (c + (r % 2 ? 0.5 : 0)) * dx,
            r * dy,
            radius,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
      break;
    }

    case "rings": {
      // Concentric purple/pink ripples + wavy bottom bands
      ctx.strokeStyle = "rgba(223, 96, 184, 0.3)";
      ctx.lineWidth = 3 * scale;
      for (let ring = 1; ring <= 9; ring++) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.62, ring * 68 * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#d96ab4";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) {
        ctx.lineTo(x, h * 0.87 + Math.sin((x / w) * Math.PI * 2 * 6) * h * 0.02);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#5c1147";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) {
        ctx.lineTo(x, h * 0.93 + Math.cos((x / w) * Math.PI * 2 * 6) * h * 0.015);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();

  // 3. Big circular badge (~520px wide on 2048px canvas)
  const badgeCx = w * 0.5;
  const badgeCy = h * 0.62;
  const badgeR = 250 * scale;

  ctx.save();
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
  ctx.fillStyle =
    beer.id === "nightjar"
      ? "#d4a644"
      : beer.id === "tide"
      ? "#9ec4f8"
      : beer.id === "kokum"
      ? "#e35ca8"
      : "#f2ece1";
  ctx.fill();
  ctx.lineWidth = 6 * scale;
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.stroke();
  ctx.restore();

  drawIngredientArt(ctx, beer, badgeCx, badgeCy, badgeR * 0.88);

  // 4. "BRIMHAUS" in Big Shoulders 800 with flanking rules near top
  ctx.save();
  const brandY = h * 0.145;
  ctx.fillStyle = beer.colors.labelInk;
  ctx.textAlign = "center";
  ctx.font = `800 ${Math.round(52 * scale)}px "Big Shoulders Display", sans-serif`;
  ctx.fillText("BRIMHAUS", w * 0.5, brandY);

  ctx.strokeStyle = beer.colors.labelInk;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - 220 * scale, brandY - 16 * scale);
  ctx.lineTo(w * 0.5 - 115 * scale, brandY - 16 * scale);
  ctx.moveTo(w * 0.5 + 115 * scale, brandY - 16 * scale);
  ctx.lineTo(w * 0.5 + 220 * scale, brandY - 16 * scale);
  ctx.stroke();
  ctx.restore();

  // 5. Beer's name in Big Shoulders 900 fitted to 560px over solid offset shadow
  ctx.save();
  const words = beer.canWord.split(" ");
  const maxTitleW = 550 * scale;
  const titleFontSize = words.length > 1 ? Math.round(145 * scale) : Math.round(210 * scale);
  ctx.font = `900 ${titleFontSize}px "Big Shoulders Display", sans-serif`;
  ctx.textAlign = "center";

  // Fit width scale
  let widest = 1;
  for (const wd of words) {
    widest = Math.max(widest, ctx.measureText(wd).width);
  }
  const fitScale = Math.min(1, maxTitleW / widest);

  ctx.translate(w * 0.5, words.length > 1 ? h * 0.275 : h * 0.34);
  ctx.scale(fitScale, 1);

  words.forEach((wd, i) => {
    const wy = i * titleFontSize * 0.86;
    // Offset shadow (two-colour screen print look)
    ctx.fillStyle = beer.id === "nightjar" ? "rgba(0,0,0,0.65)" : "rgba(22,18,14,0.88)";
    ctx.fillText(wd, 8 * scale, wy + 9 * scale);
    ctx.fillStyle = beer.colors.labelInk;
    ctx.fillText(wd, 0, wy);
  });
  ctx.restore();

  // 6. Back panel drawn twice across seam (x=0 and x=w)
  drawBackPanelAt(ctx, beer, 0, w, h);
  const metrics = drawBackPanelAt(ctx, beer, w, w, h);

  // 7. Fine print grain
  ctx.save();
  const grainRand = seededRand(beer.index * 53 + 17);
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  const dotCount = VIEW.isMobile ? 900 : 2200;
  for (let i = 0; i < dotCount; i++) {
    ctx.fillRect(grainRand() * w, grainRand() * h, 2 * scale, 2 * scale);
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = VIEW.isMobile ? 4 : 8;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  const entry: PaintedLabel = {
    beerId: beer.id,
    canvas,
    texture,
    metrics,
  };
  labelCache.set(beer.id, entry);
  return entry;
}

/**
 * Paints all six labels sequentially, one per animation frame, never blocking one frame.
 */
export async function paintAllLabelsOnePerFrame(
  onEach?: (index: number, painted: PaintedLabel) => void
): Promise<PaintedLabel[]> {
  await ensureLabelFonts();
  const results: PaintedLabel[] = [];

  for (let i = 0; i < BEERS.length; i++) {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        const painted = paintBeerLabelSync(BEERS[i]);
        results.push(painted);
        onEach?.(i, painted);
        resolve();
      });
    });
  }
  return results;
}

export function getCachedLabel(beerId: string): PaintedLabel | undefined {
  return labelCache.get(beerId);
}

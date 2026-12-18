"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BEERS, formatINR } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { RIG } from "@/lib/rig";
import { VIEW } from "@/lib/view";
import { subscribeDirector } from "@/lib/director";
import { flyToCart } from "@/lib/flyToCart";

interface Shockwave {
  id: number;
  x: number;
  y: number;
}

export function RangeSection() {
  const hoveredCard = useKilnhouseStore((s) => s.hoveredCard);
  const openCard = useKilnhouseStore((s) => s.openCard);
  const setHoveredCard = useKilnhouseStore((s) => s.setHoveredCard);
  const tapCard = useKilnhouseStore((s) => s.tapCard);
  const closeCard = useKilnhouseStore((s) => s.closeCard);

  const sectionRef = useRef<HTMLElement>(null);
  const canBoxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [shock, setShock] = useState<{ cardIdx: number; wave: Shockwave } | null>(null);

  // Measure each card's can box relative to the Range section for the 3D WebGL cans
  const measureBoxes = useCallback(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    const secRect = sec.getBoundingClientRect();
    const vw = VIEW.width || window.innerWidth;
    const vh = VIEW.height || window.innerHeight;

    RIG.rangeTop = secRect.top + (window.scrollY || VIEW.y);
    RIG.rangeEnd = RIG.rangeTop + sec.offsetHeight;

    canBoxRefs.current.forEach((box, i) => {
      if (!box) return;
      const r = box.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top - secRect.top + r.height * 0.5;
      RIG.rangeBoxes[i] = {
        x: (cx - vw * 0.5) / vw,
        y: (vh * 0.5 - cy) / vh,
        s: r.height / vh,
      };
    });
  }, []);

  useEffect(() => {
    measureBoxes();
    const ro = new ResizeObserver(measureBoxes);
    if (sectionRef.current) ro.observe(sectionRef.current);
    window.addEventListener("resize", measureBoxes, { passive: true });
    document.fonts.ready.then(measureBoxes);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measureBoxes);
    };
  }, [measureBoxes]);

  // Close open card on Escape or scrolling away from Range
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCard();
    };
    window.addEventListener("keydown", onKey);
    const unsub = subscribeDirector(() => {
      if (useKilnhouseStore.getState().openCard !== null && RIG.progress.range < 0.25) {
        closeCard();
      }
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      unsub();
    };
  }, [closeCard]);

  const handleCardTap = (idx: number, e: React.MouseEvent | React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("[data-add-btn]")) return;
    const card = cardRefs.current[idx];
    if (card && "clientX" in e) {
      const r = card.getBoundingClientRect();
      setShock({
        cardIdx: idx,
        wave: { id: Date.now(), x: e.clientX - r.left, y: e.clientY - r.top },
      });
    }
    tapCard(idx);
  };

  const handleMouseMoveCard = (idx: number, e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRefs.current[idx];
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  };

  return (
    <section
      id="range"
      ref={sectionRef}
      style={{
        position: "relative",
        zIndex: 6, // Under WebGL canvas (zIndex 10) so 3D cans & peeks stand inside the cards!
        background: "var(--paper)",
        padding: "clamp(78px, 10vh, 110px) clamp(14px, 3.2vw, 44px) clamp(44px, 7vh, 80px)",
        minHeight: "100svh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {/* Heading */}
      <div style={{ textAlign: "center", marginBottom: "clamp(18px, 4vh, 42px)" }}>
        <div
          className="section-tag"
          style={{ justifyContent: "center", opacity: 0.65, marginBottom: 6 }}
        >
          (06) THE RANGE
        </div>
        <h2
          style={{
            margin: "0 0 6px",
            display: "flex",
            alignItems: "baseline",
            justifyContent: "center",
            gap: "0.22em",
            flexWrap: "wrap",
          }}
        >
          <span
            data-vel-type
            className="giant-type"
            style={{ fontSize: "clamp(36px, 5.2vw, 66px)", fontWeight: 900 }}
          >
            THE
          </span>
          <span
            style={{
              fontFamily: "var(--font-serif)",
              fontStyle: "italic",
              fontSize: "clamp(38px, 5.4vw, 68px)",
              fontWeight: 500,
              lineHeight: 0.9,
            }}
          >
            line-up
          </span>
        </h2>
        <p
          style={{
            margin: 0,
            fontFamily: "var(--font-serif)",
            fontStyle: "italic",
            fontSize: "clamp(13px, 1.3vw, 17px)",
            opacity: 0.72,
          }}
        >
          Six cans. One brewery. Zero filler.
        </p>
      </div>

      {/* Desktop: 6 cards in one row; Phone: 2x3 grid fitting one screen */}
      <div className="kh-range-grid">
        {BEERS.map((beer, idx) => {
          const isOpen = openCard === idx;
          const isHover = hoveredCard === idx;
          const dimmed = openCard !== null && !isOpen;
          const hasShock = shock?.cardIdx === idx;

          return (
            <div
              key={beer.id}
              ref={(el) => {
                cardRefs.current[idx] = el;
              }}
              role="button"
              tabIndex={0}
              aria-expanded={isOpen}
              onClick={(e) => handleCardTap(idx, e)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleCardTap(idx, e);
                }
              }}
              onMouseEnter={() => setHoveredCard(idx)}
              onMouseLeave={() => setHoveredCard(null)}
              onMouseMove={(e) => handleMouseMoveCard(idx, e)}
              style={{
                position: "relative",
                borderRadius: 16,
                padding: "12px",
                cursor: "pointer",
                overflow: "hidden",
                outline: "none",
                background: `radial-gradient(circle at 50% 42%, color-mix(in srgb, ${beer.colors.accent} 44%, #f2ece1) 0%, color-mix(in srgb, ${beer.colors.accent} 78%, #1a120d) 100%)`,
                color: "#ffffff",
                transform: isOpen
                  ? "scale(1.03) translateY(-6px)"
                  : isHover
                  ? "translateY(-6px)"
                  : "translateY(0)",
                opacity: dimmed ? 0.48 : 1,
                boxShadow: isOpen
                  ? "0 24px 50px rgba(22,18,14,0.28)"
                  : isHover
                  ? "0 16px 32px rgba(22,18,14,0.18)"
                  : "0 8px 20px rgba(22,18,14,0.1)",
                transition:
                  "transform 0.45s var(--ease-out-strong), opacity 0.35s ease, box-shadow 0.35s ease",
              }}
              className="kh-range-card"
            >
              {/* Dashed inner frame */}
              <div
                style={{
                  position: "absolute",
                  inset: 7,
                  borderRadius: 11,
                  border: "1px dashed rgba(255,255,255,0.28)",
                  pointerEvents: "none",
                }}
              />

              {/* Cursor sheen on hover */}
              {isHover && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    pointerEvents: "none",
                    background:
                      "radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.22), transparent 55%)",
                  }}
                />
              )}

              {/* Tap flash + shock rings */}
              {hasShock && shock && (
                <span
                  key={shock.wave.id}
                  style={{
                    position: "absolute",
                    left: shock.wave.x,
                    top: shock.wave.y,
                    width: 24,
                    height: 24,
                    marginLeft: -12,
                    marginTop: -12,
                    borderRadius: "50%",
                    border: "2px solid rgba(255,255,255,0.85)",
                    pointerEvents: "none",
                    animation: "dripPulse 0.5s ease-out forwards",
                  }}
                />
              )}

              {/* Desktop Top: Beer name (or ABV/IBU/SERVE when flipped open) */}
              <div
                className="kh-desktop-block"
                style={{
                  position: "relative",
                  zIndex: 2,
                  textAlign: "center",
                  paddingTop: 4,
                }}
              >
                {!isOpen ? (
                  <div
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      fontVariationSettings: `"wdth" ${isHover ? 120 : 95}, "wght" 900`,
                      fontSize: "clamp(16px, 1.5vw, 21px)",
                      letterSpacing: "-0.01em",
                      color: "rgba(255,255,255,0.88)",
                      transition: "font-variation-settings 0.4s var(--ease-out-strong)",
                    }}
                  >
                    {beer.canWord}
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: 4,
                      color: "#16120e",
                      background: "rgba(255,255,255,0.86)",
                      borderRadius: 8,
                      padding: "5px 4px",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 8, fontWeight: 700, opacity: 0.6 }}>ABV</div>
                      <div style={{ fontSize: 12, fontWeight: 900 }}>{beer.abv.toFixed(1)}%</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, fontWeight: 700, opacity: 0.6 }}>IBU</div>
                      <div style={{ fontSize: 12, fontWeight: 900 }}>{beer.ibu}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 8, fontWeight: 700, opacity: 0.6 }}>SERVE</div>
                      <div style={{ fontSize: 12, fontWeight: 900 }}>{beer.serveTemp}°C</div>
                    </div>
                  </div>
                )}
              </div>

              {/* Reserved 3D Can Box (left on phone, middle on desktop) */}
              <div
                ref={(el) => {
                  canBoxRefs.current[idx] = el;
                }}
                className="kh-range-canbox"
                style={{
                  position: "relative",
                  pointerEvents: "none",
                  flexShrink: 0,
                }}
              />

              {/* Mobile right details + Desktop bottom bar */}
              <div
                className="kh-range-meta"
                style={{ position: "relative", zIndex: 2 }}
              >
                <div className="kh-mobile-block">
                  <div
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      fontSize: 15,
                      lineHeight: 1,
                    }}
                  >
                    {beer.canWord}
                  </div>
                  <div style={{ fontSize: 10, opacity: 0.82, marginTop: 2 }}>
                    {beer.abv.toFixed(1)}% · {beer.ibu} IBU
                  </div>
                </div>

                {!isOpen ? (
                  <div style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      style={{
                        fontFamily: "var(--font-display)",
                        fontWeight: 800,
                        fontSize: "clamp(13px, 1.2vw, 16px)",
                        opacity: 0.92,
                      }}
                    >
                      {formatINR(beer.price)}
                    </span>
                    <button
                      type="button"
                      data-add-btn
                      aria-label={`Add ${beer.name} to cart`}
                      onClick={(e) => {
                        e.stopPropagation();
                        flyToCart(canBoxRefs.current[idx], beer);
                      }}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        border: "1px solid rgba(255,255,255,0.45)",
                        background: "rgba(22,18,14,0.28)",
                        color: "#ffffff",
                        fontSize: 16,
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-add-btn
                    onClick={(e) => {
                      e.stopPropagation();
                      flyToCart(canBoxRefs.current[idx], beer);
                    }}
                    style={{
                      width: "100%",
                      border: "none",
                      borderRadius: 999,
                      padding: "8px 12px",
                      background: "#16120e",
                      color: "#ffffff",
                      fontSize: 11,
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Add · {formatINR(beer.price)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

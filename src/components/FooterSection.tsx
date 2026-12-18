"use client";

import React, { useEffect, useRef, useState } from "react";
import { BEERS } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { scrollToTarget } from "@/lib/scroll";
import { VIEW } from "@/lib/view";

const BRAND_LETTERS = ["B", "R", "I", "M", "H", "A", "U", "S"];

function getBengaluruHoursStatus(): { text: string; isOpen: boolean } {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "numeric",
      hour12: false,
    }).formatToParts(now);

    const wd = parts.find((p) => p.type === "weekday")?.value ?? "Wed";
    const hr = parseInt(parts.find((p) => p.type === "hour")?.value ?? "12", 10);

    const openDays = ["Wed", "Thu", "Fri", "Sat", "Sun"];
    const allDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const idx = allDays.indexOf(wd);
    const tomorrow = allDays[(idx + 1) % 7];

    const isOpenDay = openDays.includes(wd);
    if (isOpenDay && hr >= 16 && hr < 23) {
      return { text: "Open now · till 11 pm", isOpen: true };
    }
    if (isOpenDay && hr < 16) {
      return { text: "Opens today at 4 pm", isOpen: false };
    }
    if (openDays.includes(tomorrow)) {
      return { text: "Closed · opens tomorrow, 4 pm", isOpen: false };
    }
    return { text: "Closed · back Wednesday, 4 pm", isOpen: false };
  } catch {
    return { text: "Wed – Sun · 4 pm – 11 pm", isOpen: false };
  }
}

export function FooterSection() {
  const showToast = useKilnhouseStore((s) => s.showToast);

  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [hoursStatus, setHoursStatus] = useState(() => getBengaluruHoursStatus());

  const wordmarkRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [wordInView, setWordInView] = useState(false);

  // Refresh Asia/Kolkata status every minute
  useEffect(() => {
    const iv = setInterval(() => {
      setHoursStatus(getBengaluruHoursStatus());
    }, 60000);
    return () => clearInterval(iv);
  }, []);

  // Reveal letters on scroll
  useEffect(() => {
    const el = wordmarkRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setWordInView(true);
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      showToast("Drop a valid email address first");
      return;
    }
    setJoined(true);
    setEmail("");
    showToast("You're on the Brimhaus can list!");
  };

  // Interactive cursor proximity swell on desktop
  const handleWordMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (VIEW.isTouch) return;
    letterRefs.current.forEach((el, idx) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const dist = Math.abs(e.clientX - cx);
      const prox = Math.max(0, 1 - dist / 190);
      const w = 100 + prox * 46;
      const lift = -prox * 18;
      el.style.fontVariationSettings = `"wdth" ${w.toFixed(1)}, "wght" 900`;
      el.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0)`;
      if (prox > 0.25) {
        el.style.color = BEERS[idx % BEERS.length].colors.accent;
      } else {
        el.style.color = "var(--accent)";
      }
    });
  };

  const handleWordMouseLeave = () => {
    letterRefs.current.forEach((el) => {
      if (!el) return;
      el.style.fontVariationSettings = `"wdth" 100, "wght" 900`;
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.color = "var(--accent)";
    });
  };

  return (
    <footer
      style={{
        position: "relative",
        zIndex: 15,
        background: "#14100d",
        color: "#f2ece1",
        overflow: "hidden",
      }}
    >
      {/* 3px rainbow stripe of all six beer colours on top */}
      <div
        style={{
          height: 3,
          width: "100%",
          background: `linear-gradient(90deg, ${BEERS.map((b) => b.colors.accent).join(", ")})`,
        }}
      />

      {/* Accent bottom radial glow */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          bottom: "-12%",
          transform: "translateX(-50%)",
          width: "70vw",
          height: "280px",
          borderRadius: "50%",
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--accent) 32%, transparent), transparent 70%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          position: "relative",
          maxWidth: 1380,
          margin: "0 auto",
          padding: "clamp(42px, 6vh, 64px) clamp(18px, 3.8vw, 48px) 22px",
        }}
      >
        {/* Top row: newsletter left, info columns right */}
        <div className="kh-footer-top">
          {/* Left: Can list */}
          <div>
            <p
              style={{
                fontFamily: "var(--font-serif)",
                fontStyle: "italic",
                color: "var(--accent)",
                fontSize: "clamp(16px, 1.8vw, 21px)",
                margin: "0 0 4px",
              }}
            >
              fresh drops, first
            </p>
            <h2
              style={{
                margin: "0 0 20px",
                fontFamily: "var(--font-display)",
                fontWeight: 900,
                fontSize: "clamp(28px, 3.8vw, 46px)",
                lineHeight: 0.98,
              }}
            >
              GET ON THE{" "}
              <span
                style={{
                  color: "transparent",
                  WebkitTextStroke: "1.4px rgba(242,236,225,0.85)",
                }}
              >
                CAN LIST
              </span>
            </h2>

            {!joined ? (
              <form
                onSubmit={handleSubmit}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  maxWidth: 440,
                  borderBottom: "1px solid rgba(242,236,225,0.22)",
                  paddingBottom: 10,
                }}
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@email.com"
                  aria-label="Email address"
                  style={{
                    flex: 1,
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "#f2ece1",
                    fontSize: 15,
                    minWidth: 0,
                  }}
                />
                <button
                  type="submit"
                  style={{
                    background: "var(--accent)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 999,
                    padding: "10px 20px",
                    fontSize: 11,
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    cursor: "pointer",
                    flexShrink: 0,
                  }}
                >
                  JOIN →
                </button>
              </form>
            ) : (
              <div
                style={{
                  color: "var(--accent)",
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                ✓ You&apos;re on the list — first ping when fresh cans drop.
              </div>
            )}
          </div>

          {/* Right: Taproom, Hours, Follow */}
          <div className="kh-footer-cols">
            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  opacity: 0.45,
                  marginBottom: 8,
                }}
              >
                TAPROOM
              </div>
              <div style={{ lineHeight: 1.5, opacity: 0.9 }}>
                Old Airport Road
                <br />
                Bengaluru
              </div>
              <a
                href="https://maps.google.com/?q=Old+Airport+Road+Bengaluru"
                target="_blank"
                rel="noreferrer"
                style={{
                  display: "inline-block",
                  marginTop: 8,
                  color: "rgba(242,236,225,0.68)",
                  fontSize: 12,
                  textDecoration: "none",
                }}
              >
                Get directions ↗
              </a>
            </div>

            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  opacity: 0.45,
                  marginBottom: 8,
                }}
              >
                HOURS
              </div>
              <div style={{ lineHeight: 1.5, opacity: 0.9 }}>
                Wed – Sun
                <br />4 pm – 11 pm
              </div>
              <div
                style={{
                  marginTop: 8,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11,
                  opacity: 0.72,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: hoursStatus.isOpen ? "#4ade80" : "rgba(242,236,225,0.4)",
                  }}
                />
                <span>{hoursStatus.text}</span>
              </div>
            </div>

            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  opacity: 0.45,
                  marginBottom: 8,
                }}
              >
                FOLLOW
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {["Instagram", "YouTube", "X / Twitter"].map((social) => (
                  <a
                    key={social}
                    href="#hero"
                    onClick={(e) => {
                      e.preventDefault();
                      showToast(`@brimhausbrew on ${social}`);
                    }}
                    style={{
                      color: "rgba(242,236,225,0.85)",
                      textDecoration: "none",
                      fontSize: 13,
                    }}
                  >
                    {social} ↗
                  </a>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Giant BRIMHAUS wordmark + round Back-to-top sticker */}
        <div
          ref={wordmarkRef}
          onMouseMove={handleWordMouseMove}
          onMouseLeave={handleWordMouseLeave}
          style={{
            position: "relative",
            overflow: "hidden",
            padding: "8px 0 12px",
          }}
        >
          <div
            className="ink-textured"
            style={{
              display: "flex",
              justifyContent: "space-between",
              width: "100%",
              fontFamily: "var(--font-display)",
              fontWeight: 900,
              fontSize: "clamp(48px, 14.5vw, 200px)",
              lineHeight: 0.85,
              color: "var(--accent)",
              userSelect: "none",
            }}
          >
            {BRAND_LETTERS.map((ch, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  letterRefs.current[idx] = el;
                }}
                style={{
                  display: "inline-block",
                  transform: wordInView
                    ? "translate3d(0, 0, 0)"
                    : "translate3d(0, 110%, 0)",
                  transition: `transform 0.65s var(--ease-out-strong) ${idx * 0.04}s, color 0.25s ease`,
                }}
              >
                {ch}
              </span>
            ))}
          </div>

          {/* Round Back to top sticker */}
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            aria-label="Back to the top"
            style={{
              position: "absolute",
              right: 4,
              top: 6,
              width: "clamp(64px, 7vw, 84px)",
              height: "clamp(64px, 7vw, 84px)",
              borderRadius: "50%",
              border: "1px solid rgba(255,255,255,0.22)",
              background: "#1d1814",
              color: "#ffffff",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              viewBox="0 0 100 100"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                animation: "spinSlow 14s linear infinite",
              }}
            >
              <defs>
                <path
                  id="top-sticker"
                  d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
                />
              </defs>
              <text fill="#f2ece1" fontSize="8.5" fontWeight="700" letterSpacing="1.8">
                <textPath href="#top-sticker">
                  BACK TO THE TOP ✦ BACK TO THE TOP ✦
                </textPath>
              </text>
            </svg>
            <span style={{ fontSize: 18, fontWeight: 900 }}>↖</span>
          </button>
        </div>

        {/* Collapsible Credits drawer */}
        {creditsOpen && (
          <div
            style={{
              marginTop: 12,
              padding: "14px 16px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.05)",
              fontSize: 12,
              lineHeight: 1.6,
              color: "rgba(242,236,225,0.72)",
            }}
          >
            <strong>3D &amp; Design Credits:</strong> Brimhaus is a fictional Bengaluru
            craft brewery project. Aluminium 500 ml can, pint glass, kraft six-pack
            carrier, condensation maps, fluid shaders, and all 13 botanical/ingredient
            meshes are procedurally constructed in-browser with Three.js. Inspired by
            &ldquo;HexaBerry Soda Cans&rdquo; (CC BY 4.0) and Sketchfab / Poly Haven
            photogrammetry references.
          </div>
        )}

        {/* Legal bottom bar */}
        <div
          style={{
            marginTop: 14,
            paddingTop: 14,
            borderTop: "1px solid rgba(255,255,255,0.1)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            fontSize: 11,
            color: "rgba(242,236,225,0.5)",
          }}
        >
          <span>
            © 2026 Brimhaus · Brewed loud in Bengaluru.{" "}
            <em style={{ fontFamily: "var(--font-serif)" }}>
              Drink it cold, drink it fresh.
            </em>
          </span>

          <button
            type="button"
            onClick={() => setCreditsOpen((v) => !v)}
            style={{
              background: "none",
              border: "none",
              color: "rgba(242,236,225,0.7)",
              textDecoration: "underline",
              cursor: "pointer",
              fontSize: 11,
            }}
          >
            {creditsOpen ? "Hide Credits" : "Credits"}
          </button>

          <span>Please drink responsibly. For adults of legal drinking age only.</span>
        </div>
      </div>
    </footer>
  );
}

"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { getCartTotalCount, useKilnhouseStore } from "@/store/useKilnhouseStore";
import { CanLogo } from "@/components/CanLogo";
import { getLenis, scrollToTarget } from "@/lib/scroll";
import { VIEW } from "@/lib/view";
import { RIG } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

const NAV_LINKS = [
  { id: "hero", label: "Beers", href: "#hero" },
  { id: "dive", label: "Dive in", href: "#dive" },
  { id: "flavour", label: "Flavour", href: "#flavour" },
  { id: "range", label: "Shop", href: "#range" },
];

export function NavBar() {
  const cart = useKilnhouseStore((s) => s.cart);
  const entered = useKilnhouseStore((s) => s.entered);
  const showToast = useKilnhouseStore((s) => s.showToast);

  const totalCount = getCartTotalCount(cart);

  const [activeIdx, setActiveIdx] = useState(0);
  const [logoDocked, setLogoDocked] = useState(false);
  const [darkGlass, setDarkGlass] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const linkRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pillRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const cartPillRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(totalCount);

  // Listen for docked logo event from PreloaderGate
  useEffect(() => {
    if (VIEW.reducedMotion) {
      setLogoDocked(true);
      return;
    }
    const onDocked = () => setLogoDocked(true);
    window.addEventListener("kh-logo-docked", onDocked);
    return () => window.removeEventListener("kh-logo-docked", onDocked);
  }, []);

  // Measure section tops on refresh/resize and check current link + dark glass state per frame
  useEffect(() => {
    let sectionTops: number[] = [];
    const measure = () => {
      sectionTops = NAV_LINKS.map((l) => {
        const el = document.getElementById(l.id);
        if (!el) return 0;
        return el.getBoundingClientRect().top + (window.scrollY || VIEW.y);
      });
    };
    measure();
    window.addEventListener("resize", measure, { passive: true });
    const tId = setTimeout(measure, 400);

    const unsub = subscribeDirector(() => {
      const thresh = VIEW.y + VIEW.height * 0.45;
      let curr = 0;
      for (let i = 0; i < sectionTops.length; i++) {
        if (sectionTops[i] <= thresh) curr = i;
      }
      setActiveIdx((prev) => (prev === curr ? prev : curr));

      // Smoked glass over dark sections (Read the can, Ice cold, Pour)
      const isDark =
        RIG.progress.darkBackdrop > 0.35 ||
        RIG.progress.chillCircle > 0.45 ||
        RIG.progress.taproom > 0.35;
      setDarkGlass((prev) => (prev === isDark ? prev : isDark));
    });

    return () => {
      window.removeEventListener("resize", measure);
      clearTimeout(tId);
      unsub();
    };
  }, []);

  // Slide active pill smoothly between links (0.7s expo.out)
  useLayoutEffect(() => {
    const target = linkRefs.current[activeIdx];
    const pill = pillRef.current;
    if (!target || !pill) return;

    const x = target.offsetLeft;
    const w = target.offsetWidth;
    gsap.to(pill, {
      x,
      width: w,
      duration: VIEW.reducedMotion ? 0 : 0.7,
      ease: "expo.out",
    });
  }, [activeIdx]);

  // Pop badge when cart count changes
  useEffect(() => {
    if (totalCount !== prevCountRef.current) {
      prevCountRef.current = totalCount;
      if (badgeRef.current && !VIEW.reducedMotion) {
        gsap.fromTo(
          badgeRef.current,
          { scale: 1.65 },
          { scale: 1, duration: 0.65, ease: "elastic.out(1, 0.4)" }
        );
      }
    }
  }, [totalCount]);

  // Stop smooth scroll while phone menu is open
  useEffect(() => {
    if (menuOpen) {
      getLenis()?.stop();
      if (menuRef.current && !VIEW.reducedMotion) {
        gsap.fromTo(
          menuRef.current,
          { clipPath: "inset(0% 0% 100% 0%)" },
          { clipPath: "inset(0% 0% 0% 0%)", duration: 0.55, ease: "expo.out" }
        );
      }
    } else if (entered) {
      getLenis()?.start();
    }
  }, [menuOpen, entered]);

  const handleNavClick = (href: string) => {
    setMenuOpen(false);
    scrollToTarget(href);
  };

  const handleCartClick = () => {
    if (totalCount === 0) {
      showToast("Your cart is empty — pick a beer or build a six-pack");
    } else {
      const summary = Object.entries(cart)
        .filter(([, count]) => count > 0)
        .map(([id, count]) => `${count}× ${id}`)
        .join(", ");
      showToast(`In your cart (${totalCount}): ${summary}`);
    }
  };

  return (
    <>
      <header
        style={{
          position: "fixed",
          top: 10,
          left: "50%",
          transform: "translateX(-50%)",
          width: "min(980px, calc(100vw - 20px))",
          height: 60,
          zIndex: 70,
          borderRadius: 999,
          padding: "0 10px 0 14px",
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          backdropFilter: "blur(16px)",
          WebkitBackdropFilter: "blur(16px)",
          background: darkGlass
            ? "linear-gradient(90deg, rgba(22,18,14,0.78) 0%, rgba(22,18,14,0.7) 75%, color-mix(in srgb, var(--accent) 32%, rgba(22,18,14,0.8)) 100%)"
            : "linear-gradient(90deg, rgba(242,236,225,0.88) 0%, rgba(242,236,225,0.82) 72%, color-mix(in srgb, var(--accent) 20%, rgba(242,236,225,0.88)) 100%)",
          border: darkGlass
            ? "1px solid rgba(255,255,255,0.16)"
            : "1px solid color-mix(in srgb, var(--accent) 26%, rgba(22,18,14,0.1))",
          boxShadow: darkGlass
            ? "0 10px 30px rgba(0,0,0,0.35)"
            : "0 10px 30px rgba(22,18,14,0.08)",
          color: darkGlass ? "#f2ece1" : "var(--ink)",
          transition: "background 0.45s ease, color 0.45s ease, border-color 0.45s ease",
        }}
      >
        {/* Left: logo slot + BRIMHAUS wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            minWidth: 0,
          }}
        >
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            aria-label="Brimhaus home"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "none",
              border: "none",
              padding: 0,
              cursor: "pointer",
              color: "inherit",
            }}
          >
            <div
              id="nav-logo-slot"
              style={{
                width: 30,
                height: 42,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {logoDocked && <CanLogo size={28} showSlot={true} />}
            </div>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontWeight: 900,
                fontSize: 16,
                letterSpacing: "0.02em",
                color: "var(--accent)",
                whiteSpace: "nowrap",
                opacity: logoDocked ? 1 : 0,
                transform: logoDocked ? "translateX(0)" : "translateX(-14px)",
                transition: "opacity 0.55s var(--ease-out-strong), transform 0.65s var(--ease-out-strong)",
              }}
            >
              BRIMHAUS
            </span>
          </button>
        </div>

        {/* Center: desktop links with sliding pill */}
        <nav
          aria-label="Primary"
          className="kh-desktop-only"
          style={{
            position: "relative",
            alignItems: "center",
            gap: 4,
          }}
        >
          <div
            ref={pillRef}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: 0,
              width: 70,
              borderRadius: 999,
              background: "var(--accent)",
              zIndex: 0,
              pointerEvents: "none",
            }}
          />
          {NAV_LINKS.map((link, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={link.id}
                ref={(el) => {
                  linkRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => handleNavClick(link.href)}
                style={{
                  position: "relative",
                  zIndex: 1,
                  background: "none",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: isActive
                    ? "#ffffff"
                    : darkGlass
                    ? "rgba(242,236,225,0.85)"
                    : "rgba(22,18,14,0.82)",
                  transition: "color 0.25s ease",
                  whiteSpace: "nowrap",
                }}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        {/* Empty center placeholder on mobile */}
        <div className="kh-mobile-only" />

        {/* Right: Cart pill + Mobile burger */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          <button
            id="nav-cart-pill"
            ref={cartPillRef}
            type="button"
            onClick={handleCartClick}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              background: "var(--accent)",
              color: "#ffffff",
              border: "none",
              borderRadius: 999,
              padding: "6px 7px 6px 16px",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(0,0,0,0.14)",
            }}
          >
            <span>Cart</span>
            <span
              id="nav-cart-badge"
              ref={badgeRef}
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "#ffffff",
                color: "var(--ink)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 12,
                fontWeight: 800,
              }}
            >
              {totalCount}
            </span>
          </button>

          {/* Phone burger -> X */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="kh-mobile-only"
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              background: darkGlass
                ? "rgba(255,255,255,0.14)"
                : "rgba(22,18,14,0.08)",
              border: "none",
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: menuOpen ? 0 : 5,
              cursor: "pointer",
              color: "inherit",
            }}
          >
            <span
              style={{
                width: 16,
                height: 2,
                background: "currentColor",
                borderRadius: 2,
                transform: menuOpen ? "translateY(1px) rotate(45deg)" : "none",
                transition: "transform 0.3s ease",
              }}
            />
            <span
              style={{
                width: 16,
                height: 2,
                background: "currentColor",
                borderRadius: 2,
                transform: menuOpen ? "translateY(-1px) rotate(-45deg)" : "none",
                transition: "transform 0.3s ease",
              }}
            />
          </button>
        </div>
      </header>

      {/* Mobile full-screen ink menu overlay */}
      {menuOpen && (
        <div
          ref={menuRef}
          className="kh-mobile-only"
          style={{
            position: "fixed",
            inset: 0,
            background: "var(--ink)",
            color: "var(--paper)",
            zIndex: 65,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "90px 28px 40px",
            gap: 18,
          }}
        >
          {NAV_LINKS.map((link, idx) => (
            <button
              key={link.id}
              type="button"
              onClick={() => handleNavClick(link.href)}
              style={{
                background: "none",
                border: "none",
                textAlign: "left",
                color: idx === activeIdx ? "var(--accent)" : "var(--paper)",
                fontFamily: "var(--font-display)",
                fontSize: "clamp(36px, 11vw, 56px)",
                fontWeight: 900,
                lineHeight: 1.05,
                cursor: "pointer",
                display: "flex",
                alignItems: "baseline",
                gap: 14,
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-sans)",
                  fontSize: 13,
                  opacity: 0.55,
                  letterSpacing: "0.1em",
                }}
              >
                0{idx + 1}
              </span>
              <span>{link.label.toUpperCase()}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

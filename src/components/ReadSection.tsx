"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { BEERS, BeerMark } from "@/data/beers";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";
import { Stage } from "@/components/Stage";
import { RIG, clamp01 } from "@/lib/rig";
import { subscribeDirector } from "@/lib/director";

interface TokenWord {
  text: string;
  markIdx: number;
  isMarkStart: boolean;
  isMarkEnd: boolean;
}

function tokenizeDescription(description: string, marks: BeerMark[]): TokenWord[] {
  const lower = description.toLowerCase();
  const spans: { start: number; end: number; markIdx: number }[] = [];
  let cursor = 0;

  marks.forEach((m, idx) => {
    const pos = lower.indexOf(m.phrase.toLowerCase(), cursor);
    if (pos >= 0) {
      spans.push({ start: pos, end: pos + m.phrase.length, markIdx: idx });
      cursor = pos + m.phrase.length;
    }
  });

  const tokens: TokenWord[] = [];
  let pos = 0;
  for (const sp of spans) {
    if (sp.start > pos) {
      const plain = description.slice(pos, sp.start).trim().split(/\s+/).filter(Boolean);
      for (const w of plain) {
        tokens.push({ text: w, markIdx: -1, isMarkStart: false, isMarkEnd: false });
      }
    }
    const marked = description.slice(sp.start, sp.end).trim().split(/\s+/).filter(Boolean);
    marked.forEach((w, wi) => {
      tokens.push({
        text: w,
        markIdx: sp.markIdx,
        isMarkStart: wi === 0,
        isMarkEnd: wi === marked.length - 1,
      });
    });
    pos = sp.end;
  }
  if (pos < description.length) {
    const tail = description.slice(pos).trim().split(/\s+/).filter(Boolean);
    for (const w of tail) {
      tokens.push({ text: w, markIdx: -1, isMarkStart: false, isMarkEnd: false });
    }
  }
  return tokens;
}

interface WordBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function ReadSection() {
  const active = useKilnhouseStore((s) => s.active);
  const deferredActive = useDeferredValue(active);
  const beer = BEERS[deferredActive];

  const words = useMemo(
    () => tokenizeDescription(beer.description, beer.marks),
    [beer]
  );

  const backdropRef = useRef<HTMLDivElement>(null);
  const frontContentRef = useRef<HTMLDivElement>(null);
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const scanLineRef = useRef<HTMLDivElement>(null);
  const fuseFillRef = useRef<HTMLDivElement>(null);
  const odoRef = useRef<HTMLSpanElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);

  const [activeNoteIdx, setActiveNoteIdx] = useState(0);
  const boxesRef = useRef<WordBox[]>([]);

  // Measure word positions ONLY when layout or words change (never every frame)
  useEffect(() => {
    const measure = () => {
      boxesRef.current = wordRefs.current.map((el) => {
        if (!el) return { left: 0, top: 0, width: 0, height: 0 };
        return {
          left: el.offsetLeft,
          top: el.offsetTop,
          width: el.offsetWidth,
          height: el.offsetHeight,
        };
      });
    };

    document.fonts.ready.then(measure);
    const ro = new ResizeObserver(measure);
    if (paragraphRef.current) ro.observe(paragraphRef.current);
    return () => ro.disconnect();
  }, [words]);

  useEffect(() => {
    let lastNote = -1;

    return subscribeDirector(() => {
      const dark = RIG.progress.darkBackdrop;
      const read = RIG.progress.read;

      if (backdropRef.current) {
        backdropRef.current.style.opacity = dark.toFixed(3);
        backdropRef.current.style.visibility = dark > 0.01 ? "visible" : "hidden";
      }

      if (frontContentRef.current) {
        frontContentRef.current.style.opacity = dark.toFixed(3);
      }

      const r = Math.min(1, read / 0.9);
      const d = clamp01((r - 0.1) / 0.76) * words.length;

      if (iconRef.current) {
        iconRef.current.style.transform = `rotate(${r * 360}deg)`;
      }
      if (fuseFillRef.current) {
        fuseFillRef.current.style.width = `${clamp01((r - 0.1) / 0.76) * 100}%`;
      }
      if (odoRef.current) {
        const count = Math.min(words.length, Math.floor(d));
        odoRef.current.textContent = String(count).padStart(2, "0");
      }

      // Per-word light & mark progress
      const markBuckets: number[][] = [[], [], []];
      let curWordIdx = 0;

      for (let i = 0; i < words.length; i++) {
        const el = wordRefs.current[i];
        const lit = clamp01(d - i);
        const cur = Math.max(0, 1 - Math.abs(d - i - 0.5) * 0.9);
        if (d >= i && d < i + 1) curWordIdx = i;

        if (el) {
          el.style.setProperty("--lit", `${(lit * 100).toFixed(1)}%`);
          el.style.setProperty("--cur", cur.toFixed(2));
        }
        const mIdx = words[i].markIdx;
        if (mIdx >= 0) markBuckets[mIdx].push(lit);
      }

      // Update active brewer's note when light reaches 0.35 word into mark
      let newestNote = 0;
      for (let m = 0; m < 3; m++) {
        const arr = markBuckets[m];
        const avg = arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
        if (avg > 0.12) newestNote = m;
        const supEl = document.getElementById(`read-sup-${m}`);
        if (supEl) {
          supEl.style.opacity = avg > 0.85 ? "1" : "0.2";
        }
      }
      if (newestNote !== lastNote) {
        lastNote = newestNote;
        setActiveNoteIdx(newestNote);
      }

      // Scan line with comet head positioned on current word's line
      const box = boxesRef.current[Math.min(words.length - 1, curWordIdx)];
      if (scanLineRef.current && box && box.width > 0) {
        const fracInWord = clamp01(d - curWordIdx);
        const x = box.left + box.width * fracInWord;
        const y = box.top + box.height * 0.92;
        scanLineRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        scanLineRef.current.style.opacity = d > 0.05 && d < words.length ? "1" : "0";
      }
    });
  }, [words]);

  const activeMark = beer.marks[activeNoteIdx] ?? beer.marks[0];

  return (
    <>
      {/* Fixed near-black backdrop with warm orange spotlight & horizontal beam */}
      <div
        ref={backdropRef}
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 4,
          pointerEvents: "none",
          opacity: 0,
          visibility: "hidden",
          background: "#0a0705",
        }}
      >
        <div
          style={{
            position: "absolute",
            right: "4%",
            top: "50%",
            transform: "translateY(-50%)",
            width: "min(62vw, 760px)",
            height: "min(62vw, 760px)",
            borderRadius: "50%",
            background:
              "radial-gradient(circle, rgba(244, 134, 48, 0.36) 0%, rgba(190, 68, 16, 0.16) 44%, transparent 72%)",
          }}
        />
        {/* Horizontal light beam */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "52%",
            height: 2,
            background:
              "linear-gradient(90deg, transparent 0%, rgba(255,140,66,0.22) 35%, rgba(255,190,115,0.65) 72%, transparent 100%)",
            boxShadow: "0 0 28px 6px rgba(255, 128, 45, 0.28)",
          }}
        />
      </div>

      <Stage
        id="read"
        heightVh={320}
        front={
          <div
            ref={frontContentRef}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              padding: "88px clamp(18px, 4vw, 54px) 32px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              color: "#f2ece1",
              opacity: 0,
            }}
          >
            <div>
              <span
                className="section-tag"
                style={{ color: "rgba(242,236,225,0.6)", letterSpacing: "0.14em" }}
              >
                (02) READ THE CAN
              </span>
            </div>

            {/* Reading block on left (bottom over dark gradient on phone) */}
            <div
              className="kh-read-block"
              style={{
                width: "100%",
                marginBottom: "clamp(12px, 8vh, 72px)",
                background:
                  "linear-gradient(180deg, transparent 0%, rgba(10,7,5,0.85) 35%)",
                padding: "12px 0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 8,
                  color: "#f59e42",
                }}
              >
                <svg
                  ref={iconRef}
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
                <span
                  style={{
                    fontFamily: "var(--font-serif)",
                    fontStyle: "italic",
                    fontSize: "clamp(16px, 1.8vw, 22px)",
                  }}
                >
                  turn it around —
                </span>
              </div>

              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  color: "rgba(242,236,225,0.52)",
                  marginBottom: 18,
                  textTransform: "uppercase",
                }}
              >
                BACK OF THE {beer.name.toUpperCase()} CAN — {beer.style.toUpperCase()} —{" "}
                {beer.abv.toFixed(1)}% ABV
              </div>

              {/* Word-by-word read paragraph */}
              <div style={{ position: "relative" }}>
                <p
                  ref={paragraphRef}
                  style={{
                    margin: 0,
                    fontFamily: "var(--font-serif)",
                    fontSize: "clamp(20px, 2.5vw, 33px)",
                    lineHeight: 1.38,
                    position: "relative",
                  }}
                >
                  {words.map((tok, i) => {
                    const isFirstMark = tok.markIdx === 0;
                    const isSecondMark = tok.markIdx === 1;
                    const isThirdMark = tok.markIdx === 2;

                    return (
                      <React.Fragment key={`${beer.id}-${i}`}>
                        <span
                          ref={(el) => {
                            wordRefs.current[i] = el;
                          }}
                          style={{
                            position: "relative",
                            display: "inline-block",
                            marginRight: "0.24em",
                            fontFamily: isFirstMark
                              ? "var(--font-label-display)"
                              : "var(--font-serif)",
                            fontStyle: isSecondMark ? "italic" : "normal",
                            fontWeight: isFirstMark ? 800 : 500,
                            textTransform: isFirstMark ? "uppercase" : "none",
                            padding: isFirstMark ? "0 5px" : undefined,
                            backgroundColor: isFirstMark
                              ? "rgba(255, 130, 38, calc(0.18 + var(--cur, 0) * 0.72))"
                              : "transparent",
                            borderBottom: isSecondMark
                              ? "2.5px solid #ff943b"
                              : undefined,
                            border: isThirdMark
                              ? "1.5px solid rgba(255, 148, 59, 0.75)"
                              : undefined,
                            borderRadius: isThirdMark ? 999 : isFirstMark ? 3 : 0,
                            paddingLeft: isThirdMark ? 8 : isFirstMark ? 5 : 0,
                            paddingRight: isThirdMark ? 8 : isFirstMark ? 5 : 0,
                            color: "transparent",
                            WebkitTextStroke: "0.8px rgba(255,255,255,0.22)",
                            backgroundImage:
                              "linear-gradient(90deg, #fff6e8 var(--lit, 0%), rgba(255,255,255,0.12) var(--lit, 0%))",
                            WebkitBackgroundClip: "text",
                            backgroundClip: "text",
                            textShadow:
                              "0 0 calc(var(--cur, 0) * 16px) rgba(255, 130, 40, 0.75)",
                          }}
                        >
                          {tok.text}
                        </span>
                        {tok.isMarkEnd && (
                          <sup
                            id={`read-sup-${tok.markIdx}`}
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              color: "#ff9b42",
                              marginRight: "0.35em",
                              opacity: 0.2,
                              transition: "opacity 0.25s ease",
                            }}
                          >
                            0{tok.markIdx + 1}
                          </sup>
                        )}
                      </React.Fragment>
                    );
                  })}
                </p>

                {/* Scan line comet dot */}
                <div
                  ref={scanLineRef}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: 8,
                    height: 8,
                    marginLeft: -4,
                    marginTop: -4,
                    borderRadius: "50%",
                    background: "#fff5d6",
                    boxShadow: "0 0 14px 4px #ff8a29",
                    pointerEvents: "none",
                    opacity: 0,
                  }}
                />
              </div>

              {/* Fuse progress bar */}
              <div
                style={{
                  marginTop: 22,
                  height: 1.5,
                  width: "100%",
                  background: "rgba(255,255,255,0.16)",
                  position: "relative",
                }}
              >
                <div
                  ref={fuseFillRef}
                  style={{
                    height: "100%",
                    width: "0%",
                    background: "linear-gradient(90deg, #ff7a29, #ffd089)",
                    position: "relative",
                  }}
                >
                  <span
                    style={{
                      position: "absolute",
                      right: -4,
                      top: -3.5,
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: "#ffe1a6",
                      boxShadow: "0 0 12px 3px #ff8a29",
                    }}
                  />
                </div>
              </div>

              {/* Bottom row: Odometer + Brewer's note */}
              <div
                style={{
                  marginTop: 18,
                  display: "flex",
                  alignItems: "center",
                  gap: 24,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    ref={odoRef}
                    style={{
                      fontFamily: "var(--font-display)",
                      fontWeight: 900,
                      fontSize: "clamp(32px, 4vw, 44px)",
                      lineHeight: 1,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    00
                  </span>
                  <div
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: "0.1em",
                      color: "rgba(242,236,225,0.58)",
                      lineHeight: 1.3,
                    }}
                  >
                    <div>/ {words.length}</div>
                    <div>WORDS READ</div>
                  </div>
                </div>

                <div
                  style={{
                    borderLeft: "1px solid rgba(255,255,255,0.15)",
                    paddingLeft: 18,
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 10,
                    maxWidth: 320,
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      border: "1px solid rgba(255,155,66,0.55)",
                      color: "#ff9b42",
                      fontSize: 10,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    0{activeNoteIdx + 1}
                  </span>
                  <div>
                    <div
                      style={{
                        fontFamily: "var(--font-serif)",
                        fontStyle: "italic",
                        fontSize: 15,
                        color: "#ffbe7a",
                      }}
                    >
                      {activeMark.noteTitle}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "rgba(242,236,225,0.72)",
                        marginTop: 2,
                      }}
                    >
                      {activeMark.noteText}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div />
          </div>
        }
      />
    </>
  );
}

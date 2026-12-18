"use client";

import React from "react";
import { useKilnhouseStore } from "@/store/useKilnhouseStore";

export function Toast() {
  const toast = useKilnhouseStore((s) => s.toast);

  return (
    <div
      aria-live="polite"
      style={{
        position: "fixed",
        top: 80,
        left: "50%",
        transform: toast
          ? "translate3d(-50%, 0, 0)"
          : "translate3d(-50%, -14px, 0)",
        opacity: toast ? 1 : 0,
        pointerEvents: "none",
        zIndex: 85,
        background: "var(--ink)",
        color: "var(--paper)",
        padding: "10px 18px",
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 600,
        display: "inline-flex",
        alignItems: "center",
        gap: 10,
        boxShadow: "0 12px 28px rgba(0,0,0,0.22)",
        maxWidth: "calc(100vw - 32px)",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        transition: "opacity 0.28s ease, transform 0.35s var(--ease-out-strong)",
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: "var(--accent)",
          flexShrink: 0,
        }}
      />
      <span>{toast?.text ?? ""}</span>
    </div>
  );
}

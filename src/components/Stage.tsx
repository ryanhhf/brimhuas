"use client";

import React from "react";

interface StageProps {
  id: string;
  heightVh: number;
  className?: string;
  back?: React.ReactNode;
  front?: React.ReactNode;
}

export function Stage({ id, heightVh, className = "", back, front }: StageProps) {
  return (
    <section
      id={id}
      className={`stage-section ${className}`}
      style={{ height: `${heightVh}vh` }}
    >
      <div className="stage-back">{back}</div>
      <div className="stage-front">{front}</div>
    </section>
  );
}

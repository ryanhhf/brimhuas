"use client";

import React, { useEffect } from "react";
import dynamic from "next/dynamic";
import { initRootAccentSubscription } from "@/store/useKilnhouseStore";
import { initSmoothScroll } from "@/lib/scroll";
import { buildDirector, refreshDirector } from "@/lib/director";
import { PreloaderGate } from "@/components/PreloaderGate";
import { NavBar } from "@/components/NavBar";
import { Toast } from "@/components/Toast";
import { HeroSection } from "@/components/HeroSection";
import { DiveSection } from "@/components/DiveSection";
import { ReadSection } from "@/components/ReadSection";
import { FlavourSection } from "@/components/FlavourSection";
import { ChillSection } from "@/components/ChillSection";
import { PourSection } from "@/components/PourSection";
import { RangeSection } from "@/components/RangeSection";
import { SixPackSection } from "@/components/SixPackSection";
import { FooterSection } from "@/components/FooterSection";

const SceneCanvas = dynamic(
  () => import("@/components/SceneCanvas").then((m) => m.SceneCanvas),
  { ssr: false }
);

export default function HomePage() {
  useEffect(() => {
    const unsubAccent = initRootAccentSubscription();
    const destroyScroll = initSmoothScroll(refreshDirector);

    document.fonts.ready.then(() => {
      buildDirector();
    });
    const fallbackTimer = setTimeout(buildDirector, 650);

    return () => {
      clearTimeout(fallbackTimer);
      unsubAccent();
      destroyScroll();
    };
  }, []);

  return (
    <>
      <div id="vh-probe" aria-hidden="true" />
      <PreloaderGate />
      <NavBar />
      <Toast />
      <SceneCanvas />

      <main>
        <HeroSection />
        <DiveSection />
        <ReadSection />
        <FlavourSection />
        <ChillSection />
        <PourSection />
        <RangeSection />
        <SixPackSection />
      </main>

      <FooterSection />
      <div className="film-grain" aria-hidden="true" />
    </>
  );
}

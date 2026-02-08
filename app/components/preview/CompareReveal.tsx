"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type CompareRevealProps = {
  originalSrc: string;
  outputSrc: string;
  alt?: string;
  durationMs?: number;
};

function usePrefersReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(mediaQuery.matches);

    apply();
    mediaQuery.addEventListener("change", apply);
    return () => mediaQuery.removeEventListener("change", apply);
  }, []);

  return reducedMotion;
}

export function CompareReveal({
  originalSrc,
  outputSrc,
  alt = "Background removal comparison",
  durationMs = 1200
}: CompareRevealProps) {
  const reducedMotion = usePrefersReducedMotion();
  const rafRef = useRef<number | null>(null);
  const [revealPercent, setRevealPercent] = useState(reducedMotion ? 100 : 0);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (reducedMotion) {
      setRevealPercent(100);
      return;
    }

    const startedAt = performance.now();
    setRevealPercent(0);

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const progress = Math.min(elapsed / durationMs, 1);
      setRevealPercent(Math.round(progress * 100));

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [durationMs, outputSrc, reducedMotion]);

  const overlayClipPath = useMemo(
    () => `inset(0 0 0 ${Math.max(0, 100 - revealPercent)}%)`,
    [revealPercent]
  );

  return (
    <div className="stack">
      <div className="compare">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="compare__base" src={originalSrc} alt={alt} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="compare__overlay"
          src={outputSrc}
          alt={alt}
          style={{
            clipPath: overlayClipPath
          }}
        />
        <div className="compare__line" style={{ left: `${Math.max(0, 100 - revealPercent)}%` }} />
      </div>

      <div className="stack" style={{ gap: "0.35rem" }}>
        <label htmlFor="compare-slider" className="muted">
          Compare scrub
        </label>
        <input
          id="compare-slider"
          type="range"
          min={0}
          max={100}
          value={revealPercent}
          onChange={(event) => setRevealPercent(Number(event.target.value))}
        />
      </div>
    </div>
  );
}

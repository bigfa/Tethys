"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type CompareRevealProps = {
  originalSrc: string;
  outputSrc?: string | null;
  isProcessing?: boolean;
  alt?: string;
  durationMs?: number;
  processingCycleMs?: number;
  onStageActivate?: () => void;
  stageAriaLabel?: string;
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
  isProcessing = false,
  alt = "Background removal comparison",
  durationMs = 1200,
  processingCycleMs = 1800,
  onStageActivate,
  stageAriaLabel = "Select an image"
}: CompareRevealProps) {
  const reducedMotion = usePrefersReducedMotion();
  const rafRef = useRef<number | null>(null);
  const hasOutput = Boolean(outputSrc);
  const [revealPercent, setRevealPercent] = useState(reducedMotion ? 100 : 0);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (isProcessing && !hasOutput) {
      if (reducedMotion) {
        setRevealPercent(55);
        return;
      }

      const startedAt = performance.now();
      const cycle = Math.max(processingCycleMs, 600);

      const tick = (now: number) => {
        const elapsed = now - startedAt;
        const progress = (elapsed % cycle) / cycle;
        setRevealPercent(Math.round(progress * 100));
        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
      return () => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
      };
    }

    if (!hasOutput) {
      setRevealPercent(0);
      return;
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
  }, [durationMs, hasOutput, isProcessing, outputSrc, processingCycleMs, reducedMotion]);

  const overlayClipPath = useMemo(
    () => `inset(0 0 0 ${Math.max(0, 100 - revealPercent)}%)`,
    [revealPercent]
  );
  const showProcessingOverlay = isProcessing && !hasOutput;
  const showRevealLine = hasOutput || showProcessingOverlay;

  const isClickable = typeof onStageActivate === "function";

  return (
    <div className="stack">
      <div
        className={`compare ${isClickable ? "compare--clickable" : ""}`}
        role={isClickable ? "button" : undefined}
        tabIndex={isClickable ? 0 : undefined}
        aria-label={isClickable ? stageAriaLabel : undefined}
        onClick={isClickable ? onStageActivate : undefined}
        onKeyDown={
          isClickable
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onStageActivate();
                }
              }
            : undefined
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="compare__base" src={originalSrc} alt={alt} />
        {hasOutput ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="compare__overlay"
            src={outputSrc ?? ""}
            alt={alt}
            style={{
              clipPath: overlayClipPath
            }}
          />
        ) : showProcessingOverlay ? (
          <div className="compare__processing-overlay" style={{ clipPath: overlayClipPath }} />
        ) : null}
        {showRevealLine ? (
          <div className="compare__line" style={{ left: `${Math.max(0, 100 - revealPercent)}%` }} />
        ) : null}
        {isProcessing && !hasOutput ? <div className="compare__badge">Processing...</div> : null}
      </div>

      {hasOutput ? (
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
      ) : null}
    </div>
  );
}

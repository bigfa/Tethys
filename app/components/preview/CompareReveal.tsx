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

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function CompareReveal({
  originalSrc,
  outputSrc,
  isProcessing = false,
  alt = "Background removal comparison",
  durationMs = 1000,
  processingCycleMs = 1800,
  onStageActivate,
  stageAriaLabel = "Select an image"
}: CompareRevealProps) {
  const reducedMotion = usePrefersReducedMotion();
  const hasOutput = Boolean(outputSrc);
  const rafRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [splitPercent, setSplitPercent] = useState(100);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (isDragging) {
      return;
    }

    if (isProcessing && !hasOutput) {
      if (reducedMotion) {
        setSplitPercent(56);
        return;
      }

      const startedAt = performance.now();
      const cycle = Math.max(processingCycleMs, 800);

      const tick = (now: number) => {
        const elapsed = now - startedAt;
        const phase = (elapsed % cycle) / cycle;
        const nextSplit = 100 - phase * 100;
        setSplitPercent(clamp(nextSplit, 0, 100));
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
      setSplitPercent(100);
      return;
    }

    if (reducedMotion) {
      setSplitPercent(50);
      return;
    }

    const startedAt = performance.now();
    setSplitPercent(100);

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const progress = clamp(elapsed / Math.max(durationMs, 300), 0, 1);
      const value = 100 - progress * 50;
      setSplitPercent(clamp(value, 0, 100));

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
  }, [durationMs, hasOutput, isDragging, isProcessing, processingCycleMs, reducedMotion]);

  const overlayClipPath = useMemo(
    () => `inset(0 ${Math.max(0, 100 - splitPercent)}% 0 0)`,
    [splitPercent]
  );

  const processingClipPath = useMemo(
    () => `inset(0 0 0 ${Math.max(0, splitPercent)}%)`,
    [splitPercent]
  );

  const showProcessingOverlay = isProcessing && !hasOutput;
  const showRevealLine = hasOutput || showProcessingOverlay;
  const isClickable = typeof onStageActivate === "function" && !hasOutput;

  const updateSplitFromPointer = (clientX: number) => {
    const node = containerRef.current;
    if (!node) {
      return;
    }

    const rect = node.getBoundingClientRect();
    if (!rect.width) {
      return;
    }

    const relative = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(clamp(relative, 0, 100));
  };

  const onPointerDown: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (!hasOutput || event.button !== 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    isDraggingRef.current = true;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateSplitFromPointer(event.clientX);
  };

  const onPointerMove: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (!hasOutput || !isDraggingRef.current) {
      return;
    }

    event.preventDefault();
    updateSplitFromPointer(event.clientX);
  };

  const stopDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) {
      return;
    }

    event.preventDefault();
    isDraggingRef.current = false;
    setIsDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`compare ${isClickable ? "compare--clickable" : ""} ${hasOutput ? "compare--draggable" : ""}`}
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
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDrag}
      onPointerCancel={stopDrag}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="compare__base" src={hasOutput ? outputSrc ?? "" : originalSrc} alt={alt} />

      {hasOutput ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="compare__overlay"
          src={originalSrc}
          alt={alt}
          style={{
            clipPath: overlayClipPath
          }}
        />
      ) : showProcessingOverlay ? (
        <div className="compare__processing-overlay" style={{ clipPath: processingClipPath }} />
      ) : null}

      {showRevealLine ? (
        <div className="compare__line" style={{ left: `${splitPercent}%` }}>
          {hasOutput ? (
            <span className="compare__handle" aria-hidden="true">
              <svg viewBox="0 0 20 20" width="16" height="16">
                <path d="M7 6h2v8H7V6Zm4 0h2v8h-2V6Z" fill="currentColor" />
              </svg>
            </span>
          ) : null}
        </div>
      ) : null}

      {isProcessing && !hasOutput ? <div className="compare__badge">Processing...</div> : null}
    </div>
  );
}

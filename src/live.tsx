// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { cn, decimalsOf, formatNumber, linePath, tween } from "./logic";
import { MOTION_MS } from "./tokens";

const calm = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that glides to its new value instead of jumping. Screen readers get the real value at once. */
export function LiveNumber({ value, decimals = decimalsOf(value), unit, className }: { value: number; decimals?: number; unit?: string; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (calm()) {
      from.current = value;
      setShown(value);
      return;
    }
    let frame = 0;
    const began = performance.now();
    const step = (now: number) => {
      const progress = (now - began) / MOTION_MS;
      const current = tween(start, value, progress);
      from.current = current;
      setShown(current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const tail = unit ? ` ${unit}` : "";
  return (
    <span className={cn("tabular-nums", className)}>
      <span aria-hidden>{formatNumber(shown, decimals)}{tail}</span>
      <span className="sr-only">{formatNumber(value, decimals)}{tail}</span>
    </span>
  );
}

/** A small line of recent values. When a new one arrives, the line slides left by one step to make room. */
export function LiveLine({ points, label, width = 240, height = 56, className }: { points: readonly number[]; label: string; width?: number; height?: number; className?: string }) {
  const step = points.length > 1 ? width / (points.length - 1) : width;
  // Changes whenever the newest value does, which restarts the slide.
  const beat = useRef(0);
  const last = useRef(points);
  if (last.current !== points) {
    last.current = points;
    beat.current++;
  }
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={cn("max-w-full overflow-hidden text-primary", className)}>
      <g key={beat.current} className={beat.current ? "ui-slide-in" : undefined} style={{ ["--ui-step" as string]: `${step}px` }}>
        <path d={linePath(points, step, height)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

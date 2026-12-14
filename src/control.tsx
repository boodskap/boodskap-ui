// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { cn, formatNumber } from "./logic";
import { useUiWords } from "./words";

/**
 * A switch a person presses to turn something on or off. `on` is what the Thing last reported (null: it
 * has not said); pressing asks for the other. It is a real button with the switch role, large enough for
 * a thumb, and it always says "On" or "Off" in words beside the knob.
 */
export function Switch({ on, label, onChange, disabled = false, className }: { on: boolean | null; label: string; onChange(next: boolean): void; disabled?: boolean; className?: string }) {
  const t = useUiWords();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on === true}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(on !== true)}
      className={cn(
        "inline-flex min-h-11 items-center gap-3 rounded-md text-3xl font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring disabled:text-muted-foreground",
        className,
      )}
    >
      <span aria-hidden className={cn("flex h-9 w-16 shrink-0 items-center rounded-full border-2 p-0.5", on ? "justify-end border-primary bg-primary" : "justify-start border-input")}>
        <span className={cn("h-7 w-7 rounded-full", on ? "bg-primary-foreground" : "bg-input")} />
      </span>
      {on === null ? t("Off") : on ? t("On") : t("Off")}
    </button>
  );
}

/**
 * A number between a low and a high end, set by dragging or with the arrow keys. The number is written
 * out above the track while it moves; `onChange` is called once, when the person lets go.
 */
export function Slider({ value, low = 0, high = 100, step = 1, unit, label, onChange, disabled = false, className }: {
  value: number | null; low?: number; high?: number; step?: number; unit?: string; label: string; onChange(next: number): void; disabled?: boolean; className?: string;
}) {
  const t = useUiWords();
  const [held, setHeld] = useState<number | null>(null);
  // What the Thing reports wins again once the person has let go and it has caught up.
  useEffect(() => {
    setHeld(null);
    sent.current = null;
  }, [value]);
  const shown = held ?? value ?? low;
  const tail = unit ? ` ${unit}` : "";
  // Letting go is heard more than one way (pointer, key, leaving the field): the number is sent once.
  const sent = useRef<number | null>(null);
  const letGo = () => {
    if (held === null || held === value || held === sent.current) return;
    sent.current = held;
    onChange(held);
  };
  return (
    <div className={cn("grid gap-1", className)}>
      <p className={cn("text-3xl font-semibold tabular-nums", disabled || (held === null && value === null) ? "text-muted-foreground" : "text-foreground")}>
        {held === null && value === null ? t("Not set yet") : `${formatNumber(shown)}${tail}`}
      </p>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={`${formatNumber(shown)}${tail}`}
        min={low}
        max={high}
        step={step}
        value={shown}
        disabled={disabled}
        onChange={(event) => setHeld(Number(event.target.value))}
        onPointerUp={letGo}
        onKeyUp={letGo}
        onBlur={letGo}
        className="h-11 w-full cursor-pointer accent-primary disabled:cursor-default"
      />
      <p className="flex justify-between text-sm tabular-nums text-muted-foreground">
        <span>{formatNumber(low)}</span>
        <span>{formatNumber(high)}</span>
      </p>
    </div>
  );
}

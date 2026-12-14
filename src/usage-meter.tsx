// SPDX-License-Identifier: Apache-2.0
"use client";

import { cn, formatNumber, meter, type MeterState } from "./logic";
import { useUiWords } from "./words";

const fills: Record<MeterState, string> = { ok: "bg-primary", near: "bg-warning", over: "bg-danger" };

/** How much of a limit is used. The state is told in words, never by colour alone. */
export function UsageMeter({ label, used, limit, unit = "", className }: { label: string; used: number; limit: number; unit?: string; className?: string }) {
  const t = useUiWords();
  const { percent, state } = meter(used, limit);
  const amount = t("{value} of {limit}", { value: formatNumber(used), limit: `${formatNumber(limit)}${unit ? ` ${unit}` : ""}` });
  const words = state === "near" ? t("Almost used up") : state === "over" ? t("Limit reached") : "";
  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-muted-foreground tabular-nums">{amount}</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(Math.max(used, 0), limit)}
        aria-valuetext={words ? `${amount}. ${words}.` : amount}
        className="h-2.5 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full transition-[width] duration-500", fills[state])} style={{ width: `${percent}%` }} />
      </div>
      {words && <p className={cn("text-sm font-medium", state === "over" ? "text-danger" : "text-warning")}>{words}</p>}
    </div>
  );
}

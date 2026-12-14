// SPDX-License-Identifier: Apache-2.0
"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { LiveNumber } from "./live";
import { axisTime, barShapes, cellsMoved, cn, formatNumber, gaugeArc, gaugeShare, heatLevel, heatWeek, timePath } from "./logic";
import { useUiWords } from "./words";

/** A number between a low and a high end, as a half circle that fills. The number itself is always written out. */
export function Gauge({ value, low = 0, high = 100, unit, label, stale = false, className }: { value: number | null; low?: number; high?: number; unit?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const size = 160;
  const stroke = 14;
  const share = value === null ? 0 : gaugeShare(value, low, high);
  const tail = unit ? ` ${unit}` : "";
  return (
    <figure className={cn("grid justify-items-center gap-1", className)}>
      <div className="relative w-full max-w-[14rem]">
        <svg role="img" aria-label={value === null ? t("{label}: no value yet", { label }) : t("{label}: {value}, between {low} and {high}", { label, value: `${formatNumber(value)}${tail}`, low: formatNumber(low), high: formatNumber(high) })} viewBox={`0 0 ${size} ${size / 2 + stroke / 2}`} className="w-full">
          <path d={gaugeArc(1, size, stroke)} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" className="text-muted" />
          {value !== null && share > 0 && <path d={gaugeArc(share, size, stroke)} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" className={stale ? "text-muted-foreground" : "text-primary"} />}
        </svg>
        <p className={cn("absolute inset-x-0 bottom-0 text-center text-3xl font-semibold", stale ? "text-muted-foreground" : "text-foreground")}>
          {value === null ? <span className="text-xl text-muted-foreground">{t("No value yet")}</span> : <LiveNumber value={value} unit={unit} />}
        </p>
      </div>
      <figcaption className="flex w-full max-w-[14rem] justify-between text-sm tabular-nums text-muted-foreground">
        <span>{formatNumber(low)}</span>
        <span>{formatNumber(high)}</span>
      </figcaption>
    </figure>
  );
}

/** One bar for each hour or day. Under it: where the bars start and end, and the tallest, in words. */
export function Bars({ bars, label, unit, stale = false, className }: { bars: readonly { name: string; value: number | null }[]; label: string; unit?: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const width = 320;
  const height = 96;
  const known = bars.filter((b): b is { name: string; value: number } => b.value !== null);
  if (known.length === 0) return <p className={cn("text-muted-foreground", className)}>{t("Nothing to show for this time yet.")}</p>;
  const top = known.reduce((a, b) => (b.value > a.value ? b : a));
  const tail = unit ? ` ${unit}` : "";
  const shapes = barShapes(bars.map((b) => b.value), width, height);
  return (
    <figure className={cn("grid min-h-0 gap-1", className)}>
      <svg role="img" aria-label={t("{label}: {n} bars, the highest {value} at {name}", { label, n: known.length, value: `${formatNumber(top.value)}${tail}`, name: top.name })} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("h-24 w-full", stale ? "text-muted-foreground" : "text-primary")}>
        {shapes.map((s, i) => s.w > 0 && <rect key={i} x={s.x.toFixed(1)} y={s.y.toFixed(1)} width={s.w.toFixed(1)} height={s.h.toFixed(1)} rx={1} fill="currentColor"><title>{`${bars[i]!.name}: ${formatNumber(bars[i]!.value!)}${tail}`}</title></rect>)}
      </svg>
      <figcaption className="flex justify-between gap-2 text-sm text-muted-foreground">
        <span>{bars[0]!.name}</span>
        <span>{t("Highest {value}", { value: `${formatNumber(top.value)}${tail}` })}</span>
        <span>{bars[bars.length - 1]!.name}</span>
      </figcaption>
    </figure>
  );
}

/** How strongly each of the five steps is drawn. The weakest is still seen on a card. */
const HEAT = [0.2, 0.4, 0.6, 0.8, 1] as const;
const hourText = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

/**
 * A week of a number, hour by hour: a row for each day, a column for each hour, stronger where it is
 * higher. An hour with nothing is an empty outline. The lowest and highest are written out, so nothing
 * is told by colour alone.
 */
export function Heatmap({ points, to, label, unit, stale = false, className }: { points: readonly { at: number; value: number }[]; to: number; label: string; unit?: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const week = heatWeek(points, to, t);
  if (week.count === 0 || !week.top) return <p className={cn("text-muted-foreground", className)}>{t("Nothing arrived in these 7 days.")}</p>;
  const tail = unit ? ` ${unit}` : "";
  const [cell, gap] = [10, 2];
  const [width, height] = [24 * (cell + gap) - gap, 7 * (cell + gap) - gap];
  return (
    <figure className={cn("grid min-h-0 gap-1", className)}>
      <div className="flex min-h-0 gap-2">
        <div aria-hidden className="grid grid-rows-7 text-sm leading-none text-muted-foreground">
          {week.days.map((day, i) => <span key={i} className="content-center">{day.name}</span>)}
        </div>
        <svg
          role="img"
          aria-label={t("{label}, the last 7 days by hour: highest {high} on {day} at {hour}, lowest {low}", { label, high: `${formatNumber(week.top.value)}${tail}`, day: week.top.day, hour: hourText(week.top.hour), low: `${formatNumber(week.low)}${tail}` })}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className={cn("h-40 min-w-0 flex-1", stale ? "text-muted-foreground" : "text-primary")}
        >
          {week.days.map((day, row) =>
            day.hours.map((value, hour) =>
              value === null ? (
                <rect key={`${row}-${hour}`} x={hour * (cell + gap) + 0.5} y={row * (cell + gap) + 0.5} width={cell - 1} height={cell - 1} rx={1.5} className="fill-none stroke-input" vectorEffect="non-scaling-stroke" />
              ) : (
                <rect key={`${row}-${hour}`} x={hour * (cell + gap)} y={row * (cell + gap)} width={cell} height={cell} rx={1.5} fill="currentColor" fillOpacity={HEAT[heatLevel(value, week.low, week.high) - 1]}>
                  <title>{`${day.name} ${hourText(hour)}: ${formatNumber(value)}${tail}`}</title>
                </rect>
              ),
            ),
          )}
        </svg>
      </div>
      <figcaption className="flex items-center justify-between gap-2 pl-10 text-sm text-muted-foreground">
        <span>00:00</span>
        <span className="flex items-center gap-1.5">
          {formatNumber(week.low)}{tail}
          <svg aria-hidden viewBox="0 0 68 12" className={cn("h-3 w-[4.25rem]", stale ? "text-muted-foreground" : "text-primary")}>
            {HEAT.map((strength, i) => <path key={strength} d={`M${i * 14} 0h12v12h-12z`} fill="currentColor" fillOpacity={strength} />)}
          </svg>
          {formatNumber(week.high)}{tail}
        </span>
        <span>23:00</span>
      </figcaption>
    </figure>
  );
}

/** A number over a stretch of time, with its lowest and highest written beside it and the times under it. */
export function HistoryLine({ points, from, to, label, unit, stale = false, className }: { points: readonly { at: number; value: number; min?: number; max?: number }[]; from: number; to: number; label: string; unit?: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const width = 320;
  const height = 96;
  if (points.length === 0) return <p className={cn("text-muted-foreground", className)}>{t("Nothing arrived in this time.")}</p>;
  const { line, band, low, high } = timePath(points, from, to, width, height);
  const tail = unit ? ` ${unit}` : "";
  return (
    <figure className={cn("grid min-h-0 gap-1", className)}>
      <div className="flex gap-2">
        <div className="flex flex-col justify-between text-right text-sm tabular-nums text-muted-foreground">
          <span>{formatNumber(high)}{tail}</span>
          <span>{formatNumber(low)}{tail}</span>
        </div>
        <svg role="img" aria-label={t("{label}: from {low} to {high}", { label, low: `${formatNumber(low)}${tail}`, high: `${formatNumber(high)}${tail}` })} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("h-24 min-w-0 flex-1", stale ? "text-muted-foreground" : "text-primary")}>
          {band && <path d={band} fill="currentColor" opacity={0.18} />}
          {points.length === 1
            ? <circle cx={Number(line.slice(1).split(" ")[0])} cy={height / 2} r={3} fill="currentColor" />
            : <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        </svg>
      </div>
      <figcaption className="flex justify-between pl-10 text-sm text-muted-foreground">
        <span>{axisTime(from, to - from, t)}</span>
        <span>{axisTime(to, to - from, t)}</span>
      </figcaption>
    </figure>
  );
}

/** Names and their newest values, one under the other. */
export function ValueTable({ rows, stale = false, empty, className }: { rows: readonly { name: string; value: string }[]; stale?: boolean; empty?: string; className?: string }) {
  const t = useUiWords();
  if (rows.length === 0) return <p className={cn("text-muted-foreground", className)}>{empty ?? t("Nothing yet")}</p>;
  return (
    <dl className={cn("grid grid-cols-[1fr_auto] gap-x-4 overflow-y-auto", className)}>
      {rows.map((row) => (
        <div key={row.name} className="col-span-2 grid grid-cols-subgrid border-b border-border py-1.5 last:border-b-0">
          <dt className="min-w-0 truncate text-muted-foreground">{row.name}</dt>
          <dd className={cn("text-right font-semibold tabular-nums", stale ? "text-muted-foreground" : "text-foreground")}>{row.value === "" ? "…" : row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type GridItem = { id: string; x: number; y: number; w: number; h: number };
const COLUMNS = 12;
const GAP = 12;

/**
 * Blocks on a grid twelve columns wide. Looking: each block sits where it was put (one under the other
 * on a narrow screen). `editing`: each block gets a handle to move it and one to size it, by dragging or
 * with the arrow keys, and a place for more buttons. The grid only says where a block was carried
 * (`onMove`, `onSize`); the caller decides what makes way.
 */
export function BoardGrid<T extends GridItem>({
  items, editing = false, rowHeight = 88, nameOf, onMove, onSize, tools, children, className,
}: {
  items: readonly T[];
  editing?: boolean;
  rowHeight?: number;
  /** What a block is called, for the handles' labels. */
  nameOf?(item: T): string;
  onMove?(id: string, x: number, y: number): void;
  onSize?(id: string, w: number, h: number): void;
  /** More buttons for a block while editing (change, remove). */
  tools?(item: T): ReactNode;
  children(item: T): ReactNode;
  className?: string;
}) {
  const t = useUiWords();
  const grid = useRef<HTMLUListElement>(null);
  const held = useRef<{ id: string; what: "move" | "size"; px: number; py: number; from: GridItem } | null>(null);

  const start = (item: T, what: "move" | "size") => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current = { id: item.id, what, px: event.clientX, py: event.clientY, from: { id: item.id, x: item.x, y: item.y, w: item.w, h: item.h } };
  };
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    const now = held.current;
    if (!now || !grid.current) return;
    const { dx, dy } = cellsMoved(event.clientX - now.px, event.clientY - now.py, grid.current.getBoundingClientRect().width, COLUMNS, rowHeight, GAP);
    if (now.what === "move") onMove?.(now.id, now.from.x + dx, now.from.y + dy);
    else onSize?.(now.id, now.from.w + dx, now.from.h + dy);
  };
  const stop = () => {
    held.current = null;
  };
  const keys = (item: T, what: "move" | "size") => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    if (what === "size" || event.shiftKey) onSize?.(item.id, item.w + step[0]!, item.h + step[1]!);
    else onMove?.(item.id, item.x + step[0]!, item.y + step[1]!);
  };
  const handle = "flex min-h-11 min-w-11 touch-none items-center justify-center rounded-md border border-input bg-background text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  const size = (item: T) => (
    <button type="button" className={cn(handle, "cursor-nwse-resize")} aria-label={nameOf ? t("Change the size of {name}. Arrow keys make it wider or taller.", { name: nameOf(item) }) : t("Change the size of this block. Arrow keys make it wider or taller.")} onPointerDown={start(item, "size")} onPointerMove={drag} onPointerUp={stop} onPointerCancel={stop} onKeyDown={keys(item, "size")}>
      <span aria-hidden>⤡</span>
    </button>
  );
  // Narrow screens stack the blocks in reading order; the grid starts at the `sm` width. While editing it is always a grid.
  const ordered = editing ? items : [...items].sort((a, b) => a.y - b.y || a.x - b.x);
  return (
    <ul
      ref={grid}
      data-editing={editing || undefined}
      className={cn(editing ? "grid" : "flex flex-col sm:grid", "grid-cols-12", editing && "rounded-lg bg-muted/40 outline-2 outline-offset-4 outline-dashed outline-border", className)}
      style={{ gap: GAP, gridAutoRows: rowHeight }}
    >
      {ordered.map((item) => {
        const moves = nameOf ? t("Move {name}. Arrow keys move it. With Shift they change its size.", { name: nameOf(item) }) : t("Move this block. Arrow keys move it. With Shift they change its size.");
        return (
          <li
            key={item.id}
            data-block={item.id}
            data-place={`${item.x},${item.y},${item.w},${item.h}`}
            className={cn("relative flex min-w-0 flex-col", editing && "rounded-lg bg-background outline-1 outline-border")}
            style={{ gridColumn: `${item.x + 1} / span ${item.w}`, gridRow: `${item.y + 1} / span ${item.h}`, minHeight: item.h * rowHeight + (item.h - 1) * GAP }}
          >
            {/* The handles have a row of their own, so they never cover what the block shows. */}
            {editing && (
              <div className="flex items-center justify-between gap-2 p-1">
                <button type="button" className={cn(handle, "cursor-grab px-3 active:cursor-grabbing")} aria-label={moves} onPointerDown={start(item, "move")} onPointerMove={drag} onPointerUp={stop} onPointerCancel={stop} onKeyDown={keys(item, "move")}>
                  <span aria-hidden>✥</span><span className="ml-2 text-sm font-medium">{t("Move")}</span>
                </button>
                <span className="flex gap-2">
                  {tools?.(item)}
                  {/* A block one row tall has no room for a corner: its size button sits with the others. */}
                  {item.h === 1 && size(item)}
                </span>
              </div>
            )}
            <div className={cn("flex min-h-0 flex-1 flex-col overflow-hidden", editing && "pointer-events-none select-none px-1 pb-1")}>{children(item)}</div>
            {editing && item.h > 1 && <span className="absolute bottom-1 right-1">{size(item)}</span>}
          </li>
        );
      })}
    </ul>
  );
}

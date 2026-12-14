// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState } from "react";
import { LiveNumber } from "./live";
import {
  agoText, axisTime, batteryState, cn, compassWord, fitWindow, formatNumber, gaugeShare, heatLevel, linePath, monthGrid, monthName, onWindow, petalPath,
  sendingState, sideBars, timeline, timelineSummary, turn360, windRose, windSummary, windowTiles, wordList, type TimeSpan,
} from "./logic";
import { useUiWords } from "./words";
import { MAP_TILES, MapTile } from "./map-tiles";

/**
 * The time, for blocks that say "3 minutes ago". Given `now`, that is the time. Otherwise it is the
 * clock, looked at again every `everyMs`; until the page is open it is null, so the server and the
 * browser draw the same thing.
 */
export function useNow(now: number | undefined, everyMs = 10_000): number | null {
  const [clock, setClock] = useState<number | null>(now ?? null);
  useEffect(() => {
    if (now !== undefined) return setClock(now);
    setClock(Date.now());
    const id = setInterval(() => setClock(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [now, everyMs]);
  return clock;
}

const tailOf = (unit: string | undefined) => (unit ? ` ${unit}` : "");
const nothing = "text-muted-foreground";

/**
 * A map with the way something came: a line through its past places, oldest first, and a pin at the
 * newest. The map is the stack's own, as in `MapView`. Where it is now is also written out.
 */
export function TrailMap({ points, label, tileUrl = MAP_TILES, stale = false, className }: {
  points: readonly { lat: number; lon: number; /** When it was there, in milliseconds. With these the places are put in order. */ at?: number }[];
  label: string; tileUrl?: string; stale?: boolean; className?: string;
}) {
  const t = useUiWords();
  const known = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (known.length === 0) return <p className={cn(nothing, className)}>{t("No place arrived in this time.")}</p>;
  const way = known.every((p) => p.at !== undefined) ? [...known].sort((a, b) => a.at! - b.at!) : known;
  const newest = way[way.length - 1]!;
  const view = fitWindow(way);
  const line = way.map((p) => onWindow(view, p));
  const end = line[line.length - 1]!;
  const start = line[0]!;
  const drawn = line.map((p) => `${p.left.toFixed(2)},${p.top.toFixed(2)}`).join(" ");
  const places = way.length === 1 ? t("1 place") : t("{n} places", { n: formatNumber(way.length) });
  return (
    <figure className={cn("grid gap-1.5", className)}>
      <div role="img" aria-label={t("{label}: a trail of {places}, now at {lat}, {lon}", { label, places, lat: newest.lat.toFixed(5), lon: newest.lon.toFixed(5) })} className="relative aspect-square w-full overflow-hidden rounded-md border border-border bg-muted">
        <div className={cn("absolute inset-0", stale && "grayscale")}>
          {windowTiles(view).map((t) => (
            <MapTile key={`${t.x}-${t.y}`} tiles={tileUrl} z={t.z} x={t.x} y={t.y} style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.size}%`, height: `${t.size}%` }} />
          ))}
        </div>
        {way.length > 1 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
            {/* A light edge under the line, so it is seen on any part of the map. */}
            <polyline points={drawn} className="fill-none stroke-background [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:6]" vectorEffect="non-scaling-stroke" />
            <polyline points={drawn} className={cn("fill-none [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:3]", stale ? "stroke-muted-foreground" : "stroke-primary")} vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {way.length > 1 && <span aria-hidden className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground bg-background" style={{ left: `${start.left}%`, top: `${start.top}%` }} />}
        <span aria-hidden className="absolute -translate-x-1/2 -translate-y-full text-3xl leading-none drop-shadow" style={{ left: `${end.left}%`, top: `${end.top}%` }}>📍</span>
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
        <span className="tabular-nums">{t("Now at {lat}, {lon} · {places}", { lat: newest.lat.toFixed(5), lon: newest.lon.toFixed(5), places })}</span>
        <span>{t("Map © OpenStreetMap")}</span>
      </figcaption>
    </figure>
  );
}

/**
 * Which way the wind came from, and how often: a petal for each of 8 or 16 directions, longer where
 * it came from more often. The direction it mostly came from is written under it, with its share.
 */
export function WindRose({ degrees, parts = 8, label, stale = false, className }: {
  /** Each reading, in degrees: 0 is north, 90 east. */
  degrees: readonly number[]; parts?: 8 | 16; label: string; stale?: boolean; className?: string;
}) {
  const t = useUiWords();
  const rose = windRose(degrees, parts);
  if (!rose.top) return <p className={cn(nothing, className)}>{t("No direction arrived in this time.")}</p>;
  const [size, centre, radius] = [200, 100, 72];
  const summary = windSummary(rose, t);
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  return (
    <figure className={cn("grid min-h-0 justify-items-center gap-1", className)}>
      <svg role="img" aria-label={rose.total === 1 ? t("{label}: {summary}, from 1 reading", { label, summary }) : t("{label}: {summary}, from {n} readings", { label, summary, n: formatNumber(rose.total) })} viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[14rem]">
        {[1 / 3, 2 / 3, 1].map((ring) => <circle key={ring} cx={centre} cy={centre} r={radius * ring} className={cn("fill-none", ring === 1 ? "stroke-input" : "stroke-border")} vectorEffect="non-scaling-stroke" />)}
        <g className={stale ? "text-muted-foreground" : "text-primary"}>
          {rose.buckets.map((b, i) => b.count > 0 && (
            <path key={b.name} d={petalPath(i, parts, b.count / rose.top!.count, radius, centre)} fill="currentColor" fillOpacity={b === rose.top ? 1 : 0.6}>
              <title>{`${t(b.name)}: ${formatNumber(b.count)} (${percent(b.share)})`}</title>
            </path>
          ))}
        </g>
        {(["N", "E", "S", "W"] as const).map((letter, i) => (
          <text key={letter} aria-hidden x={centre + [0, 88, 0, -88][i]!} y={centre + [-88, 0, 88, 0][i]!} textAnchor="middle" dominantBaseline="central" fontSize={14} className="fill-muted-foreground font-semibold">{letter}</text>
        ))}
      </svg>
      <figcaption className="text-center text-sm">
        <span className={cn("block font-semibold", stale ? "text-muted-foreground" : "text-foreground")}>{summary}</span>
        <span className="block text-muted-foreground">
          {rose.buckets.filter((b) => b.count > 0 && b !== rose.top).sort((a, b) => b.count - a.count).slice(0, 2).map((b) => `${t(b.name)} ${percent(b.share)}`).join(" · ")}
        </span>
      </figcaption>
    </figure>
  );
}

/** A direction as a needle on a dial. The degrees and the direction in words are written under it. */
export function Compass({ value, label, stale = false, className }: { /** Degrees: 0 is north, 90 east. */ value: number | null; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const [size, centre] = [200, 100];
  const degrees = value === null || !Number.isFinite(value) ? null : turn360(value);
  return (
    // The dial takes the room that is left; the number has a line of its own under it and is never drawn over.
    <figure className={cn("flex min-h-0 flex-col items-center gap-1", className)}>
      <svg role="img" aria-label={degrees === null ? t("{label}: no value yet", { label }) : t("{label}: {n} degrees, {direction}", { label, n: formatNumber(Math.round(degrees)), direction: compassWord(degrees, 8, t) })} viewBox={`0 0 ${size} ${size}`} className="max-h-48 min-h-12 w-full flex-1 basis-24">
        <circle cx={centre} cy={centre} r={72} className="fill-none stroke-input [stroke-width:2]" vectorEffect="non-scaling-stroke" />
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${centre} ${centre - 72} v${i % 2 === 0 ? 10 : 6}`} transform={`rotate(${i * 45} ${centre} ${centre})`} className="fill-none stroke-input [stroke-width:2]" vectorEffect="non-scaling-stroke" />
        ))}
        {(["N", "E", "S", "W"] as const).map((letter, i) => (
          <text key={letter} aria-hidden x={centre + [0, 88, 0, -88][i]!} y={centre + [-88, 0, 88, 0][i]!} textAnchor="middle" dominantBaseline="central" fontSize={14} className="fill-muted-foreground font-semibold">{letter}</text>
        ))}
        {degrees !== null && (
          <g transform={`rotate(${degrees.toFixed(1)} ${centre} ${centre})`}>
            {/* The pointed, filled half shows the direction; the other half is only an outline. */}
            <path d={`M${centre} ${centre - 58} L${centre + 10} ${centre} L${centre - 10} ${centre} Z`} fill="currentColor" className={stale ? "text-muted-foreground" : "text-primary"} />
            <path d={`M${centre} ${centre + 58} L${centre + 10} ${centre} L${centre - 10} ${centre} Z`} className="fill-background stroke-input [stroke-width:2]" vectorEffect="non-scaling-stroke" />
          </g>
        )}
        <circle cx={centre} cy={centre} r={4} className="fill-foreground" />
      </svg>
      <figcaption className="flex shrink-0 flex-wrap items-baseline justify-center gap-x-2 text-center">
        {degrees === null ? <span className="text-xl text-muted-foreground">{t("No value yet")}</span> : (
          <>
            <span className={cn("text-2xl font-semibold tabular-nums", stale ? "text-muted-foreground" : "text-foreground")}>{formatNumber(Math.round(degrees))}°</span>
            <span className="text-sm text-muted-foreground">{compassWord(degrees, 8, t)[0]!.toUpperCase() + compassWord(degrees, 8, t).slice(1)}</span>
          </>
        )}
      </figcaption>
    </figure>
  );
}

/**
 * How full a battery is, drawn as a battery. The percent is always written; under a fifth it says
 * "Low" and shows a "!" in the battery, so it is not told by colour alone.
 */
export function Battery({ value, low = 0, high = 100, unit, label, stale = false, className }: { value: number | null; low?: number; high?: number; unit?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  if (value === null || !Number.isFinite(value)) {
    return <p role="img" aria-label={t("{label}: no value yet", { label })} className={cn("text-xl", nothing, className)}>{t("No value yet")}</p>;
  }
  const { share, percent, state } = batteryState(value, low, high);
  const words = state === "empty" ? t("Empty") : state === "low" ? t("Low") : "";
  // The same word inside a sentence.
  const inWords = state === "empty" ? t("empty") : state === "low" ? t("low") : "";
  // What it sends is written too, when that is not already the percent ("3.7 V").
  const own = unit && unit !== "%" ? `${formatNumber(value)}${tailOf(unit)}` : "";
  return (
    <figure className={cn("flex min-h-0 items-center gap-2", className)}>
      <svg role="img" aria-label={`${t("{label}: {percent}% full", { label, percent })}${inWords ? `, ${inWords}` : ""}${own ? `, ${own}` : ""}`} viewBox="0 0 108 52" className="h-7 w-14 shrink-0">
        <rect x={2} y={2} width={92} height={48} rx={8} className="fill-none stroke-input [stroke-width:3]" />
        <rect x={97} y={16} width={9} height={20} rx={3} className="fill-input" />
        {share > 0 && <rect x={8} y={8} width={Math.max(3, 80 * share).toFixed(1)} height={36} rx={4} fill="currentColor" className={stale ? "text-muted-foreground" : state === "ok" ? "text-primary" : "text-danger"} />}
        {state !== "ok" && <text aria-hidden x={54} y={27} textAnchor="middle" dominantBaseline="central" fontSize={30} className={cn("font-semibold", stale ? "fill-muted-foreground" : "fill-danger")}>!</text>}
      </svg>
      <figcaption className="grid">
        <span className={cn("text-2xl font-semibold leading-tight tabular-nums", stale ? "text-muted-foreground" : "text-foreground")}>{percent}%</span>
        {words && <span className={cn("text-sm font-semibold", stale ? "text-muted-foreground" : "text-danger")}>{words}</span>}
        {own && <span className="text-sm tabular-nums text-muted-foreground">{own}</span>}
      </figcaption>
    </figure>
  );
}

/** How strongly a word's stretches are drawn on a timeline: the one that lasted longest is the strongest. */
const STRIP = [1, 0.6, 0.35] as const;

/**
 * When something was on and when it was off, as a strip from one time to another. For a Signal that
 * says words, each word has its own strength and is named under the strip. How long it was on is
 * written out.
 */
export function Timeline({ spans, from, to, label, stale = false, className }: { spans: readonly TimeSpan[]; from: number; to: number; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  if (spans.length === 0 || !(to > from)) return <p className={cn(nothing, className)}>{t("Nothing arrived in this time.")}</p>;
  const data = timeline(spans, from, to);
  const summary = timelineSummary(data, t);
  const names = data.totals.map((t) => t.name);
  const worded = names.some((n) => n !== "on");
  const strength = (on: true | string) => STRIP[Math.min(STRIP.length - 1, Math.max(0, names.indexOf(on === true ? "on" : on)))]!;
  return (
    <figure className={cn("grid min-h-0 gap-1", className)}>
      <svg role="img" aria-label={`${label}: ${summary}`} viewBox="0 0 100 10" preserveAspectRatio="none" className={cn("h-8 w-full rounded-sm bg-muted", stale ? "text-muted-foreground" : "text-primary")}>
        {data.spans.map((s, i) => (
          <rect key={i} x={s.left.toFixed(2)} y={0} width={Math.max(0.3, s.width).toFixed(2)} height={10} fill="currentColor" fillOpacity={strength(s.on)}>
            <title>{t("{name}: {from} to {to}", { name: s.on === true ? t("On") : s.on, from: axisTime(s.from, to - from, t), to: axisTime(s.to, to - from, t) })}</title>
          </rect>
        ))}
      </svg>
      <figcaption className="grid gap-1 text-sm text-muted-foreground">
        <span className="flex justify-between gap-2">
          <span>{axisTime(from, to - from, t)}</span>
          <span className={cn("text-center font-semibold", stale ? "text-muted-foreground" : "text-foreground")}>{summary}</span>
          <span>{axisTime(to, to - from, t)}</span>
        </span>
        {worded && (
          <span aria-hidden className="flex flex-wrap gap-x-4 gap-y-1">
            {names.slice(0, STRIP.length).map((name, i) => (
              <span key={name} className="flex items-center gap-1.5">
                <svg viewBox="0 0 12 12" className={cn("h-3 w-3", stale ? "text-muted-foreground" : "text-primary")}><path d="M0 0h12v12h-12z" fill="currentColor" fillOpacity={STRIP[i]} /></svg>
                {name === "on" ? t("on") : name}
              </span>
            ))}
          </span>
        )}
      </figcaption>
    </figure>
  );
}

const WEEK = wordList("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun");
const HEAT = [0.2, 0.4, 0.6, 0.8, 1] as const;

/**
 * A month, day by day: each day has its number written, and a strip under it that is stronger where
 * the number is higher. A day with nothing is empty. The lowest and highest are written out.
 */
export function CalendarMonth({ year, month, values, unit, label, stale = false, className }: {
  year: number; /** 1 (January) to 12. */ month: number;
  /** The value of a day of the month (1 to 31). A day that is not here has none. */
  values: readonly { day: number; value: number }[];
  unit?: string; label: string; stale?: boolean; className?: string;
}) {
  const t = useUiWords();
  const weeks = monthGrid(year, month);
  const byDay = new Map(values.filter((v) => Number.isFinite(v.value)).map((v) => [v.day, v.value]));
  const known = [...byDay].filter(([day]) => weeks.some((w) => w.includes(day)));
  const title = monthName(year, month, t);
  const tail = tailOf(unit);
  const low = Math.min(...known.map(([, v]) => v));
  const high = Math.max(...known.map(([, v]) => v));
  const top = known.find(([, v]) => v === high);
  const said = known.length === 0
    ? t("{label}, {month}: nothing arrived this month", { label, month: title })
    : t("{label}, {month}: highest {high} on day {day}, lowest {low}", { label, month: title, high: `${formatNumber(high)}${tail}`, day: top![0], low: `${formatNumber(low)}${tail}` });
  const ink = stale ? "text-muted-foreground" : "text-primary";
  return (
    <figure className={cn("grid min-h-0 gap-1", className)}>
      <table aria-label={said} className="w-full table-fixed border-separate border-spacing-0.5 text-center">
        <thead>
          <tr>{WEEK.map((d) => <th key={d} scope="col" className="pb-0.5 text-xs font-medium text-muted-foreground">{t(d)}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((week, row) => (
            <tr key={row}>
              {week.map((day, col) => {
                if (day === null) return <td key={col} />;
                const value = byDay.get(day);
                return (
                  <td key={col} className="rounded-sm border border-border p-0 align-top">
                    <span className="block px-0.5 text-left text-xs leading-tight text-muted-foreground">{day}</span>
                    <span className={cn("block truncate px-0.5 text-sm font-semibold leading-tight tabular-nums", stale ? "text-muted-foreground" : "text-foreground")}>{value === undefined ? <span aria-hidden>&nbsp;</span> : formatNumber(value)}</span>
                    {/* The shade is beside the number, never behind it: the number stays easy to read. */}
                    <svg aria-hidden viewBox="0 0 10 2" preserveAspectRatio="none" className={cn("mt-0.5 block h-1.5 w-full", ink)}>
                      {value !== undefined && <path d="M0 0h10v2h-10z" fill="currentColor" fillOpacity={HEAT[heatLevel(value, low, high) - 1]} />}
                    </svg>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="font-semibold text-foreground">{title}</span>
        {known.length === 0 ? <span>{t("Nothing arrived this month.")}</span> : (
          <span className="flex items-center gap-1.5">
            {formatNumber(low)}{tail}
            <svg aria-hidden viewBox="0 0 68 12" className={cn("h-3 w-[4.25rem]", ink)}>
              {HEAT.map((strength, i) => <path key={strength} d={`M${i * 14} 0h12v12h-12z`} fill="currentColor" fillOpacity={strength} />)}
            </svg>
            {formatNumber(high)}{tail}
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** How far a number is toward a goal: a bar that fills, with the number, the goal and the percent written out. */
export function Progress({ value, low = 0, high = 100, unit, label, stale = false, className }: { value: number | null; low?: number; /** The goal. */ high?: number; unit?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const tail = tailOf(unit);
  const known = value !== null && Number.isFinite(value);
  const share = known ? gaugeShare(value, low, high) : 0;
  const percent = Math.round(share * 100);
  const reached = known && high > low && value >= high;
  const amount = known ? t("{value} of {limit}", { value: formatNumber(value), limit: `${formatNumber(high)}${tail}` }) : t("No value yet");
  return (
    <div className={cn("grid gap-1.5", className)}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className={cn("font-semibold tabular-nums", known ? "text-3xl" : "text-xl", stale || !known ? "text-muted-foreground" : "text-foreground")}>{known ? `${percent}%` : t("No value yet")}</span>
        {known && <span className="text-sm tabular-nums text-muted-foreground">{amount}</span>}
      </p>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={low}
        aria-valuemax={high}
        {...(known ? { "aria-valuenow": Math.min(Math.max(value, low), high) } : {})}
        aria-valuetext={known ? `${amount}, ${percent}%${reached ? `. ${t("Goal reached")}` : ""}` : t("No value yet")}
        className="h-3 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn("h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none", stale ? "bg-muted-foreground" : "bg-primary")} style={{ width: `${percent}%` }} />
      </div>
      {reached && <p className={cn("text-sm font-semibold", stale ? "text-muted-foreground" : "text-success")}><span aria-hidden>✓ </span>{t("Goal reached")}</p>}
    </div>
  );
}

/** A tank that fills and empties. How full it is, is written under it, in its own unit and in percent. */
export function TankLevel({ value, low = 0, high = 100, unit, label, stale = false, className }: { value: number | null; low?: number; high?: number; unit?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const tail = tailOf(unit);
  const known = value !== null && Number.isFinite(value);
  const share = known ? gaugeShare(value, low, high) : 0;
  const percent = Math.round(share * 100);
  const [width, height, pad] = [64, 120, 6];
  const inner = height - 2 * pad;
  return (
    // Stacked, so it fits a block two columns wide: the tank takes the height that is left, the number is under it.
    <figure className={cn("flex min-h-0 flex-col items-center gap-2", className)}>
      <svg role="img" aria-label={known ? t("{label}: {value}, {percent}% full, between {low} and {high}", { label, value: `${formatNumber(value)}${tail}`, percent, low: formatNumber(low), high: formatNumber(high) }) : t("{label}: no value yet", { label })} viewBox={`0 0 ${width} ${height}`} className="max-h-40 min-h-16 w-full flex-1 basis-20">
        <rect x={1.5} y={1.5} width={width - 3} height={height - 3} rx={8} className="fill-muted stroke-input [stroke-width:3]" />
        {known && share > 0 && <rect x={pad} y={(pad + inner * (1 - share)).toFixed(1)} width={width - 2 * pad} height={Math.max(2, inner * share).toFixed(1)} rx={3} fill="currentColor" className={stale ? "text-muted-foreground" : "text-primary"} />}
        {/* Quarter marks on the side, so half full reads as half without the number. */}
        {[0.25, 0.5, 0.75].map((mark) => <path key={mark} d={`M${width - 14} ${(pad + inner * (1 - mark)).toFixed(1)}h8`} className="fill-none stroke-input [stroke-width:2]" />)}
      </svg>
      <figcaption className="grid shrink-0 justify-items-center text-center">
        {known ? (
          <>
            <span className={cn("text-2xl font-semibold", stale ? "text-muted-foreground" : "text-foreground")}><LiveNumber value={value} unit={unit} /></span>
            {/* A tank that sends percent has said it already. */}
            {!(unit === "%" && low === 0 && high === 100) && <span className="text-sm tabular-nums text-muted-foreground">{t("{percent}% full", { percent })}</span>}
          </>
        ) : <span className="text-xl text-muted-foreground">{t("No value yet")}</span>}
        <span className="text-sm tabular-nums text-muted-foreground">{t("{low} to {high}", { low: formatNumber(low), high: `${formatNumber(high)}${tail}` })}</span>
      </figcaption>
    </figure>
  );
}

/** The lowest, the usual and the highest of a number over a time, as three numbers with their names. */
export function LowHighAverage({ low, high, average, unit, label, stale = false, className }: { low: number | null; high: number | null; average: number | null; unit?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  if (low === null && high === null && average === null) return <p className={cn(nothing, className)}>{t("Nothing arrived in this time.")}</p>;
  const tail = tailOf(unit);
  const show = (n: number | null, decimals?: number) => (n === null || !Number.isFinite(n) ? "…" : `${formatNumber(n, decimals)}${tail}`);
  // The average of whole numbers is seldom whole: one decimal is enough to read.
  const rows = [["Lowest", t("Lowest"), show(low)], ["Average", t("Average"), show(average, average !== null && Number.isInteger(average) ? 0 : 1)], ["Highest", t("Highest"), show(high)]] as const;
  return (
    <dl role="group" aria-label={label} className={cn("grid grid-cols-3 gap-2", className)}>
      {rows.map(([name, words, value]) => (
        <div key={name} className="grid min-w-0 content-start gap-0.5">
          <dt className="text-sm text-muted-foreground">{words}</dt>
          <dd className={cn("truncate font-semibold tabular-nums", name === "Average" ? "text-2xl" : "text-xl", stale ? "text-muted-foreground" : "text-foreground")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Every number of one Thing: its name, a small line of how it went, and its newest value. */
export function SparklineList({ rows, stale = false, empty, className }: {
  rows: readonly { name: string; /** The newest value. */ value: number | null; unit?: string; /** Its past values, oldest first. */ points: readonly number[] }[];
  stale?: boolean; empty?: string; className?: string;
}) {
  const t = useUiWords();
  if (rows.length === 0) return <p className={cn(nothing, className)}>{empty ?? t("Nothing yet")}</p>;
  const [width, height] = [96, 28];
  return (
    <ul className={cn("grid min-h-0 grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 overflow-y-auto", className)}>
      {rows.map((row) => {
        const tail = tailOf(row.unit);
        const said = row.points.length > 1
          ? t("{name}: from {low} to {high}", { name: row.name, low: `${formatNumber(Math.min(...row.points))}${tail}`, high: `${formatNumber(Math.max(...row.points))}${tail}` })
          : t("{name}: no line yet", { name: row.name });
        return (
          <li key={row.name} className="col-span-3 grid grid-cols-subgrid items-center border-b border-border py-1.5 last:border-b-0">
            <span className="min-w-0 truncate text-muted-foreground">{row.name}</span>
            <svg role="img" aria-label={said} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className={cn("h-7 w-24", stale ? "text-muted-foreground" : "text-primary")}>
              {row.points.length > 1 && <path d={linePath(row.points, width / (row.points.length - 1), height, 3)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
            </svg>
            <span className={cn("text-right font-semibold tabular-nums", stale ? "text-muted-foreground" : "text-foreground")}>{row.value === null ? "…" : `${formatNumber(row.value)}${tail}`}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * When a Thing last said something, large: "3 minutes ago". Under it, in a word, whether it is there
 * or quiet. The dot is extra; the words say it.
 */
export function LastHeard({ lastSeen, connected = false, now, className }: { lastSeen: number | null; connected?: boolean; /** The time to compare with. Default: the clock, checked every 10 seconds. */ now?: number; className?: string }) {
  const t = useUiWords();
  const clock = useNow(now);
  if (lastSeen === null) {
    return (
      <p className={cn("grid content-start gap-1", className)}>
        <span className="text-2xl font-semibold text-muted-foreground">{t("Not yet")}</span>
        <span className="text-sm text-muted-foreground">{t("It has not sent anything yet")}</span>
      </p>
    );
  }
  // Until the page is open there is no clock to compare with: the moment itself is written, nothing about now.
  if (clock === null) return <p className={cn("text-2xl font-semibold text-muted-foreground", className)}><time dateTime={new Date(lastSeen).toISOString()}>…</time></p>;
  const { sending } = sendingState(lastSeen, clock, connected);
  const ago = connected ? t("just now") : agoText(clock - lastSeen, t);
  return (
    <p className={cn("grid content-start gap-1", className)}>
      <time dateTime={new Date(lastSeen).toISOString()} className={cn("text-3xl font-semibold", sending ? "text-foreground" : "text-muted-foreground")}>{ago[0]!.toUpperCase() + ago.slice(1)}</time>
      <span className={cn("inline-flex items-center gap-2 text-sm font-medium", sending ? "text-success" : "text-muted-foreground")}>
        <span aria-hidden className={cn("h-2.5 w-2.5 rounded-full", sending ? "bg-success" : "border-2 border-input")} />
        {sending ? t("It is there") : t("It has gone quiet")}
      </span>
    </p>
  );
}

/**
 * Many Things at a glance: a tile for each with its name, whether it is there or quiet (in a word,
 * with a whole or a dashed edge), and its newest value if one is given. How many are there is said first.
 */
export function StatusGrid({ things, empty, className }: {
  things: readonly { name: string; /** It is sending now. */ there: boolean; /** Its newest value, as it should be read: "21.5 °C". */ value?: string }[];
  empty?: string; className?: string;
}) {
  const t = useUiWords();
  if (things.length === 0) return <p className={cn(nothing, className)}>{empty ?? t("No Things to show yet")}</p>;
  const there = things.filter((t) => t.there).length;
  return (
    <div className={cn("grid min-h-0 content-start gap-2 overflow-y-auto", className)}>
      <p className="text-sm text-muted-foreground">{there === things.length ? (there === 1 ? t("It is there") : t("All {n} are there", { n: there })) : t("{there} of {all} are there, {quiet} quiet", { there, all: things.length, quiet: things.length - there })}</p>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
        {things.map((thing) => (
          <li key={thing.name} className={cn("grid min-w-0 gap-0.5 rounded-md border bg-card px-3 py-2", thing.there ? "border-border" : "border-dashed border-input")}>
            <span className="truncate font-semibold text-card-foreground">{thing.name}</span>
            <span className={cn("inline-flex items-center gap-1.5 text-sm font-medium", thing.there ? "text-success" : "text-muted-foreground")}>
              <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", thing.there ? "bg-success" : "border-2 border-input")} />
              {thing.there ? t("There") : t("Quiet")}
            </span>
            {thing.value !== undefined && thing.value !== "" && <span className={cn("truncate text-sm tabular-nums", thing.there ? "text-card-foreground" : "text-muted-foreground")}>{thing.value}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The same number from several Things, as bars lying side by side, each with its number written. The highest is named. */
export function SideBySide({ rows, unit, label, stale = false, empty, className }: {
  rows: readonly { name: string; value: number | null }[]; unit?: string; label: string; stale?: boolean; empty?: string; className?: string;
}) {
  const t = useUiWords();
  if (rows.length === 0) return <p className={cn(nothing, className)}>{empty ?? t("No Things to compare yet")}</p>;
  const tail = tailOf(unit);
  const bars = sideBars(rows.map((r) => r.value));
  const known = rows.filter((r): r is { name: string; value: number } => r.value !== null && Number.isFinite(r.value));
  const top = known.length > 1 ? known.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  return (
    <figure className={cn("grid min-h-0 gap-1.5", className)}>
      <ul aria-label={label} className="grid min-h-0 grid-cols-[minmax(4rem,auto)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 overflow-y-auto">
        {rows.map((row, i) => (
          <li key={row.name} className="col-span-3 grid grid-cols-subgrid items-center">
            <span className="min-w-0 max-w-40 truncate text-muted-foreground">{row.name}</span>
            <span aria-hidden className="relative h-4 overflow-hidden rounded-sm bg-muted">
              {bars[i]!.width > 0 && <span className={cn("absolute inset-y-0 rounded-sm", stale ? "bg-muted-foreground" : "bg-primary")} style={{ left: `${bars[i]!.left}%`, width: `max(2px, ${bars[i]!.width}%)` }} />}
            </span>
            <span className={cn("text-right font-semibold tabular-nums", stale || row.value === null ? "text-muted-foreground" : "text-foreground")}>{row.value === null ? t("No value yet") : `${formatNumber(row.value)}${tail}`}</span>
          </li>
        ))}
      </ul>
      {top && <figcaption className="text-sm text-muted-foreground">{t("Highest: {name}, {value}", { name: top.name, value: `${formatNumber(top.value)}${tail}` })}</figcaption>}
    </figure>
  );
}

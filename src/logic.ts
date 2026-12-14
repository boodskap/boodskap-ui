// SPDX-License-Identifier: Apache-2.0
/** Small pure pieces the components share. Kept apart so they can be tested without a browser. */

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/**
 * The words the design system says. A phrase is its English words with {blanks}; a page in another
 * language hands in a function that knows the phrase there (`UiWordsProvider` for components, the
 * last parameter `t` for the functions here). With nothing handed in it is English, as written.
 */
export type UiFill = Record<string, string | number>;
export type UiWords = (phrase: string, fill?: UiFill) => string;
/** The phrase itself, its {blanks} filled in. A blank with nothing for it stays as written. */
export const englishWords: UiWords = (phrase, fill) =>
  fill ? phrase.replace(/\{(\w+)\}/g, (whole, name: string) => (fill[name] === undefined ? whole : String(fill[name]))) : phrase;
/** A list of words that are said later as `t(list[i])`. Written with this so the test that looks for every phrase finds them. */
export const wordList = <const T extends readonly string[]>(...list: T): T => list;

export type MeterState = "ok" | "near" | "over";

/** How full a usage meter is. "near" starts at 80%, "over" at the limit. */
export function meter(used: number, limit: number): { percent: number; state: MeterState } {
  const ratio = limit > 0 ? Math.max(0, used) / limit : used > 0 ? 1 : 0;
  return { percent: Math.min(100, Math.round(ratio * 100)), state: ratio >= 1 ? "over" : ratio >= 0.8 ? "near" : "ok" };
}

/** Where a value is, `progress` (0 to 1) of the way from one number to the next. Fast first, then gentle. */
export function tween(from: number, to: number, progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return from + (to - from) * (1 - (1 - p) ** 3);
}

/** Whole numbers stay whole; others keep as many decimals as the value being shown. */
export function decimalsOf(value: number): number {
  const text = String(value);
  const dot = text.indexOf(".");
  return dot < 0 || text.includes("e") ? 0 : Math.min(3, text.length - dot - 1);
}

export function formatNumber(value: number, decimals = decimalsOf(value)): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** The points of a line chart as an SVG path, one step apart, scaled to fit the height. */
export function linePath(points: readonly number[], step: number, height: number, pad = 4): string {
  if (points.length === 0) return "";
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  return points
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)} ${(height - pad - ((v - min) / span) * (height - 2 * pad)).toFixed(1)}`)
    .join(" ");
}

/** How long ago, in words a person would say: "just now", "40 seconds ago", "5 minutes ago", "2 hours ago", "3 days ago". */
export function agoText(ms: number): string;
export function agoText(ms: number, t: UiWords): string;
export function agoText(ms: number, words?: unknown): string {
  // Handed to `map` it gets a number here, not words: then it is English, as before.
  const t: UiWords = typeof words === "function" ? (words as UiWords) : englishWords;
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 10) return t("just now");
  if (seconds < 60) return t("{n} seconds ago", { n: seconds });
  const [minutes, hours, days] = [Math.floor(seconds / 60), Math.floor(seconds / 3600), Math.floor(seconds / 86_400)];
  if (seconds < 3600) return minutes === 1 ? t("1 minute ago") : t("{n} minutes ago", { n: minutes });
  if (seconds < 86_400) return hours === 1 ? t("1 hour ago") : t("{n} hours ago", { n: hours });
  return days === 1 ? t("1 day ago") : t("{n} days ago", { n: days });
}

/** A number of days, hours, minutes or seconds in words: "1 hour", "20 minutes". */
function unitText(n: number, unit: "day" | "hour" | "minute" | "second", t: UiWords): string {
  if (unit === "day") return n === 1 ? t("1 day") : t("{n} days", { n });
  if (unit === "hour") return n === 1 ? t("1 hour") : t("{n} hours", { n });
  if (unit === "minute") return n === 1 ? t("1 minute") : t("{n} minutes", { n });
  return n === 1 ? t("1 second") : t("{n} seconds", { n });
}

/** A Thing that has been quiet this long has stopped sending. The API uses the same two minutes. */
export const STOPPED_AFTER_MS = 120_000;

/** Whether a Thing is sending, and the sentence that says so. `connected`: it holds a connection of its own open. */
export function sendingState(lastSeen: number | null, now: number, connected = false, t: UiWords = englishWords): { sending: boolean; text: string } {
  if (connected) return { sending: true, text: t("Sending now") };
  if (lastSeen === null) return { sending: false, text: t("Has not sent anything yet") };
  const quiet = now - lastSeen;
  if (quiet < STOPPED_AFTER_MS) return { sending: true, text: t("Sending now") };
  return { sending: false, text: t("Stopped sending {ago}", { ago: agoText(quiet, t) }) };
}

/**
 * The map tiles around a place, and where the place is among them. Tiles are the usual web map squares
 * (z/x/y); positions are in percent of the whole picture, so it scales to any size.
 */
export function mapTiles(lat: number, lon: number, zoom = 14, size = 3): { tiles: { z: number; x: number; y: number; left: number; top: number }[]; pin: { left: number; top: number }; size: number } {
  const n = 2 ** zoom;
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const xf = ((((lon + 180) / 360) % 1) + 1) % 1 * n;
  const yf = ((1 - Math.asinh(Math.tan((clamped * Math.PI) / 180)) / Math.PI) / 2) * n;
  const half = Math.floor(size / 2);
  const x0 = Math.floor(xf) - half;
  const y0 = Math.min(Math.max(Math.floor(yf) - half, 0), Math.max(0, n - size));
  const tiles = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      tiles.push({ z: zoom, x: (((x0 + col) % n) + n) % n, y: y0 + row, left: (col / size) * 100, top: (row / size) * 100 });
    }
  }
  return { tiles, pin: { left: ((xf - x0) / size) * 100, top: ((yf - y0) / size) * 100 }, size };
}

/** A time of day people read at a glance: 14:05:09. */
export function clockText(at: string | number | Date): string {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, "0");
  return Number.isNaN(d.getTime()) ? "" : `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

const UNIT_WORDS = new Set([
  "c", "f", "celsius", "fahrenheit", "kelvin", "pct", "percent", "mv", "ma", "kw", "kwh", "wh", "hpa", "kpa", "pa", "mbar", "psi", "ppm", "ppb",
  "lux", "db", "dbm", "hz", "rpm", "mm", "cm", "km", "kmh", "mph", "kg", "ml", "ms", "volts", "watts", "amps", "seconds",
]);

/**
 * A name people read, from the name a Thing sends: "temperature_c" with a unit is "Temperature",
 * "door_open" is "Door open". Only for showing; the name it sends under never changes.
 */
export function friendlyName(name: string, unit?: string | null): string {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_.\-]+/).filter(Boolean);
  // The unit is shown beside the value, so it need not be said twice.
  if (unit && words.length > 1 && UNIT_WORDS.has(words[words.length - 1]!.toLowerCase())) words.pop();
  const text = words.join(" ").toLowerCase();
  return text === "" ? name : text[0]!.toUpperCase() + text.slice(1);
}

/** How far along a gauge a value sits, 0 to 1. Values past either end stop at the end. */
export function gaugeShare(value: number, low: number, high: number): number {
  if (!(high > low)) return 0;
  return Math.min(1, Math.max(0, (value - low) / (high - low)));
}

/** The arc of a half-circle gauge from its left end to `share` of the way round, as an SVG path. */
export function gaugeArc(share: number, size: number, stroke: number): string {
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, share)));
  const x = cx + r * Math.cos(angle);
  const y = cy - r * Math.sin(angle);
  return `M${(cx - r).toFixed(1)} ${cy.toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
}

/**
 * Bars for a chart: each value's height in a drawing `height` tall. The scale starts at zero unless there
 * are values below it, so a bar twice as tall is a value twice as big. A missing value has no bar.
 */
export function barShapes(values: readonly (number | null)[], width: number, height: number, gap = 2): { x: number; y: number; w: number; h: number }[] {
  const known = values.filter((v): v is number => v !== null);
  if (known.length === 0) return values.map(() => ({ x: 0, y: height, w: 0, h: 0 }));
  const low = Math.min(0, ...known);
  const span = Math.max(0, ...known) - low || 1;
  const slot = width / values.length;
  const zero = height - ((0 - low) / span) * height;
  return values.map((v, i) => {
    if (v === null) return { x: i * slot, y: zero, w: 0, h: 0 };
    const top = height - ((Math.max(v, 0) - low) / span) * height;
    const bottom = height - ((Math.min(v, 0) - low) / span) * height;
    // Never thinner than a pixel, so a small value is still seen.
    return { x: i * slot + gap / 2, y: Math.min(top, bottom - 1), w: Math.max(1, slot - gap), h: Math.max(1, bottom - top) };
  });
}

/**
 * A line over time: points placed by when they came, between `from` and `to`. `band` is the area between
 * each point's lowest and highest, when they are known. Empty strings when there is nothing to draw.
 */
export function timePath(
  points: readonly { at: number; value: number; min?: number; max?: number }[],
  from: number,
  to: number,
  width: number,
  height: number,
  pad = 4,
): { line: string; band: string; low: number; high: number } {
  if (points.length === 0 || !(to > from)) return { line: "", band: "", low: 0, high: 0 };
  const low = Math.min(...points.map((p) => p.min ?? p.value));
  const high = Math.max(...points.map((p) => p.max ?? p.value));
  const span = high - low || 1;
  const x = (at: number) => (((at - from) / (to - from)) * width).toFixed(1);
  const y = (v: number) => (height - pad - ((v - low) / span) * (height - 2 * pad)).toFixed(1);
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.at)} ${y(p.value)}`).join(" ");
  const banded = points.every((p) => p.min !== undefined && p.max !== undefined) && points.length > 1 && points.some((p) => p.min !== p.max);
  const band = banded
    ? `${points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.at)} ${y(p.max!)}`).join(" ")} ${[...points].reverse().map((p) => `L${x(p.at)} ${y(p.min!)}`).join(" ")} Z`
    : "";
  return { line, band, low, high };
}

/** A moment for the end of a chart: "10:42" within a day of now, "Mon 10:42" within a week, otherwise "3 Dec". */
export function axisTime(at: number, spanMs: number, t: UiWords = englishWords): string {
  const d = new Date(at);
  const clock = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (spanMs <= 86_400_000) return clock;
  if (spanMs <= 7 * 86_400_000) return `${t(DAY_NAMES[d.getDay()]!)} ${clock}`;
  return `${d.getDate()} ${t(SHORT_MONTHS[d.getMonth()]!)}`;
}

const DAY_NAMES = wordList("Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat");
const SHORT_MONTHS = wordList("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec");
export type HeatWeek = {
  /** Seven days, oldest first, the last one the day of `to`; each with its 24 hours (null: nothing came). */
  days: { name: string; hours: (number | null)[] }[];
  low: number;
  high: number;
  /** How many hours have a value. */
  count: number;
  /** The hour with the highest value. */
  top: { day: string; hour: number; value: number } | null;
};
/**
 * A week of values by day and hour, on the reader's own clock: the 7 days that end with the day of
 * `to`. Of several values in one hour the newest counts; what is older than the week is left out.
 */
export function heatWeek(data: readonly { at: number; value: number }[], to: number, t: UiWords = englishWords): HeatWeek {
  const end = new Date(to);
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const index = new Map<string, number>();
  const days: HeatWeek["days"] = [];
  for (let back = 6; back >= 0; back--) {
    // Noon, so a day with a changed clock is still that day.
    const d = new Date(end.getFullYear(), end.getMonth(), end.getDate() - back, 12);
    index.set(dayKey(d), days.length);
    days.push({ name: t(DAY_NAMES[d.getDay()]!), hours: Array.from({ length: 24 }, () => null) });
  }
  const newest = new Map<string, number>();
  for (const point of data) {
    const d = new Date(point.at);
    const day = index.get(dayKey(d));
    if (day === undefined || point.at > to) continue;
    const cell = `${day}:${d.getHours()}`;
    if ((newest.get(cell) ?? -Infinity) > point.at) continue;
    newest.set(cell, point.at);
    days[day]!.hours[d.getHours()] = point.value;
  }
  let [low, high, count] = [Infinity, -Infinity, 0];
  let top: HeatWeek["top"] = null;
  for (const day of days) {
    day.hours.forEach((value, hour) => {
      if (value === null) return;
      count++;
      low = Math.min(low, value);
      if (value > high) [high, top] = [value, { day: day.name, hour, value }];
    });
  }
  return count === 0 ? { days, low: 0, high: 0, count, top: null } : { days, low, high, count, top };
}
/** How strong a value is drawn, 1 (the lowest) to 5 (the highest). All the same: the middle. */
export function heatLevel(value: number, low: number, high: number): 1 | 2 | 3 | 4 | 5 {
  if (!(high > low)) return 3;
  return (Math.min(4, Math.max(0, Math.floor(((value - low) / (high - low)) * 5))) + 1) as 1 | 2 | 3 | 4 | 5;
}

/** Where a pointer that moved by (dx, dy) pixels has carried a block: whole cells, from the cell size. */
export function cellsMoved(dx: number, dy: number, gridWidth: number, columns: number, rowHeight: number, gap: number): { dx: number; dy: number } {
  const column = (gridWidth + gap) / columns;
  return { dx: Math.round(dx / column), dy: Math.round(dy / (rowHeight + gap)) };
}

/**
 * One bar for every step between `from` and `to`, whether or not anything arrived in it: steps with
 * nothing are bars with no value, so a quiet night shows as a gap and not as bars pushed together.
 */
export function fillBars(data: readonly { at: number; value: number }[], from: number, to: number, stepMs: number, t: UiWords = englishWords): { name: string; value: number | null }[] {
  const have = new Map(data.map((d) => [Math.floor(d.at / stepMs), d.value]));
  const bars: { name: string; value: number | null }[] = [];
  const span = stepMs >= 86_400_000 ? 30 * 86_400_000 : 86_400_000;
  for (let slot = Math.floor(from / stepMs); slot * stepMs < to && bars.length < 400; slot++) bars.push({ name: axisTime(slot * stepMs, span, t), value: have.get(slot) ?? null });
  return bars;
}

// ---------- A map with areas on it ----------

export type MapPlace = { lat: number; lon: number };
/** An area on a map: a circle (metres from its middle) or a shape (its corners in order). */
export type MapShape = { type: "circle"; center: MapPlace; radiusM: number } | { type: "polygon"; points: MapPlace[] };
/** What a map shows: the place in its middle, and how close it looks (a tile zoom, 2 to 18). */
export type MapWindow = { lat: number; lon: number; zoom: number };
/** A map window is this many tiles wide and high. */
const ACROSS = 3;
const MAX_LAT = 85.0511;

/** A place in tile units at a zoom: whole numbers are tile edges. */
export function tileXY(place: MapPlace, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, place.lat));
  return { x: ((place.lon + 180) / 360) * n, y: ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n };
}
/** The place at tile units: the other way round. */
export function placeAt(x: number, y: number, zoom: number): MapPlace {
  const n = 2 ** zoom;
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI, lon: (x / n) * 360 - 180 };
}
const corner = (view: MapWindow) => {
  const c = tileXY(view, view.zoom);
  return { x0: c.x - ACROSS / 2, y0: c.y - ACROSS / 2 };
};
/** Where a place is in the window, in percent from its left and top. Outside the window: under 0 or over 100. */
export function onWindow(view: MapWindow, place: MapPlace): { left: number; top: number } {
  const { x0, y0 } = corner(view);
  const p = tileXY(place, view.zoom);
  return { left: ((p.x - x0) / ACROSS) * 100, top: ((p.y - y0) / ACROSS) * 100 };
}
/** The place under a point of the window (percent from its left and top). */
export function fromWindow(view: MapWindow, left: number, top: number): MapPlace {
  const { x0, y0 } = corner(view);
  const place = placeAt(x0 + (left / 100) * ACROSS, y0 + (top / 100) * ACROSS, view.zoom);
  return { lat: Math.round(place.lat * 1e6) / 1e6, lon: Math.round(place.lon * 1e6) / 1e6 };
}
/** How many metres the window is wide, at its middle. */
export function windowMetres(view: MapWindow): number {
  return (40_075_016.686 * Math.cos((view.lat * Math.PI) / 180) * ACROSS) / 2 ** view.zoom;
}
/** The tiles that cover a window, each with where it sits (percent). */
export function windowTiles(view: MapWindow): { z: number; x: number; y: number; left: number; top: number; size: number }[] {
  const n = 2 ** view.zoom;
  const { x0, y0 } = corner(view);
  const tiles = [];
  for (let ty = Math.floor(y0); ty < y0 + ACROSS; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(x0); tx < x0 + ACROSS; tx++) {
      tiles.push({ z: view.zoom, x: ((tx % n) + n) % n, y: ty, left: ((tx - x0) / ACROSS) * 100, top: ((ty - y0) / ACROSS) * 100, size: 100 / ACROSS });
    }
  }
  return tiles;
}
/** The places that say how far a shape reaches: its corners, or the four ends of a circle. */
export function shapeReach(shape: MapShape): MapPlace[] {
  if (shape.type === "polygon") return shape.points;
  const dLat = (shape.radiusM / 6_371_008.8) * (180 / Math.PI);
  const dLon = dLat / Math.max(0.01, Math.cos((shape.center.lat * Math.PI) / 180));
  const { lat, lon } = shape.center;
  return [{ lat: lat + dLat, lon }, { lat: lat - dLat, lon }, { lat, lon: lon + dLon }, { lat, lon: lon - dLon }];
}
/** The closest window that shows all of these places, with some room around them. With none: the whole world. */
export function fitWindow(places: readonly MapPlace[]): MapWindow {
  if (places.length === 0) return { lat: 20, lon: 0, zoom: 2 };
  const lats = places.map((p) => p.lat);
  const lons = places.map((p) => p.lon);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  for (let zoom = 17; zoom > 2; zoom--) {
    const a = tileXY({ lat: north, lon: west }, zoom);
    const b = tileXY({ lat: south, lon: east }, zoom);
    // Two of the three tiles: a third of the window stays free around what is shown.
    if (b.x - a.x <= ACROSS - 1 && b.y - a.y <= ACROSS - 1) {
      const mid = placeAt((a.x + b.x) / 2, (a.y + b.y) / 2, zoom);
      return { lat: mid.lat, lon: mid.lon, zoom };
    }
  }
  return { lat: (south + north) / 2, lon: (west + east) / 2, zoom: 2 };
}
/** A window moved by a share of its width (dx, dy: -1 to 1), or looked at closer or from further away. */
export function moveWindow(view: MapWindow, change: { dx?: number; dy?: number; zoom?: number }): MapWindow {
  const zoom = Math.max(2, Math.min(18, view.zoom + (change.zoom ?? 0)));
  const c = tileXY(view, view.zoom);
  const moved = placeAt(c.x + (change.dx ?? 0) * ACROSS, c.y + (change.dy ?? 0) * ACROSS, view.zoom);
  return { lat: Math.max(-MAX_LAT, Math.min(MAX_LAT, moved.lat)), lon: ((((moved.lon + 180) % 360) + 360) % 360) - 180, zoom };
}

// ---------- The 25 blocks of spec 051 ----------

/** A share between 0 and 1: what is under or over stops at the end, and nonsense is 0. */
export const share01 = (n: number): number => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

const DIRECTIONS_8 = wordList("north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west");
const DIRECTIONS_16 = wordList(
  "north", "north-north-east", "north-east", "east-north-east", "east", "east-south-east", "south-east", "south-south-east",
  "south", "south-south-west", "south-west", "west-south-west", "west", "west-north-west", "north-west", "north-north-west",
);
const SHORT_8 = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const SHORT_16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"] as const;

/** Degrees brought into 0 (north) to under 360, clockwise: -90 is 270. */
export function turn360(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}
/** Which of 8 or 16 directions a number of degrees is nearest to: 0 is north, 90 east. */
export function compassIndex(degrees: number, parts: 8 | 16 = 8): number {
  return Math.round(turn360(degrees) / (360 / parts)) % parts;
}
/** A direction in words: 225 is "south-west". */
export function compassWord(degrees: number, parts: 8 | 16 = 8, t: UiWords = englishWords): string {
  return t((parts === 16 ? DIRECTIONS_16 : DIRECTIONS_8)[compassIndex(degrees, parts)]!);
}
/** The same in letters, for the rim of a dial: "SW". */
export function compassLetters(degrees: number, parts: 8 | 16 = 8): string {
  return (parts === 16 ? SHORT_16 : SHORT_8)[compassIndex(degrees, parts)]!;
}

export type WindRoseData = {
  /** One for each direction, north first, clockwise. `share` is its part of all readings, 0 to 1. `name` is the English word: say it with `t(name)`. */
  buckets: { name: string; letters: string; count: number; share: number }[];
  total: number;
  /** The direction with the most readings; of two the same, the first clockwise from north. */
  top: { name: string; letters: string; count: number; share: number } | null;
};
/** How often each direction was read, from readings in degrees. What is not a number is left out. */
export function windRose(degrees: readonly number[], parts: 8 | 16 = 8): WindRoseData {
  const counts = Array.from({ length: parts }, () => 0);
  let total = 0;
  for (const d of degrees) {
    if (!Number.isFinite(d)) continue;
    counts[compassIndex(d, parts)]!++;
    total++;
  }
  const buckets = counts.map((count, i) => ({ name: (parts === 16 ? DIRECTIONS_16 : DIRECTIONS_8)[i]!, letters: (parts === 16 ? SHORT_16 : SHORT_8)[i]!, count, share: total === 0 ? 0 : count / total }));
  const top = total === 0 ? null : buckets.reduce((a, b) => (b.count > a.count ? b : a));
  return { buckets, total, top };
}
/** A wind rose in a sentence: "Mostly from the south-west (42%)". */
export function windSummary(rose: WindRoseData, t: UiWords = englishWords): string {
  if (!rose.top) return t("No direction arrived in this time");
  const percent = Math.round(rose.top.share * 100);
  if (rose.top.count === rose.total) return t("Always from the {direction}", { direction: t(rose.top.name) });
  return t("Mostly from the {direction} ({percent}%)", { direction: t(rose.top.name), percent });
}
/** One petal of a wind rose: a wedge from the middle, `length` long (0 to 1 of the radius), pointing at direction `index`. */
export function petalPath(index: number, parts: number, length: number, radius: number, centre: number): string {
  const r = share01(length) * radius;
  if (r <= 0) return "";
  const half = (Math.PI / parts) * 0.8;
  const mid = (index * 2 * Math.PI) / parts;
  const at = (angle: number) => `${(centre + r * Math.sin(angle)).toFixed(1)} ${(centre - r * Math.cos(angle)).toFixed(1)}`;
  return `M${centre} ${centre} L${at(mid - half)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${at(mid + half)} Z`;
}

/** A stretch of time in words: "45 seconds", "3 hours 20 minutes", "2 days 4 hours". Two parts at most. */
export function spanText(ms: number, t: UiWords = englishWords): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const say = (n: number, unit: "day" | "hour" | "minute" | "second") => unitText(n, unit, t);
  const parts: [number, "day" | "hour" | "minute" | "second"][] = [[Math.floor(seconds / 86_400), "day"], [Math.floor((seconds % 86_400) / 3600), "hour"], [Math.floor((seconds % 3600) / 60), "minute"], [seconds % 60, "second"]];
  const first = parts.findIndex(([n]) => n > 0);
  if (first < 0) return say(0, "second");
  const next = parts[first + 1];
  return [say(...parts[first]!), next && next[0] > 0 ? say(...next) : ""].filter(Boolean).join(" ");
}

/** A stretch on a timeline: on or off, or a word it said ("heating"). */
export type TimeSpan = { from: number; to: number; on: boolean | string };
export type TimelineData = {
  /** The stretches inside the time shown, cut at its ends, with where each sits in percent. Off stretches are left out. */
  spans: { from: number; to: number; on: true | string; left: number; width: number }[];
  /** How long each was on (the key "on") or said a word, longest first. */
  totals: { name: string; ms: number; times: number }[];
  /** How much of the time shown was on or said something, 0 to 1. */
  share: number;
};
export function timeline(spans: readonly TimeSpan[], from: number, to: number): TimelineData {
  if (!(to > from)) return { spans: [], totals: [], share: 0 };
  const cut: TimelineData["spans"] = [];
  const totals = new Map<string, { ms: number; times: number }>();
  let all = 0;
  for (const s of [...spans].sort((a, b) => a.from - b.from)) {
    if (s.on === false || s.on === "") continue;
    const [a, b] = [Math.max(from, s.from), Math.min(to, s.to)];
    if (!(b > a)) continue;
    cut.push({ from: a, to: b, on: s.on, left: ((a - from) / (to - from)) * 100, width: ((b - a) / (to - from)) * 100 });
    const name = s.on === true ? "on" : s.on;
    const was = totals.get(name) ?? { ms: 0, times: 0 };
    totals.set(name, { ms: was.ms + (b - a), times: was.times + 1 });
    all += b - a;
  }
  return { spans: cut, totals: [...totals].map(([name, t]) => ({ name, ...t })).sort((a, b) => b.ms - a.ms), share: share01(all / (to - from)) };
}
/** A timeline in a sentence: "On for 3 hours 20 minutes, 4 times" or "heating 2 hours, idle 40 minutes". */
export function timelineSummary(data: TimelineData, t: UiWords = englishWords): string {
  if (data.totals.length === 0) return t("Off the whole time");
  const only = data.totals[0]!;
  if (data.totals.length === 1 && only.name === "on") {
    if (data.share >= 1) return t("On the whole time");
    const time = spanText(only.ms, t);
    return only.times === 1 ? t("On for {time}, once", { time }) : t("On for {time}, {n} times", { time, n: only.times });
  }
  // A word the Thing said is its own; only "on" is ours to say.
  return data.totals.slice(0, 4).map((total) => `${total.name === "on" ? t("on") : total.name} ${spanText(total.ms, t)}`).join(", ");
}

const MONTHS = wordList("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December");
/** "December 2026". `month` is 1 to 12. */
export const monthName = (year: number, month: number, t: UiWords = englishWords): string => `${t(MONTHS[(((month - 1) % 12) + 12) % 12]!)} ${year}`;
/** The days of a month in rows of seven, Monday first. A cell before the 1st or after the last is null. `month` is 1 to 12. */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const days = new Date(year, month, 0).getDate();
  // getDay: Sunday is 0. Monday first: Monday is 0.
  const lead = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

/** What is left until a moment, in whole days, hours, minutes and seconds. `passed`: it is that moment or later. Null: not a moment at all. */
export function countdownParts(until: string | number | Date, now: number): { days: number; hours: number; minutes: number; seconds: number; passed: boolean } | null {
  const end = new Date(until).getTime();
  if (Number.isNaN(end)) return null;
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  return { days: Math.floor(left / 86_400), hours: Math.floor((left % 86_400) / 3600), minutes: Math.floor((left % 3600) / 60), seconds: left % 60, passed: end <= now };
}
/** A countdown in a sentence, for those who do not see the numbers: "2 days, 3 hours and 5 minutes left". */
export function countdownText(parts: { days: number; hours: number; minutes: number; seconds: number; passed: boolean }, t: UiWords = englishWords): string {
  if (parts.passed) return t("It is time.");
  const said = [parts.days > 0 ? unitText(parts.days, "day", t) : "", parts.hours > 0 ? unitText(parts.hours, "hour", t) : "", parts.minutes > 0 ? unitText(parts.minutes, "minute", t) : ""].filter(Boolean);
  // Seconds are said only in the last minute: a sentence that changes every second is no use to a listener.
  if (said.length === 0) return t("{time} left", { time: unitText(parts.seconds, "second", t) });
  return t("{time} left", { time: said.length > 1 ? t("{first} and {last}", { first: said.slice(0, -1).join(", "), last: said[said.length - 1]! }) : said[0]! });
}

/** The time and the day in a time zone ("Asia/Kolkata"): 14:05:09 and "Friday, 11 December". A zone nobody knows: the reader's own. */
export function zoneClock(at: number, timeZone?: string): { time: string; day: string; zone: string } {
  const read = (zone: string | undefined) => {
    const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: zone }).format(at);
    const day = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: zone }).format(at);
    return { time, day, zone: zone ?? "" };
  };
  try {
    return read(timeZone || undefined);
  } catch {
    return read(undefined);
  }
}
/** A time zone's name as people say it: "Asia/Kolkata" is "Kolkata", "America/New_York" is "New York". */
export const zonePlace = (timeZone: string): string => (timeZone.split("/").pop() ?? timeZone).replace(/_/g, " ");

/** Where on a picture a pointer is: 0 to 1 from its left and from its top, never outside it. */
export function pinPlace(clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number }): { x: number; y: number } | null {
  if (!(box.width > 0) || !(box.height > 0)) return null;
  const round = (n: number) => Math.round(share01(n) * 1000) / 1000;
  return { x: round((clientX - box.left) / box.width), y: round((clientY - box.top) / box.height) };
}
/** A pin moved by an arrow key: a hundredth of the picture, a twentieth with Shift. Null: not an arrow key. */
export function nudgePin(x: number, y: number, key: string, shift = false): { x: number; y: number } | null {
  const step = shift ? 0.05 : 0.01;
  const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[key];
  if (!by) return null;
  const round = (n: number) => Math.round(share01(n) * 1000) / 1000;
  return { x: round(x + by[0]!), y: round(y + by[1]!) };
}

/** How full a battery is, and what to call it: "low" under a fifth, "empty" under a twentieth. */
export function batteryState(value: number, low = 0, high = 100): { share: number; percent: number; state: "ok" | "low" | "empty" } {
  const share = gaugeShare(value, low, high);
  return { share, percent: Math.round(share * 100), state: share < 0.05 ? "empty" : share < 0.2 ? "low" : "ok" };
}

/** Horizontal bars for comparing: each value's start and width in percent. The scale starts at zero unless a value is below it. */
export function sideBars(values: readonly (number | null)[]): { left: number; width: number }[] {
  const known = values.filter((v): v is number => v !== null && Number.isFinite(v));
  const low = Math.min(0, ...known);
  const span = Math.max(0, ...known) - low || 1;
  const zero = ((0 - low) / span) * 100;
  return values.map((v) => {
    if (v === null || !Number.isFinite(v)) return { left: zero, width: 0 };
    const [a, b] = [((Math.min(v, 0) - low) / span) * 100, ((Math.max(v, 0) - low) / span) * 100];
    return { left: a, width: b - a };
  });
}

/** What a cell of a table of records shows, by its column's type. Nothing in it: an empty text. */
export function recordCell(type: "text" | "number" | "yes-no" | "date", value: unknown, t: UiWords = englishWords): string {
  if (value === null || value === undefined || value === "") return "";
  if (type === "yes-no") return value === true || value === "true" ? t("Yes") : t("No");
  if (type === "number") return typeof value === "number" && Number.isFinite(value) ? formatNumber(value) : String(value);
  if (type === "date") {
    // A day is a day everywhere: it is read as written, never moved by a time zone.
    const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    const month = SHORT_MONTHS[Number(day?.[2]) - 1];
    return day ? `${Number(day[3])} ${month ? t(month) : day[2]} ${day[1]}` : String(value);
  }
  return String(value);
}

/** An address a link may open: https only. Anything else (http, javascript:, a path) is null, and is shown as plain words. */
export function httpsOnly(href: string | null | undefined): string | null {
  if (typeof href !== "string") return null;
  try {
    const url = new URL(href.trim());
    return url.protocol === "https:" && url.hostname !== "" ? url.href : null;
  } catch {
    return null;
  }
}

/** What the document inside an "Your own HTML" frame says to the page, and the page to it. */
export const FRAME_READY = "boodskap:ready";
export const FRAME_HTML = "boodskap:html";
export const FRAME_VALUES = "boodskap:values";
/**
 * Whether a message is the frame saying it is ready. Only what comes from the frame's own window
 * counts: any other window (another frame, an opener, an extension) is not listened to, whatever it says.
 */
export function frameSaysReady(event: { source: unknown; data: unknown }, frameWindow: unknown): boolean {
  if (frameWindow === null || frameWindow === undefined || event.source !== frameWindow) return false;
  const data = event.data;
  return typeof data === "object" && data !== null && (data as { type?: unknown }).type === FRAME_READY;
}
/** What a sandbox may never hold for a person's own HTML: with it, the HTML would be the page itself. */
export const FRAME_SANDBOX = "allow-scripts";

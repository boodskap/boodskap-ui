// SPDX-License-Identifier: Apache-2.0
import type { LiveEvent } from "./live-client";

/**
 * What a screen holds about a Space's Things and their Signals, and how one live event changes it.
 * Pure, so it can be tested without a browser; the web app keeps it in React state.
 */

export type SignalType = "number" | "boolean" | "text" | "location" | "time";
export type SignalValue = number | boolean | string | { lat: number; lon: number };
export type SignalState = {
  thing: string;
  name: string;
  type: SignalType;
  unit: string | null;
  label: string | null;
  value: SignalValue | null;
  /** When the newest value came (ms). */
  at: number | null;
  mismatches: number;
  /** Numbers: the last hour, one point a minute, then each new value as it comes. */
  points: number[];
  /** Text: the latest lines, newest first. */
  lines: { at: number; text: string }[];
};
export type ThingState = {
  name: string;
  label: string | null;
  lastSeen: number | null;
  /** It holds a connection of its own open (MQTT, WebSocket). */
  connected: boolean;
  signals: SignalState[];
};
export const MAX_POINTS = 180;
export const MAX_LINES = 6;


/** One live event applied to what is on screen. Returns the same list when nothing changed. */
export function applyEvent(things: ThingState[], event: LiveEvent): ThingState[] {
  if (event.type === "message" || event.type === "board" || event.type === "command" || event.type === "alert" || event.type === "rule" || event.type === "usage" || event.type === "group" || event.type === "zone" || event.type === "zones" || event.type === "space") return things;
  const at = Date.parse(event.at);
  let thing = things.find((t) => t.name === event.thing);
  if (!thing) {
    thing = { name: event.thing, label: null, lastSeen: null, connected: false, signals: [] };
    things = [...things, thing].sort((a, b) => a.name.localeCompare(b.name));
  }
  let next: ThingState;
  if (event.type === "thing") {
    next = event.event === "appeared" ? thing : { ...thing, connected: event.event === "online", lastSeen: Math.max(thing.lastSeen ?? 0, at) };
  } else {
    const known = thing.signals.find((s) => s.name === event.signal);
    // A Signal keeps its first type: a number that arrives as text once is not put on the chart.
    if (known && known.type !== event.valueType && known.type !== "text") return things.map((t) => (t === thing ? { ...t, lastSeen: Math.max(t.lastSeen ?? 0, at) } : t));
    if (known && known.at !== null && at < known.at) return things;
    const base: SignalState = known ?? { thing: event.thing, name: event.signal, type: event.valueType, unit: event.unit, label: null, value: null, at: null, mismatches: 0, points: [], lines: [] };
    const value: SignalValue = base.type === "text" && typeof event.value !== "string" ? JSON.stringify(event.value) : event.value;
    const signal: SignalState = {
      ...base,
      value,
      at,
      points: typeof value === "number" ? [...base.points, value].slice(-MAX_POINTS) : base.points,
      lines: base.type === "text" || base.type === "time" ? [{ at, text: String(value) }, ...base.lines].slice(0, MAX_LINES) : base.lines,
    };
    const signals = known ? thing.signals.map((s) => (s === known ? signal : s)) : [...thing.signals, signal].sort((a, b) => a.name.localeCompare(b.name));
    next = { ...thing, lastSeen: event.calculated ? thing.lastSeen : Math.max(thing.lastSeen ?? 0, at), signals };
  }
  return next === thing ? things : things.map((t) => (t === thing ? next : t));
}


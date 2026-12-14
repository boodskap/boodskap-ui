// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import type { LiveEvent } from "./live-client";
import { MAX_LINES, MAX_POINTS, applyEvent, type ThingState } from "./live-state";

const at = (seconds: number) => new Date(Date.parse("2026-12-09T10:00:00Z") + seconds * 1000).toISOString();
const value = (thing: string, signal: string, v: unknown, seconds: number, valueType = typeof v === "number" ? "number" : typeof v === "boolean" ? "boolean" : typeof v === "object" ? "location" : "text", unit: string | null = null) =>
  ({ type: "value", id: `${seconds}.0`, thing, signal, valueType, unit, value: v, at: at(seconds) }) as LiveEvent;
const run = (events: LiveEvent[], from: ThingState[] = []) => events.reduce(applyEvent, from);

describe("applyEvent", () => {
  it("shows a Thing and its Signals the moment its first values arrive", () => {
    const things = run([
      { type: "thing", id: "1.0", thing: "probe", event: "appeared", at: at(0) },
      value("probe", "temperature_c", 21.5, 0, "number", "°C"),
      value("probe", "door", "open", 0),
      value("probe", "armed", true, 0),
      value("probe", "gps", { lat: 13.08, lon: 80.27 }, 0),
    ]);
    expect(things).toHaveLength(1);
    expect(things[0]).toMatchObject({ name: "probe", lastSeen: Date.parse(at(0)), connected: false });
    expect(things[0]!.signals.map((s) => [s.name, s.type, s.value, s.unit])).toEqual([
      ["armed", "boolean", true, null], ["door", "text", "open", null], ["gps", "location", { lat: 13.08, lon: 80.27 }, null], ["temperature_c", "number", 21.5, "°C"],
    ]);
  });

  it("moves the line and keeps the latest lines, newest first, within their limits", () => {
    const events = Array.from({ length: MAX_POINTS + 20 }, (_, n) => [value("t", "n", n, n), value("t", "log", `line ${n}`, n)]).flat();
    const [thing] = run(events);
    const n = thing!.signals.find((s) => s.name === "n")!;
    expect(n.value).toBe(MAX_POINTS + 19);
    expect(n.points).toHaveLength(MAX_POINTS);
    expect(n.points.at(-1)).toBe(MAX_POINTS + 19);
    const log = thing!.signals.find((s) => s.name === "log")!;
    expect(log.lines).toHaveLength(MAX_LINES);
    expect(log.lines[0]!.text).toBe(`line ${MAX_POINTS + 19}`);
  });

  it("keeps a number a number when text arrives, but notes the Thing was heard from", () => {
    const things = run([value("t", "level", 21.5, 0), value("t", "level", "error", 30)]);
    expect(things[0]!.signals[0]).toMatchObject({ type: "number", value: 21.5, points: [21.5] });
    expect(things[0]!.lastSeen).toBe(Date.parse(at(30)));
  });

  it("ignores a value older than the one on screen, and whole messages", () => {
    const now = run([value("t", "n", 2, 10)]);
    expect(applyEvent(now, value("t", "n", 1, 5))).toBe(now);
    expect(applyEvent(now, { type: "message", id: "9.9", thing: "t", via: "http", payload: "{}", at: at(11) })).toBe(now);
  });

  it("follows a Thing's own connection opening and closing", () => {
    const online = run([{ type: "thing", id: "1.0", thing: "meter", event: "online", at: at(0) }]);
    expect(online[0]).toMatchObject({ name: "meter", connected: true });
    expect(applyEvent(online, { type: "thing", id: "2.0", thing: "meter", event: "offline", at: at(60) })[0]).toMatchObject({ connected: false, lastSeen: Date.parse(at(60)) });
  });

  it("leaves other Things exactly as they were, so only what changed is drawn again", () => {
    const before = run([value("a", "n", 1, 0), value("b", "n", 1, 0)]);
    const after = applyEvent(before, value("a", "n", 2, 1));
    expect(after.find((t) => t.name === "b")).toBe(before.find((t) => t.name === "b"));
    expect(after.find((t) => t.name === "a")).not.toBe(before.find((t) => t.name === "a"));
  });

  it("keeps up with 40 Signals at 10 messages a second: a minute of it applies in well under a second", () => {
    const events: LiveEvent[] = [];
    for (let message = 0; message < 600; message++) for (let s = 0; s < 40; s++) events.push(value("busy", `s${s}`, message + s / 100, message / 10));
    const began = performance.now();
    // As the screen does it: a frame's worth of events at a time.
    let things: ThingState[] = [];
    for (let i = 0; i < events.length; i += 7) things = events.slice(i, i + 7).reduce(applyEvent, things);
    const ms = performance.now() - began;
    expect(things[0]!.signals).toHaveLength(40);
    expect(things[0]!.signals[0]!.points).toHaveLength(MAX_POINTS);
    expect(ms).toBeLessThan(1000);
  });
});

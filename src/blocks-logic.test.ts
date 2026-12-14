// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import {
  FRAME_SANDBOX, batteryState, compassIndex, compassLetters, compassWord, countdownParts, countdownText, frameSaysReady, httpsOnly, monthGrid, monthName, nudgePin, petalPath,
  pinPlace, recordCell, share01, sideBars, spanText, timeline, timelineSummary, turn360, windRose, windSummary, zoneClock, zonePlace,
} from "./logic";

describe("compass", () => {
  it("says a direction in words, north at 0 and clockwise", () => {
    const table: [number, string, string][] = [
      [0, "north", "N"], [44, "north-east", "NE"], [90, "east", "E"], [135, "south-east", "SE"], [180, "south", "S"], [225, "south-west", "SW"], [270, "west", "W"], [315, "north-west", "NW"],
      [337.4, "north-west", "NW"], [337.6, "north", "N"], [359, "north", "N"], [360, "north", "N"], [-90, "west", "W"], [725, "north", "N"],
    ];
    for (const [degrees, word, letters] of table) {
      expect(compassWord(degrees), String(degrees)).toBe(word);
      expect(compassLetters(degrees), String(degrees)).toBe(letters);
    }
  });
  it("knows sixteen directions too", () => {
    expect(compassWord(22.5, 16)).toBe("north-north-east");
    expect(compassLetters(202, 16)).toBe("SSW");
    expect(compassIndex(359, 16)).toBe(0);
  });
  it("brings any number of degrees into one turn", () => {
    expect(turn360(-10)).toBe(350);
    expect(turn360(370)).toBe(10);
    expect(turn360(360)).toBe(0);
  });
});

describe("windRose", () => {
  it("counts readings by direction and names the one they mostly came from", () => {
    const rose = windRose([220, 225, 230, 200, 90, 0, 359, Number.NaN]);
    expect(rose.total).toBe(7);
    expect(rose.buckets).toHaveLength(8);
    expect(rose.buckets.map((b) => b.count)).toEqual([2, 0, 1, 0, 1, 3, 0, 0]);
    expect(rose.buckets.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1, 10);
    expect(rose.top?.name).toBe("south-west");
    expect(windSummary(rose)).toBe("Mostly from the south-west (43%)");
  });
  it("has sixteen buckets when asked, and says so when there is nothing or only one direction", () => {
    expect(windRose([10, 20, 30], 16).buckets.map((b) => b.count).slice(0, 3)).toEqual([1, 2, 0]);
    expect(windSummary(windRose([]))).toBe("No direction arrived in this time");
    expect(windRose([]).top).toBeNull();
    expect(windSummary(windRose([180, 181]))).toBe("Always from the south");
  });
  it("draws a petal from the middle toward its direction, and none for nothing", () => {
    expect(petalPath(0, 8, 0, 70, 100)).toBe("");
    const north = petalPath(0, 8, 1, 70, 100);
    expect(north.startsWith("M100 100 L")).toBe(true);
    // North points up: both outer corners are above the middle.
    const [, x1, y1, x2, y2] = /L([\d.]+) ([\d.]+) A[\d. ]+ 0 0 1 ([\d.]+) ([\d.]+) Z$/.exec(north)!.map(Number);
    expect(y1).toBeLessThan(100);
    expect(y2).toBe(y1);
    // One corner on each side of the middle, the same distance from it.
    expect(x1! + x2!).toBeCloseTo(200, 0);
    expect(x1).toBeLessThan(100);
    // East points right.
    expect(Number(/L([\d.]+) /.exec(petalPath(2, 8, 1, 70, 100))![1])).toBeGreaterThan(100);
    // A longer petal reaches further.
    expect(petalPath(2, 8, 0.5, 70, 100)).toContain("A35.0 35.0");
  });
});

describe("timeline", () => {
  const hour = 3_600_000;
  it("cuts stretches at the ends of the time shown and says how long it was on", () => {
    const data = timeline([{ from: -hour, to: hour, on: true }, { from: hour, to: 2 * hour, on: false }, { from: 2 * hour, to: 2.5 * hour, on: true }, { from: 9 * hour, to: 12 * hour, on: true }], 0, 10 * hour);
    expect(data.spans.map((s) => [s.left, s.width])).toEqual([[0, 10], [20, 5], [90, 10]]);
    expect(data.totals).toEqual([{ name: "on", ms: 2.5 * hour, times: 3 }]);
    expect(data.share).toBeCloseTo(0.25, 10);
    expect(timelineSummary(data)).toBe("On for 2 hours 30 minutes, 3 times");
  });
  it("says off or on the whole time", () => {
    expect(timelineSummary(timeline([{ from: 0, to: hour, on: false }], 0, hour))).toBe("Off the whole time");
    expect(timelineSummary(timeline([{ from: -5, to: 2 * hour, on: true }], 0, hour))).toBe("On the whole time");
    expect(timelineSummary(timeline([{ from: 0, to: hour / 2, on: true }], 0, hour))).toBe("On for 30 minutes, once");
    expect(timeline([{ from: 0, to: 1, on: true }], 5, 5)).toEqual({ spans: [], totals: [], share: 0 });
  });
  it("adds up words, the longest first", () => {
    const data = timeline([{ from: 0, to: hour, on: "idle" }, { from: hour, to: 4 * hour, on: "heating" }, { from: 4 * hour, to: 5 * hour, on: "idle" }, { from: 5 * hour, to: 6 * hour, on: "" }], 0, 6 * hour);
    expect(data.totals.map((t) => t.name)).toEqual(["heating", "idle"]);
    expect(timelineSummary(data)).toBe("heating 3 hours, idle 2 hours");
  });
  it("says a stretch of time in at most two parts", () => {
    expect(spanText(0)).toBe("0 seconds");
    expect(spanText(45_000)).toBe("45 seconds");
    expect(spanText(60_000)).toBe("1 minute");
    expect(spanText(3 * hour + 20 * 60_000 + 5000)).toBe("3 hours 20 minutes");
    expect(spanText(50 * hour)).toBe("2 days 2 hours");
    expect(spanText(24 * hour)).toBe("1 day");
  });
});

describe("monthGrid", () => {
  it("lays a month out in weeks that start on Monday", () => {
    // 1 December 2026 is a Tuesday.
    const december = monthGrid(2026, 12);
    expect(december[0]).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(december).toHaveLength(5);
    expect(december[4]).toEqual([28, 29, 30, 31, null, null, null]);
    expect(december.flat().filter((d) => d !== null)).toHaveLength(31);
    // February 2027 starts on a Monday and is four whole weeks.
    expect(monthGrid(2027, 2)).toHaveLength(4);
    expect(monthGrid(2027, 2)[0]![0]).toBe(1);
    expect(monthGrid(2028, 2).flat().filter((d) => d !== null)).toHaveLength(29);
    expect(monthName(2026, 12)).toBe("December 2026");
  });
});

describe("countdown", () => {
  const until = "2026-12-31T23:59:00Z";
  const end = Date.parse(until);
  it("splits what is left into days, hours, minutes and seconds", () => {
    expect(countdownParts(until, end - ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5, passed: false });
    expect(countdownParts(until, end - 500)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 1, passed: false });
    expect(countdownParts(end, end - 61_000)).toMatchObject({ minutes: 1, seconds: 1 });
  });
  it("has passed at the moment itself and after it, and never counts below zero", () => {
    expect(countdownParts(until, end)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, passed: true });
    expect(countdownParts(until, end + 9_000_000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0, passed: true });
    expect(countdownParts("not a day", end)).toBeNull();
  });
  it("says it in a sentence, seconds only in the last minute", () => {
    expect(countdownText({ days: 2, hours: 3, minutes: 5, seconds: 9, passed: false })).toBe("2 days, 3 hours and 5 minutes left");
    expect(countdownText({ days: 0, hours: 1, minutes: 0, seconds: 9, passed: false })).toBe("1 hour left");
    expect(countdownText({ days: 0, hours: 0, minutes: 0, seconds: 9, passed: false })).toBe("9 seconds left");
    expect(countdownText({ days: 0, hours: 0, minutes: 0, seconds: 0, passed: true })).toBe("It is time.");
  });
});

describe("zoneClock", () => {
  const at = Date.parse("2026-12-11T08:35:09Z");
  it("gives the time and the day of a place", () => {
    expect(zoneClock(at, "Asia/Kolkata")).toMatchObject({ time: "14:05:09", day: "Friday 11 December" });
    expect(zoneClock(at, "America/New_York").time).toBe("03:35:09");
    expect(zoneClock(Date.parse("2026-12-11T23:30:00Z"), "Asia/Kolkata").day).toBe("Saturday 12 December");
  });
  it("falls back to the reader's own for a zone nobody knows", () => {
    expect(zoneClock(at, "Mars/Olympus").time).toMatch(/^\d\d:\d\d:09$/);
    expect(zoneClock(at).zone).toBe("");
  });
  it("names a place as people say it", () => {
    expect(zonePlace("America/New_York")).toBe("New York");
    expect(zonePlace("UTC")).toBe("UTC");
  });
});

describe("floor plan pins", () => {
  const box = { left: 100, top: 50, width: 400, height: 200 };
  it("finds where on the picture a pointer is", () => {
    expect(pinPlace(300, 150, box)).toEqual({ x: 0.5, y: 0.5 });
    expect(pinPlace(100, 50, box)).toEqual({ x: 0, y: 0 });
    expect(pinPlace(233, 117, box)).toEqual({ x: 0.333, y: 0.335 });
  });
  it("never leaves the picture", () => {
    expect(pinPlace(-999, 9999, box)).toEqual({ x: 0, y: 1 });
    expect(pinPlace(501, 49, box)).toEqual({ x: 1, y: 0 });
    expect(pinPlace(10, 10, { left: 0, top: 0, width: 0, height: 0 })).toBeNull();
  });
  it("moves a pin with the arrow keys, further with Shift, and stops at the edge", () => {
    expect(nudgePin(0.5, 0.5, "ArrowRight")).toEqual({ x: 0.51, y: 0.5 });
    expect(nudgePin(0.5, 0.5, "ArrowUp", true)).toEqual({ x: 0.5, y: 0.45 });
    expect(nudgePin(0.995, 0, "ArrowRight")).toEqual({ x: 1, y: 0 });
    expect(nudgePin(0, 0, "ArrowLeft", true)).toEqual({ x: 0, y: 0 });
    expect(nudgePin(0.5, 0.5, "Enter")).toBeNull();
  });
  it("keeps a share between 0 and 1", () => {
    expect([share01(-3), share01(0.25), share01(7), share01(Number.NaN)]).toEqual([0, 0.25, 1, 0]);
  });
});

describe("battery, bars and cells", () => {
  it("a battery is low under a fifth and empty under a twentieth", () => {
    expect(batteryState(80)).toEqual({ share: 0.8, percent: 80, state: "ok" });
    expect(batteryState(20).state).toBe("ok");
    expect(batteryState(19).state).toBe("low");
    expect(batteryState(4).state).toBe("empty");
    expect(batteryState(3.7, 3.0, 4.2)).toMatchObject({ percent: 58, state: "ok" });
    expect(batteryState(150).percent).toBe(100);
  });
  it("bars to compare start at zero, or below it when a value is", () => {
    expect(sideBars([10, 5, null])).toEqual([{ left: 0, width: 100 }, { left: 0, width: 50 }, { left: 0, width: 0 }]);
    expect(sideBars([10, -10])).toEqual([{ left: 50, width: 50 }, { left: 0, width: 50 }]);
    expect(sideBars([null])).toEqual([{ left: 0, width: 0 }]);
  });
  it("a record's cell is shown by its column's type", () => {
    expect(recordCell("text", "Asha")).toBe("Asha");
    expect(recordCell("number", 12345.5)).toBe("12,345.5");
    expect(recordCell("yes-no", true)).toBe("Yes");
    expect(recordCell("yes-no", false)).toBe("No");
    expect(recordCell("date", "2026-12-03")).toBe("3 Dec 2026");
    expect(recordCell("date", "2026-12-03T00:00:00Z")).toBe("3 Dec 2026");
    expect(recordCell("date", "soon")).toBe("soon");
    for (const type of ["text", "number", "yes-no", "date"] as const) expect(recordCell(type, null)).toBe("");
  });
});

describe("httpsOnly", () => {
  it("lets an https address through and nothing else", () => {
    expect(httpsOnly("https://example.org/a?b=1")).toBe("https://example.org/a?b=1");
    expect(httpsOnly("  https://example.org  ")).toBe("https://example.org/");
    for (const no of ["http://example.org", "javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,<p>x", "/space/x", "//example.org", "example.org", "ftp://example.org", "https://", "", null, undefined]) {
      expect(httpsOnly(no), String(no)).toBeNull();
    }
  });
});

describe("the frame of a person's own HTML", () => {
  const inside = { name: "the frame's window" };
  it("hears 'ready' only from the frame's own window", () => {
    expect(frameSaysReady({ source: inside, data: { type: "boodskap:ready" } }, inside)).toBe(true);
    // The same words from any other window are not listened to.
    expect(frameSaysReady({ source: { name: "another window" }, data: { type: "boodskap:ready" } }, inside)).toBe(false);
    expect(frameSaysReady({ source: null, data: { type: "boodskap:ready" } }, inside)).toBe(false);
    // Before the frame is there, nothing is from it: not even a message with no source.
    expect(frameSaysReady({ source: null, data: { type: "boodskap:ready" } }, null)).toBe(false);
    expect(frameSaysReady({ source: undefined, data: { type: "boodskap:ready" } }, undefined)).toBe(false);
  });
  it("hears nothing else from it", () => {
    for (const data of [{ type: "boodskap:html", html: "<p>" }, { type: "ready" }, "boodskap:ready", null, 7, {}]) {
      expect(frameSaysReady({ source: inside, data }, inside)).toBe(false);
    }
  });
  it("its sandbox lets scripts run and nothing more", () => {
    expect(FRAME_SANDBOX).toBe("allow-scripts");
  });
});

// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { cn, decimalsOf, formatNumber, linePath, meter, tween } from "./logic";

describe("meter", () => {
  it("is ok below 80%, near from 80% and over at the limit", () => {
    expect(meter(0, 1000)).toEqual({ percent: 0, state: "ok" });
    expect(meter(799, 1000)).toEqual({ percent: 80, state: "ok" });
    expect(meter(800, 1000)).toEqual({ percent: 80, state: "near" });
    expect(meter(1000, 1000)).toEqual({ percent: 100, state: "over" });
    expect(meter(5000, 1000)).toEqual({ percent: 100, state: "over" });
  });
  it("copes with a limit of zero and with nonsense", () => {
    expect(meter(0, 0)).toEqual({ percent: 0, state: "ok" });
    expect(meter(1, 0)).toEqual({ percent: 100, state: "over" });
    expect(meter(-5, 10)).toEqual({ percent: 0, state: "ok" });
  });
});

describe("tween", () => {
  it("starts at the old value, ends at the new one and never overshoots", () => {
    expect(tween(10, 20, 0)).toBe(10);
    expect(tween(10, 20, 1)).toBe(20);
    expect(tween(10, 20, 7)).toBe(20);
    expect(tween(10, 20, -1)).toBe(10);
    let last = 10;
    for (let p = 0; p <= 1; p += 0.05) {
      const v = tween(10, 20, p);
      expect(v).toBeGreaterThanOrEqual(last);
      expect(v).toBeLessThanOrEqual(20);
      last = v;
    }
  });
  it("moves down as well as up", () => {
    expect(tween(20, 10, 0.5)).toBeLessThan(20);
    expect(tween(20, 10, 0.5)).toBeGreaterThan(10);
  });
});

describe("numbers", () => {
  it("keeps the decimals of the value", () => {
    expect(decimalsOf(24)).toBe(0);
    expect(decimalsOf(24.6)).toBe(1);
    expect(decimalsOf(1.23456)).toBe(3);
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber(24.64, 1)).toBe("24.6");
  });
});

describe("linePath", () => {
  it("puts points one step apart and inside the height", () => {
    expect(linePath([], 10, 40)).toBe("");
    expect(linePath([1, 3, 2], 10, 40)).toBe("M0.0 36.0 L10.0 4.0 L20.0 20.0");
    expect(linePath([5, 5], 10, 40)).toBe("M0.0 36.0 L10.0 36.0");
  });
});

describe("cn", () => {
  it("joins what is there", () => expect(cn("a", false, undefined, "b")).toBe("a b"));
});

describe("how long ago", () => {
  it("says it the way a person would", async () => {
    const { agoText } = await import("./logic");
    expect([0, 9_000, 10_000, 59_000, 60_000, 5 * 60_000 + 20_000, 3_600_000, 2 * 3_600_000, 86_400_000, 3 * 86_400_000].map(agoText)).toEqual([
      "just now", "just now", "10 seconds ago", "59 seconds ago", "1 minute ago", "5 minutes ago", "1 hour ago", "2 hours ago", "1 day ago", "3 days ago",
    ]);
  });
  it("says a Thing stopped after two quiet minutes, and when", async () => {
    const { sendingState } = await import("./logic");
    const now = 1_000_000_000;
    expect(sendingState(now - 5_000, now)).toEqual({ sending: true, text: "Sending now" });
    expect(sendingState(now - 119_000, now).sending).toBe(true);
    expect(sendingState(now - 120_000, now)).toEqual({ sending: false, text: "Stopped sending 2 minutes ago" });
    expect(sendingState(now - 5 * 60_000, now).text).toBe("Stopped sending 5 minutes ago");
    expect(sendingState(null, now)).toEqual({ sending: false, text: "Has not sent anything yet" });
    // A Thing that holds a connection open is there, however quiet.
    expect(sendingState(now - 3_600_000, now, true).sending).toBe(true);
  });
});

describe("map tiles", () => {
  it("finds the squares around a place and where the place is among them", async () => {
    const { mapTiles } = await import("./logic");
    const { tiles, pin } = mapTiles(13.0827, 80.2707, 14);
    expect(tiles).toHaveLength(9);
    // Chennai at zoom 14: checked against the usual slippy-map formula.
    expect(tiles[4]).toMatchObject({ z: 14, x: 11845, y: 7591 });
    expect(pin.left).toBeGreaterThan(33.3);
    expect(pin.left).toBeLessThan(66.7);
    expect(pin.top).toBeGreaterThan(33.3);
    expect(pin.top).toBeLessThan(66.7);
    // The edges of the world do not break it.
    for (const [lat, lon] of [[89.9, 179.99], [-89.9, -180], [0, 0]] as const) {
      const edge = mapTiles(lat, lon, 3);
      expect(edge.tiles.every((t) => t.x >= 0 && t.x < 8 && t.y >= 0 && t.y < 8)).toBe(true);
      expect(edge.pin.top).toBeGreaterThanOrEqual(0);
      expect(edge.pin.top).toBeLessThanOrEqual(100);
    }
  });
});

describe("friendly names", () => {
  it("turns the name a Thing sends into one people read, without saying the unit twice", async () => {
    const { friendlyName } = await import("./logic");
    expect(friendlyName("temperature_c", "°C")).toBe("Temperature");
    expect(friendlyName("humidity_percent", "%")).toBe("Humidity");
    expect(friendlyName("wind_kmh", "km/h")).toBe("Wind");
    expect(friendlyName("door_open")).toBe("Door open");
    expect(friendlyName("gps.lat")).toBe("Gps lat");
    expect(friendlyName("batteryLevel")).toBe("Battery level");
    // No unit known: the last word may mean something, so it stays. A name that is only a unit stays too.
    expect(friendlyName("vitamin_c")).toBe("Vitamin c");
    expect(friendlyName("c", "°C")).toBe("C");
    expect(friendlyName("temperature")).toBe("Temperature");
    expect(friendlyName("___")).toBe("___");
  });
});

describe("chart maths", () => {
  it("places a value on a gauge and draws its arc", async () => {
    const { gaugeShare, gaugeArc } = await import("./logic");
    expect([gaugeShare(50, 0, 100), gaugeShare(-5, 0, 100), gaugeShare(500, 0, 100), gaugeShare(15, 10, 20), gaugeShare(1, 5, 5)]).toEqual([0.5, 0, 1, 0.5, 0]);
    // Half way round a 160-wide gauge with a 14 stroke ends at the top middle.
    expect(gaugeArc(0.5, 160, 14)).toBe("M7.0 80.0 A73.0 73.0 0 0 1 80.0 7.0");
    expect(gaugeArc(1, 160, 14)).toBe("M7.0 80.0 A73.0 73.0 0 0 1 153.0 80.0");
  });

  it("draws bars from zero, so twice the value is twice the height", async () => {
    const { barShapes } = await import("./logic");
    const [a, b, none, c] = barShapes([10, 20, null, 0], 400, 100, 0);
    expect([a!.h, b!.h]).toEqual([50, 100]);
    expect(b!.y).toBe(0);
    expect(none!.w).toBe(0);
    // Zero is still a sliver, and each bar has its own slot.
    expect(c!.h).toBe(1);
    expect([a!.x, b!.x, c!.x]).toEqual([0, 100, 300]);
    // Below zero hangs down from the zero line.
    const [up, down] = barShapes([10, -10], 200, 100, 0);
    expect([up!.y, up!.h, down!.y, down!.h]).toEqual([0, 50, 50, 50]);
    expect(barShapes([null, null], 100, 100).every((s) => s.w === 0)).toBe(true);
  });

  it("places a line's points by time, with the band between lowest and highest", async () => {
    const { timePath } = await import("./logic");
    const path = timePath([{ at: 0, value: 10, min: 5, max: 15 }, { at: 50, value: 20, min: 20, max: 25 }, { at: 100, value: 5, min: 5, max: 5 }], 0, 100, 200, 100, 0);
    expect(path.low).toBe(5);
    expect(path.high).toBe(25);
    expect(path.line).toBe("M0.0 75.0 L100.0 25.0 L200.0 100.0");
    expect(path.band).toBe("M0.0 50.0 L100.0 0.0 L200.0 100.0 L200.0 100.0 L100.0 25.0 L0.0 100.0 Z");
    expect(timePath([{ at: 0, value: 1 }, { at: 10, value: 2 }], 0, 10, 100, 100).band).toBe("");
    expect(timePath([], 0, 10, 100, 100)).toEqual({ line: "", band: "", low: 0, high: 0 });
    // Points that all have the same value still draw, in the middle band of the height.
    expect(timePath([{ at: 0, value: 3 }, { at: 10, value: 3 }], 0, 10, 100, 100, 0).line).toBe("M0.0 100.0 L100.0 100.0");
  });

  it("turns a pointer's travel into whole cells", async () => {
    const { cellsMoved } = await import("./logic");
    // 1,200 wide with a 12 gap: a column step is 101 px; a row step is 100 px.
    expect(cellsMoved(101, 100, 1200, 12, 88, 12)).toEqual({ dx: 1, dy: 1 });
    expect(cellsMoved(40, -40, 1200, 12, 88, 12)).toEqual({ dx: 0, dy: -0 });
    expect(cellsMoved(-260, 449, 1200, 12, 88, 12)).toEqual({ dx: -3, dy: 4 });
  });

  it("writes the ends of a chart's time as people say them", async () => {
    const { axisTime } = await import("./logic");
    const at = new Date(2026, 11, 3, 9, 5).getTime();
    expect(axisTime(at, 3_600_000)).toBe("09:05");
    expect(axisTime(at, 7 * 86_400_000)).toBe("Thu 09:05");
    expect(axisTime(at, 30 * 86_400_000)).toBe("3 Dec");
  });
});

describe("bars over time", () => {
  it("has a bar for every step, empty where nothing arrived", async () => {
    const { fillBars } = await import("./logic");
    const hour = 3_600_000;
    const from = 10 * hour;
    const bars = fillBars([{ at: 10 * hour, value: 4 }, { at: 12 * hour, value: 6 }], from, from + 4 * hour, hour);
    expect(bars.map((b) => b.value)).toEqual([4, null, 6, null]);
    expect(bars).toHaveLength(4);
    // The clock of whoever looks: in a half-hour time zone an hour that starts on the hour elsewhere starts at :30.
    expect(bars[0]!.name).toMatch(/^\d\d:[03]0$/);
    expect(fillBars([], 0, 30 * 86_400_000, 86_400_000)).toHaveLength(30);
  });

  it("lays a week of values out by day and hour (spec 038)", async () => {
    const { heatWeek, heatLevel } = await import("./logic");
    // Thursday 10 December 2026, half past two in the afternoon, wherever this runs.
    const to = new Date(2026, 11, 10, 14, 30).getTime();
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
    const week = heatWeek([{ at: at(4, 0), value: 2 }, { at: at(7, 9), value: 10 }, { at: at(10, 14), value: 6 }, { at: at(3, 23), value: 99 }, { at: at(10, 14) + 60_000, value: 8 }], to);
    // Seven days, the last one today; each has 24 hours.
    expect(week.days.map((d) => d.name)).toEqual(["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]);
    expect(week.days.every((d) => d.hours.length === 24)).toBe(true);
    expect(week.days[0]!.hours[0]).toBe(2);
    expect(week.days[3]!.hours[9]).toBe(10);
    // Two values in one hour: the newer one.
    expect(week.days[6]!.hours[14]).toBe(8);
    // Before the week began: left out. An hour with nothing: null.
    expect(week.days.flatMap((d) => d.hours).filter((v) => v !== null)).toEqual([2, 10, 8]);
    expect([week.low, week.high, week.count]).toEqual([2, 10, 3]);
    expect(week.top).toEqual({ day: "Mon", hour: 9, value: 10 });
    expect(heatWeek([], to).count).toBe(0);
    // Five steps from the lowest to the highest; all the same is the middle.
    expect([2, 3.5, 6, 8.5, 10].map((v) => heatLevel(v, 2, 10))).toEqual([1, 1, 3, 5, 5]);
    expect(heatLevel(4, 4, 4)).toBe(3);
  });
});


import { fitWindow, fromWindow, moveWindow, onWindow, windowMetres, windowTiles } from "./logic";
describe("a map window", () => {
  const view = { lat: 10.5, lon: 20.5, zoom: 8 };
  it("puts its middle in the middle, and finds the place under a point again", () => {
    expect(onWindow(view, { lat: 10.5, lon: 20.5 })).toEqual({ left: 50, top: 50 });
    const at = onWindow(view, { lat: 11, lon: 21 });
    expect(at.left).toBeGreaterThan(50);
    expect(at.top).toBeLessThan(50);
    const back = fromWindow(view, at.left, at.top);
    expect([back.lat, back.lon]).toEqual([11, 21]);
  });
  it("is covered by tiles, three across", () => {
    const tiles = windowTiles(view);
    expect(tiles.length).toBeGreaterThanOrEqual(9);
    expect(tiles.every((t) => t.z === 8 && t.left > -34 && t.left < 100)).toBe(true);
    expect(Math.round(windowMetres({ lat: 0, lon: 0, zoom: 0 }))).toBe(120225050);
  });
  it("fits what must be seen, and moves", () => {
    const fit = fitWindow([{ lat: 10, lon: 20 }, { lat: 11, lon: 21 }]);
    expect(fit.zoom).toBe(9);
    for (const p of [{ lat: 10, lon: 20 }, { lat: 11, lon: 21 }]) {
      const at = onWindow(fit, p);
      expect(at.left >= 0 && at.left <= 100 && at.top >= 0 && at.top <= 100).toBe(true);
    }
    expect(fitWindow([])).toEqual({ lat: 20, lon: 0, zoom: 2 });
    expect(fitWindow([{ lat: 1, lon: 2 }]).zoom).toBe(17);
    expect(moveWindow(view, { zoom: 1 }).zoom).toBe(9);
    expect(moveWindow({ ...view, zoom: 18 }, { zoom: 1 }).zoom).toBe(18);
    expect(moveWindow(view, { dx: 0.5 }).lon).toBeGreaterThan(20.5);
    expect(moveWindow(view, { dy: 0.5 }).lat).toBeLessThan(10.5);
  });
});

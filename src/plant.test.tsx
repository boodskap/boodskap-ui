// SPDX-License-Identifier: Apache-2.0
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AlarmLight, DrawingBoard, Fan, Heater, Lamp, Motor, Pipe, PlantLabel, Pump, Tank, Valve } from "./index";
import { themeCss } from "./tokens";

/** Spec 070: the parts of a plant, and the drawing they are placed on. */
const clean = (out: string) => expect(out).not.toMatch(/#[0-9a-fA-F]{3,8}\b|style="/);

describe("Tank", () => {
  it("at 40% shows 40% full and the number", () => {
    const out = html(<Tank label="Ground tank" fill={40} />);
    expect(out).toContain('data-fill="40"');
    expect(out).toContain('aria-label="Ground tank: 40% full"');
    expect(out).toContain(">40%<");
    // The water is 40% of the room inside (108 of 120), standing on the bottom.
    expect(out).toMatch(/<rect data-water="true" x="6" y="70.8" width="52" height="43.2"/);
    expect(out).toContain("text-primary");
    clean(out);
  });
  it("says the value too when it is not the percent itself", () => {
    const out = html(<Tank label="Water" fill={72.4} value="1,450 L" />);
    expect(out).toContain('aria-label="Water: 1,450 L, 72% full"');
    expect(out).toContain(">72%<");
    expect(out).toContain(">1,450 L<");
    expect(html(<Tank label="Water" fill={40} value="40 %" />)).toContain('aria-label="Water: 40% full"');
  });
  it("is empty with a dash when nothing arrived, and never over the top", () => {
    const none = html(<Tank label="New tank" fill={null} />);
    expect(none).toContain('data-fill=""');
    expect(none).toContain('aria-label="New tank: no value yet"');
    expect(none).toContain("—");
    expect(none).not.toContain("data-water");
    expect(html(<Tank label="t" fill={250} />)).toContain('data-fill="100"');
    expect(html(<Tank label="t" fill={-5} />)).toContain('data-fill="0"');
    expect(html(<Tank label="t" fill={40} stale />)).not.toContain("text-primary");
  });
});

describe("Pipe", () => {
  it("flows with dashes that run its way, and says so in words", () => {
    const right = html(<Pipe label="To the roof" flowing />);
    expect(right).toContain('aria-label="To the roof: flowing"');
    expect(right).toContain('data-flowing="true"');
    expect(right).toMatch(/class="[^"]*ui-flow"/);
    expect(html(<Pipe label="p" flowing dir="left" />)).toContain("ui-flow-back");
    const up = html(<Pipe label="p" flowing dir="up" />);
    expect(up).toContain('viewBox="0 0 20 100"');
    expect(up).toContain("ui-flow-back");
    expect(html(<Pipe label="p" flowing dir="down" />)).toMatch(/class="[^"]*ui-flow"/);
    clean(right);
  });
  it("is empty when still: told by shape and words, not by colour", () => {
    const still = html(<Pipe label="To the roof" flowing={false} />);
    expect(still).toContain('aria-label="To the roof: still"');
    expect(still).not.toContain("ui-flow");
    expect(still).not.toContain("<path");
  });
  it("stops moving for people who asked for less motion", () => {
    expect(themeCss()).toMatch(/prefers-reduced-motion: reduce\) \{\n  [^}]*\.ui-flow, \.ui-flow-back, \.ui-spin, \.ui-flash \{ animation: none; \}/);
  });
});

describe("Valve and Pump", () => {
  it("say their state in words, and are only a picture when they cannot be pressed", () => {
    const pump = html(<Pump label="Pump" on />);
    expect(pump).toContain('role="img"');
    expect(pump).toContain('aria-label="Pump: Running"');
    expect(pump).not.toContain("<button");
    expect(html(<Pump label="Pump" on={false} />)).toContain(">Stopped<");
    expect(html(<Valve label="Outlet" on />)).toContain(">It is open<");
    expect(html(<Valve label="Outlet" on={false} />)).toContain(">It is shut<");
    expect(html(<Valve label="Outlet" on={null} />)).toContain(">No value yet<");
    clean(pump);
  });
  it("are real buttons that say whether they are pressed, with a note under them", () => {
    const out = html(<Pump label="Pump" on={false} onPress={() => undefined} note="Sent" />);
    expect(out).toMatch(/<button type="button" aria-pressed="false" aria-label="Pump"/);
    expect(out).toContain("focus-visible:outline-ring");
    expect(out).toMatch(/<p role="status"[^>]*>Sent<\/p>/);
    expect(html(<Valve label="Outlet" on onPress={() => undefined} />)).toContain('aria-pressed="true"');
    expect(html(<Valve label="Outlet" on onPress={() => undefined} disabled />)).toContain("disabled");
  });
});

describe("the on and off parts", () => {
  const PARTS = { motor: Motor, fan: Fan, heater: Heater, lamp: Lamp, alarmlight: AlarmLight } as const;
  it.each(Object.entries(PARTS))("%s says On or Off in words, and is drawn another way when on", (name, PartOf) => {
    const [on, off, none] = [html(<PartOf label="Line 1" on />), html(<PartOf label="Line 1" on={false} />), html(<PartOf label="Line 1" on={null} />)];
    expect(on).toContain(`data-part="${name}"`);
    expect(on).toContain('aria-label="Line 1: On"');
    expect(on).toContain(">On<");
    expect(off).toContain('aria-label="Line 1: Off"');
    expect(off).toContain(">Off<");
    expect(none).toContain('aria-label="Line 1: No value yet"');
    // More than a colour: the shapes differ.
    expect(on.replace(/text-\S+/g, "")).not.toBe(off.replace(/text-\S+/g, "").replace("Off", "On"));
    expect(html(<PartOf label="Line 1" on stale />)).not.toMatch(/text-(primary|warning|danger)/);
    clean(on);
  });
  it("spins and flashes only while on", () => {
    expect(html(<Fan label="f" on />)).toContain("ui-spin");
    expect(html(<Fan label="f" on={false} />)).not.toContain("ui-spin");
    expect(html(<Motor label="m" on />)).toContain("ui-spin");
    expect(html(<AlarmLight label="a" on />)).toContain("ui-flash");
    expect(html(<AlarmLight label="a" on={false} />)).not.toContain("ui-flash");
  });
});

describe("PlantLabel", () => {
  it("is a few words on a plate of their own", () => {
    const out = html(<PlantLabel text="To the house" />);
    expect(out).toContain("To the house");
    expect(out).toContain("bg-card");
    expect(out).toContain("text-card-foreground");
  });
});

describe("DrawingBoard", () => {
  const items = [{ id: "tank", at: { x: 0.1, y: 0.2, w: 0.25, h: 0.5 } }, { id: "pipe", at: { x: 0.35, y: 0.6, w: 0.3, h: 0.05 } }];
  it("puts each block where it was placed, the later ones over the earlier ones", () => {
    const out = html(<DrawingBoard items={items}>{(item) => <span>{item.id}</span>}</DrawingBoard>);
    expect(out).toMatch(/data-block="tank" data-at="0.1,0.2,0.25,0.5" class="absolute" style="left:10%;top:20%;width:25%;height:50%"/);
    expect(out.indexOf('data-block="tank"')).toBeLessThan(out.indexOf('data-block="pipe"'));
    expect(out).toContain("aspect-[16/10]");
    expect(out).not.toContain("<button");
    expect(out).not.toContain("<img");
  });
  it("takes the shape of its background picture", () => {
    const out = html(<DrawingBoard items={items} background="blob:picture">{(item) => <span>{item.id}</span>}</DrawingBoard>);
    expect(out).toContain('<img src="blob:picture" alt=""');
    expect(out).not.toContain("aspect-[16/10]");
  });
  it("while editing, every block can be picked and carried with the keyboard", () => {
    const out = html(<DrawingBoard items={items} editing nameOf={(item) => item.id}>{(item) => <span>{item.id}</span>}</DrawingBoard>);
    expect(out).toContain('aria-label="Move tank. Arrow keys move it. With Shift they change its size."');
    expect(out).toContain('aria-label="Move pipe. Arrow keys move it. With Shift they change its size."');
    expect(out).toContain("Press a block to pick it.");
    expect(out).toContain("pointer-events-none");
  });
});

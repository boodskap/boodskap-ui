// SPDX-License-Identifier: Apache-2.0
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BoardGrid, Bars, Gauge, Heatmap, HistoryLine, ValueTable } from "./index";
import { Choice, CopyCode, QrCode, Tabs, Waiting, qrPath } from "./index";
import { CodeBlock, EditableName, LatestLines, MapView, OnOff, Presence, ShowCode, ZoneMap } from "./index";
import { COLOURS, PROVIDER_NAMES, ProviderMark, SHAPE_PAIRS, type Provider } from "./index";
import { Button, ButtonLink, Card, CardTitle, DialogSurface, EmptyState, Input, LiveLine, LiveNumber, ToastProvider, ToastView, UsageMeter, useToast } from "./index";

describe("Button", () => {
  it("is a real button that does not submit forms by accident", () => {
    expect(html(<Button>Save</Button>)).toMatch(/^<button type="button"[^>]*>Save<\/button>$/);
    expect(html(<Button type="submit">Send</Button>)).toContain('type="submit"');
  });
  it("is at least 44px tall and shows the keyboard focus", () => {
    for (const size of ["md", "lg"] as const) {
      const out = html(<Button size={size}>Go</Button>);
      expect(out).toMatch(/min-h-1[13]/);
      expect(out).toContain("focus-visible:outline-ring");
    }
  });
  it("comes as a link too", () => {
    expect(html(<ButtonLink href="/sign-in">Sign in</ButtonLink>)).toMatch(/^<a class="[^"]*bg-primary[^"]*" href="\/sign-in">/);
  });
});

describe("ProviderMark", () => {
  it("draws each provider's mark, silent beside the button's words", () => {
    for (const provider of Object.keys(PROVIDER_NAMES) as Provider[]) {
      const out = html(<ProviderMark provider={provider} />);
      expect(out).toContain(`data-provider-mark="${provider}"`);
      expect(out).toContain('aria-hidden="true"');
      // No colour is written here: every one is a token (tokens.ts), so the contrast test covers it.
      expect(out).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
    expect(Object.keys(PROVIDER_NAMES)).toEqual(["google", "microsoft", "apple", "github"]);
  });
  it("keeps Google's and Microsoft's four colours on the plate, and Apple's and GitHub's in the colour of the words", () => {
    const google = html(<ProviderMark provider="google" />);
    for (const colour of ["blue", "red", "yellow", "green"]) expect(google).toContain(`fill-google-${colour}`);
    const microsoft = html(<ProviderMark provider="microsoft" />);
    for (const colour of ["red", "green", "blue", "yellow"]) expect(microsoft).toContain(`fill-microsoft-${colour}`);
    expect(google).toContain("bg-mark-plate");
    expect(microsoft).toContain("bg-mark-plate");
    for (const provider of ["apple", "github"] as const) expect(html(<ProviderMark provider={provider} />)).toContain("fill-current");
    // Every colour of a mark is measured against the plate.
    const measured = SHAPE_PAIRS.filter(([, surface]) => surface === "mark-plate").map(([colour]) => colour);
    expect(measured.sort()).toEqual(Object.keys(COLOURS.light).filter((name) => /^(google|microsoft)-/.test(name)).sort());
  });
});

describe("Input", () => {
  it("ties its label to the field", () => {
    const out = html(<Input label="Your email" type="email" />);
    const id = /<label for="([^"]+)"/.exec(out)?.[1];
    expect(id).toBeTruthy();
    expect(out).toContain(`<input id="${id}"`);
  });
  it("says what is wrong, to everyone", () => {
    const out = html(<Input label="Name" error="That name is taken." hint="Lowercase letters." />);
    expect(out).toContain('aria-invalid="true"');
    expect(out).toMatch(/aria-describedby="([^"]+)"[\s\S]*<p id="\1" role="alert"[^>]*>That name is taken\.<\/p>/);
    expect(out).not.toContain("Lowercase letters.");
  });
});

describe("Card", () => {
  it("is a surface with a title", () => {
    expect(html(<Card><CardTitle>Thing</CardTitle></Card>)).toMatch(/bg-card[\s\S]*<h3[^>]*>Thing<\/h3>/);
  });
});

describe("Dialog", () => {
  it("names itself by its title and lays out its actions", () => {
    const out = html(<DialogSurface titleId="t" title="Delete this Space?" actions={<Button variant="danger">Delete</Button>}>It cannot be undone.</DialogSurface>);
    expect(out).toContain('<h2 id="t"');
    expect(out).toContain("It cannot be undone.");
    expect(out).toContain("bg-destructive");
  });
});

describe("Toast", () => {
  it("shows its kind with a sign, not only a colour", () => {
    expect(html(<ToastView kind="success" text="Saved" />)).toContain("✓");
    expect(html(<ToastView kind="danger" text="Not saved" />)).toContain("!");
  });
  it("keeps a live region in the page for screen readers", () => {
    expect(html(<ToastProvider><p>app</p></ToastProvider>)).toContain('role="status" aria-live="polite"');
  });
  it("refuses to work without its provider", () => {
    const Lost = () => {
      useToast();
      return null;
    };
    expect(() => html(<Lost />)).toThrow(/ToastProvider/);
  });
});

describe("EmptyState", () => {
  it("always offers a next step", () => {
    const out = html(<EmptyState title="No Things yet" suggestion={<ButtonLink href="/start">Connect your phone</ButtonLink>}>Nothing has sent data.</EmptyState>);
    expect(out).toContain("No Things yet");
    expect(out).toContain('href="/start"');
    // @ts-expect-error a suggestion is required
    html(<EmptyState title="Nothing" />);
  });
});

describe("UsageMeter", () => {
  it("is a meter with numbers people can read", () => {
    const out = html(<UsageMeter label="Messages today" used={1200} limit={10000} unit="messages" />);
    expect(out).toContain('role="meter"');
    expect(out).toContain('aria-valuenow="1200"');
    expect(out).toContain('aria-valuemax="10000"');
    expect(out).toContain("1,200 of 10,000 messages");
    expect(out).toContain("width:12%");
    expect(out).toContain("bg-primary");
  });
  it("says so in words when it is nearly full or full", () => {
    expect(html(<UsageMeter label="Things" used={9} limit={10} />)).toMatch(/bg-warning[\s\S]*Almost used up/);
    const full = html(<UsageMeter label="Things" used={12} limit={10} />);
    expect(full).toMatch(/bg-danger[\s\S]*Limit reached/);
    expect(full).toContain('aria-valuenow="10"');
    expect(full).toContain("width:100%");
  });
});

describe("live values", () => {
  it("a number is readable before any script runs, with its unit", () => {
    const out = html(<LiveNumber value={24.6} unit="°C" />);
    expect(out).toContain('<span aria-hidden="true">24.6 °C</span>');
    expect(out).toContain('<span class="sr-only">24.6 °C</span>');
  });
  it("a line is a labelled picture", () => {
    const out = html(<LiveLine points={[1, 2, 3]} label="Temperature, last 3 readings" />);
    expect(out).toContain('role="img" aria-label="Temperature, last 3 readings"');
    expect(out).toContain('d="M0.0');
  });
});

describe("Presence", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");
  it("says in words whether a Thing is sending, and since when it is not", () => {
    expect(html(<Presence lastSeen={now - 3000} now={now} />)).toContain("Sending now");
    const stopped = html(<Presence lastSeen={now - 5 * 60_000} now={now} />);
    expect(stopped).toContain("Stopped sending 5 minutes ago");
    expect(stopped).toContain("text-muted-foreground");
    expect(html(<Presence lastSeen={null} now={now} />)).toContain("Has not sent anything yet");
  });
});

describe("EditableName", () => {
  it("is a button that says what it does and is big enough to tap", () => {
    const out = html(<EditableName value="Greenhouse" label="Rename this Thing" onSave={() => undefined} />);
    expect(out).toMatch(/^<button type="button"/);
    expect(out).toContain('aria-label="Greenhouse. Rename this Thing"');
    expect(out).toContain("min-h-11");
    expect(out).toContain("focus-visible:outline-ring");
  });
});

describe("OnOff", () => {
  it("says On or Off in a word, and greys the last value of a Thing that stopped", () => {
    expect(html(<OnOff value={true} />)).toMatch(/>On<\/span>$/);
    expect(html(<OnOff value={false} />)).toMatch(/>Off<\/span>$/);
    expect(html(<OnOff value={true} stale />)).toContain("text-muted-foreground");
    expect(html(<OnOff value={null} />)).toContain("No value yet");
  });
});

describe("LatestLines", () => {
  it("lists lines with their time, or says there is nothing yet", () => {
    const out = html(<LatestLines lines={[{ at: "2026-12-09T10:00:05Z", text: "door open" }, { at: "2026-12-09T10:00:00Z", text: "door closed" }]} />);
    expect(out).toMatch(/^<ol/);
    expect(out).toContain("door open");
    expect(out).toContain('dateTime="2026-12-09T10:00:05.000Z"');
    expect(html(<LatestLines lines={[]} />)).toContain("Nothing yet");
  });
});

describe("MapView", () => {
  it("draws the place, says where it is in words, and credits the map", () => {
    const out = html(<MapView lat={13.0827} lon={80.2707} label="Van" />);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Van: 13.08270, 80.27070"');
    // Nine squares, drawn from the stack's own map file once the page is open: no picture from anywhere else.
    expect(out.match(/data-tile="/g)).toHaveLength(9);
    expect(out).toContain('data-tile="14/11845/7591"');
    expect(out).not.toMatch(/<img |openstreetmap\.org/);
    expect(out).toContain("OpenStreetMap");
    expect(html(<MapView lat={1} lon={2} label="x" tileUrl="https://tiles.example/{z}/{x}/{y}.png" />)).toContain("https://tiles.example/14/");
  });
  it("reads the place in words when the screen knows them, with the numbers still there", () => {
    const out = html(<MapView lat={6.9108} lon={79.8489} label="Van" words="near 25 Galle Road, Kollupitiya, Colombo" />);
    expect(out).toContain('aria-label="Van: near 25 Galle Road, Kollupitiya, Colombo (6.91080, 79.84890)"');
    expect(out).toContain('<span title="6.91080, 79.84890" data-place-numbers="6.91080, 79.84890">near 25 Galle Road, Kollupitiya, Colombo</span>');
    expect(html(<MapView lat={6.9108} lon={79.8489} label="Van" words={null} />)).toContain(">6.91080, 79.84890</span>");
  });
});

describe("ZoneMap", () => {
  const view = { lat: 10.5, lon: 20.5, zoom: 8 };
  const field = { id: "f", name: "North field", colour: 1, shape: { type: "polygon" as const, points: [{ lat: 10, lon: 20 }, { lat: 10, lon: 21 }, { lat: 11, lon: 21 }, { lat: 11, lon: 20 }] } };
  it("draws areas with their names and Things in the colour of their area, and says all of it in words", () => {
    const out = html(<ZoneMap view={view} label="Where everything is" areas={[field, { id: "d", name: "Depot", colour: 3, shape: { type: "circle", center: { lat: 10.5, lon: 20.5 }, radiusM: 5000 } }]} things={[{ name: "van", label: "Van", lat: 10.5, lon: 20.5, colour: 1 }, { name: "far", label: "Far away", lat: 50, lon: 50 }]} />);
    expect(out).toContain('aria-label="Where everything is. Zones: North field, Depot. Things: Van, Far away"');
    expect(out).toContain("<polygon");
    expect(out).toContain("<circle");
    expect(out).toContain("stroke-warning");
    expect(out).toContain("stroke-dasharray");
    expect(out).toContain("bg-warning");
    // What is outside the window is not drawn, but is still counted and said.
    expect(out).not.toContain(">Far away<");
    expect(out).toContain("2 Things on the map");
    expect(out).toContain("OpenStreetMap");
  });
  it("shows an area being drawn, corner by corner", () => {
    const out = html(<ZoneMap view={view} label="Draw" draft={{ type: "polygon", points: [{ lat: 10, lon: 20 }, { lat: 10, lon: 21 }] }} onPick={() => undefined} />);
    expect(out).toContain("<polyline");
    expect(out).toContain("Click the map to draw");
    expect(out).toContain("cursor-crosshair");
    // Nothing to drag unless the screen asks for it.
    expect(out).not.toContain("<button");
    expect(out).not.toContain("touch-none");
  });
  it("gives each corner a handle to drag, and lets the map be dragged, when the screen takes it", () => {
    const out = html(<ZoneMap view={view} label="Draw" draft={{ type: "polygon", points: [{ lat: 10, lon: 20 }, { lat: 10, lon: 21 }, { lat: 11, lon: 21 }] }} onPick={() => undefined} onMove={() => undefined} onCorner={() => undefined} />);
    expect(out.match(/<button/g)).toHaveLength(3);
    expect(out).toContain("Corner 2 of 3. Drag it, or use the arrow keys.");
    expect(out).toContain("touch-none");
    expect(out).toContain("drag a dot to move it");
    const circle = html(<ZoneMap view={view} label="Draw" draft={{ type: "circle", center: { lat: 10, lon: 20 }, radiusM: 500 }} onCorner={() => undefined} />);
    expect(circle).toContain("The middle of the circle.");
  });
});

describe("ShowCode", () => {
  it("keeps the details closed until asked for", () => {
    const out = html(<ShowCode><CodeBlock>curl example</CodeBlock></ShowCode>);
    expect(out).toMatch(/^<details/);
    expect(out).not.toContain(" open");
    expect(out).toContain("Show the code");
    expect(out).toContain("<pre");
  });
});

describe("Choice", () => {
  it("is one large button or link, with a picture that is only decoration", () => {
    const link = html(<Choice picture="📱" title="This phone" href="/go">It becomes a Thing.</Choice>);
    expect(link).toMatch(/^<a href="\/go"/);
    expect(link).toContain("min-h-28");
    expect(link).toContain('<span aria-hidden="true"');
    expect(link).toContain("This phone");
    expect(html(<Choice picture="🧪" title="A pretend Thing" onClick={() => undefined} />)).toMatch(/^<button type="button"/);
  });
});

describe("QrCode", () => {
  it("draws a square code, black on white, and says what scanning it does", () => {
    const { path, count } = qrPath("https://app.example/phone#abcdefghij/my-phone/bst_secret");
    expect(count).toBeGreaterThanOrEqual(21);
    expect((count - 17) % 4).toBe(0);
    // The three corner squares every code has: the top left one starts with seven dark squares in a row.
    for (let col = 0; col < 7; col++) expect(path).toContain(`M${col} 0h1v1h-1z`);
    expect(path).not.toContain("M7 0h1");
    const out = html(<QrCode value="hello" label="Scan to connect your phone" />);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Scan to connect your phone"');
    expect(out).toContain('fill="#ffffff"');
    expect(out).toContain('fill="#000000"');
    expect(qrPath("a").path).not.toBe(qrPath("b").path);
  });
});

describe("CopyCode, Tabs and Waiting", () => {
  it("CopyCode shows the text and a button big enough to tap", () => {
    const out = html(<CopyCode>curl example</CopyCode>);
    expect(out).toContain("curl example");
    expect(out).toMatch(/<button type="button"[^>]*min-h-11[^>]*>Copy<\/button>/);
    expect(out).toContain('role="status"');
  });
  it("Tabs say which one is chosen", () => {
    const out = html(<Tabs label="Language" tabs={[{ id: "curl", name: "curl" }, { id: "python", name: "Python" }]} value="python" onChange={() => undefined} />);
    expect(out).toContain('role="tablist"');
    expect(out).toMatch(/aria-selected="false"[^>]*>curl</);
    expect(out).toMatch(/aria-selected="true"[^>]*>Python</);
  });
  it("Waiting is announced and stands still when less motion is asked for", () => {
    const out = html(<Waiting>Listening for your first message...</Waiting>);
    expect(out).toContain('role="status"');
    expect(out).toContain("motion-reduce:animate-none");
  });
});

describe("Board blocks", () => {
  it("Gauge says its value and its ends in words, and fills by its share", () => {
    const out = html(<Gauge value={15} low={10} high={20} unit="°C" label="Oven" />);
    expect(out).toContain('aria-label="Oven: 15 °C, between 10 and 20"');
    expect(out).toContain("text-primary");
    expect(html(<Gauge value={15} low={10} high={20} label="Oven" stale />)).not.toContain('class="text-primary"');
    const none = html(<Gauge value={null} label="Oven" />);
    expect(none).toContain("No value yet");
    expect(none).toContain('aria-label="Oven: no value yet"');
  });

  it("Heatmap draws a week of values by hour and day, and says it in words (spec 038)", () => {
    const to = new Date(2026, 11, 10, 14, 30).getTime();
    const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
    const out = html(<Heatmap label="Power" unit="W" to={to} points={[{ at: at(7, 9), value: 10 }, { at: at(10, 14), value: 6 }, { at: at(4, 0), value: 2 }]} />);
    expect(out).toContain('role="img"');
    expect(out).toContain("Power, the last 7 days by hour: highest 10 W on Mon at 09:00, lowest 2 W");
    // 7 days of 24 hours: a cell each, with or without a value.
    expect(out.match(/<rect /g)).toHaveLength(7 * 24);
    expect(out).toContain("<title>Mon 09:00: 10 W</title>");
    expect(out.match(/<title>/g)).toHaveLength(3);
    for (const day of ["Fri", "Sat", "Sun", "Mon", "Tue", "Wed", "Thu"]) expect(out).toContain(`>${day}<`);
    // The scale is written out, not only coloured.
    expect(out).toContain("2 W");
    expect(out).toContain("10 W");
    expect(html(<Heatmap label="Power" to={to} points={[]} />)).toContain("Nothing arrived in these 7 days.");
  });

  it("Bars names the highest bar and where the bars start and end", () => {
    const out = html(<Bars label="Rain" unit="mm" bars={[{ name: "Mon", value: 2 }, { name: "Tue", value: 9 }, { name: "Wed", value: null }]} />);
    expect(out).toContain('aria-label="Rain: 2 bars, the highest 9 mm at Tue"');
    expect(out.match(/<rect /g)).toHaveLength(2);
    expect(out).toContain("<title>Tue: 9 mm</title>");
    expect(out).toContain("Highest 9 mm");
    expect(html(<Bars label="Rain" bars={[{ name: "Mon", value: null }]} />)).toContain("Nothing to show for this time yet.");
  });

  it("HistoryLine writes the lowest and highest beside the line", () => {
    const out = html(<HistoryLine label="Tank" unit="%" from={0} to={3_600_000} points={[{ at: 0, value: 40, min: 38, max: 44 }, { at: 3_600_000, value: 60, min: 55, max: 61 }]} />);
    expect(out).toContain('aria-label="Tank: from 38 % to 61 %"');
    expect(out).toContain("<span>61 %</span>");
    expect(out).toContain("<span>38 %</span>");
    expect(out).toContain('opacity="0.18"');
    expect(html(<HistoryLine label="Tank" from={0} to={1} points={[]} />)).toContain("Nothing arrived in this time.");
  });

  it("ValueTable lists names with their values", () => {
    const out = html(<ValueTable rows={[{ name: "Temperature", value: "21 °C" }, { name: "Door", value: "" }]} />);
    expect(out).toMatch(/<dt[^>]*>Temperature<\/dt><dd[^>]*>21 °C<\/dd>/);
    expect(out).toMatch(/<dt[^>]*>Door<\/dt><dd[^>]*>…<\/dd>/);
    expect(html(<ValueTable rows={[]} />)).toContain("Nothing yet");
  });

  it("BoardGrid puts each block where it belongs, and only shows handles while editing", () => {
    const items = [{ id: "b", x: 6, y: 0, w: 6, h: 2 }, { id: "a", x: 0, y: 0, w: 6, h: 3 }];
    const looking = html(<BoardGrid items={items}>{(item) => <p>{item.id}</p>}</BoardGrid>);
    expect(looking).toContain('grid-column:1 / span 6;grid-row:1 / span 3');
    expect(looking).toContain('grid-column:7 / span 6;grid-row:1 / span 2');
    expect(looking).not.toContain("<button");
    // Reading order on a narrow screen: left before right.
    expect(looking.indexOf('data-block="a"')).toBeLessThan(looking.indexOf('data-block="b"'));
    const editing = html(<BoardGrid items={items} editing nameOf={(item) => `block ${item.id}`} tools={(item) => <button type="button">Remove {item.id}</button>}>{(item) => <p>{item.id}</p>}</BoardGrid>);
    expect(editing).toContain('aria-label="Move block a. Arrow keys move it. With Shift they change its size."');
    expect(editing).toContain('aria-label="Change the size of block b. Arrow keys make it wider or taller."');
    expect(editing).toContain("Remove a");
    expect(editing.match(/min-h-11 min-w-11/g)).toHaveLength(4);
    expect(editing).toContain('data-editing="true"');
  });
});


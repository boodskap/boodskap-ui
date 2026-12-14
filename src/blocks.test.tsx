// SPDX-License-Identifier: Apache-2.0
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AlertList, Battery, BlockHeading, ButtonGroup, CalendarMonth, Clock, Compass, Countdown, FloorPlan, LastHeard, LinkButton, LowHighAverage, OwnHtmlFrame, PageInside, Progress, QrBlock,
  RecordsTable, SideBySide, SparklineList, StatusGrid, TankLevel, Timeline, TrailMap, VideoBlock, WindRose,
} from "./index";

const now = Date.parse("2026-12-11T12:00:00Z");

describe("blocks that show one Signal (spec 051)", () => {
  it("TrailMap draws the way and says where it is now, from the stack's own map", () => {
    const out = html(<TrailMap label="Van" points={[{ lat: 13.09, lon: 80.28, at: 3 }, { lat: 13.08, lon: 80.27, at: 1 }, { lat: 13.085, lon: 80.275, at: 2 }]} />);
    expect(out).toContain('aria-label="Van: a trail of 3 places, now at 13.09000, 80.28000"');
    expect(out.match(/<polyline/g)).toHaveLength(2);
    expect(out).toContain("stroke-primary");
    expect(out).toContain("data-tile=");
    expect(out).not.toMatch(/<img |https?:\/\//);
    expect(out).toContain("Now at 13.09000, 80.28000");
    expect(out).toContain("OpenStreetMap");
    // One place has no line; a stale one is grey.
    expect(html(<TrailMap label="Van" points={[{ lat: 1, lon: 2 }]} />)).not.toContain("<polyline");
    expect(html(<TrailMap label="Van" stale points={[{ lat: 1, lon: 2 }, { lat: 1.1, lon: 2 }]} />)).toContain("stroke-muted-foreground");
    expect(html(<TrailMap label="Van" points={[]} />)).toContain("No place arrived in this time.");
  });

  it("WindRose draws a petal for each direction that was read and says the main one in words", () => {
    const out = html(<WindRose label="Wind" degrees={[225, 220, 230, 90, 0]} />);
    expect(out).toContain('aria-label="Wind: Mostly from the south-west (60%), from 5 readings"');
    expect(out.match(/<path /g)).toHaveLength(3);
    expect(out).toContain("<title>south-west: 3 (60%)</title>");
    expect(out).toContain("Mostly from the south-west (60%)");
    expect(out).toContain("text-primary");
    expect(html(<WindRose label="Wind" degrees={[1]} stale />)).not.toContain("text-primary");
    expect(html(<WindRose label="Wind" degrees={[]} />)).toContain("No direction arrived in this time.");
  });

  it("Compass turns its needle and writes the degrees and the direction", () => {
    const out = html(<Compass label="Heading" value={225} />);
    expect(out).toContain('aria-label="Heading: 225 degrees, south-west"');
    expect(out).toContain('transform="rotate(225.0 100 100)"');
    expect(out).toContain(">225°<");
    expect(out).toContain(">South-west<");
    expect(html(<Compass label="Heading" value={-90} />)).toContain("270 degrees, west");
    const none = html(<Compass label="Heading" value={null} />);
    expect(none).toContain('aria-label="Heading: no value yet"');
    expect(none).toContain("No value yet");
  });

  it("Battery writes the percent, and says Low with a sign as well as a colour", () => {
    const ok = html(<Battery label="Sensor battery" value={80} />);
    expect(ok).toContain('aria-label="Sensor battery: 80% full"');
    expect(ok).toContain(">80%<");
    expect(ok).not.toContain("Low");
    const low = html(<Battery label="Sensor battery" value={12} />);
    expect(low).toContain("80% full".replace("80", "12") + ", low");
    expect(low).toMatch(/>Low<\/span>/);
    expect(low).toMatch(/<text[^>]*>!<\/text>/);
    expect(low).toContain("text-danger");
    expect(html(<Battery label="b" value={2} />)).toContain(">Empty<");
    // Volts between a low and a high end: the percent and the volts.
    const volts = html(<Battery label="b" value={3.6} low={3} high={4.2} unit="V" />);
    expect(volts).toContain(">50%<");
    expect(volts).toContain("3.6 V");
    expect(html(<Battery label="b" value={12} stale />)).not.toContain("text-danger");
    expect(html(<Battery label="b" value={null} />)).toContain("No value yet");
  });

  it("Timeline draws the stretches and says how long it was on", () => {
    const hour = 3_600_000;
    const out = html(<Timeline label="Pump" from={0} to={10 * hour} spans={[{ from: 0, to: hour, on: true }, { from: hour, to: 4 * hour, on: false }, { from: 4 * hour, to: 6 * hour, on: true }]} />);
    expect(out).toContain('aria-label="Pump: On for 3 hours, 2 times"');
    expect(out.match(/<rect /g)).toHaveLength(2);
    expect(out).toContain('width="20.00"');
    expect(out).toContain("On for 3 hours, 2 times");
    const worded = html(<Timeline label="Boiler" from={0} to={2 * hour} spans={[{ from: 0, to: hour, on: "heating" }, { from: hour, to: 1.5 * hour, on: "idle" }]} />);
    expect(worded).toContain("heating 1 hour, idle 30 minutes");
    expect(worded).toMatch(/<title>heating: /);
    expect(html(<Timeline label="Pump" from={0} to={hour} spans={[]} />)).toContain("Nothing arrived in this time.");
  });

  it("CalendarMonth writes each day's number, with the shade beside it and never behind it", () => {
    const out = html(<CalendarMonth label="Rain" unit="mm" year={2026} month={12} values={[{ day: 1, value: 2 }, { day: 14, value: 9 }, { day: 31, value: 4.5 }]} />);
    expect(out).toContain('aria-label="Rain, December 2026: highest 9 mm on day 14, lowest 2 mm"');
    expect(out.match(/<td/g)).toHaveLength(35);
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) expect(out).toContain(`>${day}</th>`);
    expect(out).toContain(">4.5</span>");
    expect(out).toContain("December 2026");
    expect(out).toContain('fill-opacity="1"');
    expect(out).toContain('fill-opacity="0.2"');
    const none = html(<CalendarMonth label="Rain" year={2026} month={12} values={[]} />);
    expect(none).toContain("Nothing arrived this month.");
    expect(none).toContain("nothing arrived this month");
  });

  it("Progress is a progress bar with the number, the goal and the percent", () => {
    const out = html(<Progress label="Steps today" value={7200} high={10000} unit="steps" />);
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuenow="7200"');
    expect(out).toContain('aria-valuetext="7,200 of 10,000 steps, 72%"');
    expect(out).toContain(">72%<");
    expect(out).toContain("width:72%");
    const done = html(<Progress label="Steps today" value={12000} high={10000} />);
    expect(done).toContain("Goal reached");
    expect(done).toContain("width:100%");
    expect(done).toContain('aria-valuenow="10000"');
    expect(html(<Progress label="s" value={null} />)).toContain("No value yet");
    expect(html(<Progress label="s" value={5} stale />)).not.toContain("bg-primary");
  });

  it("TankLevel fills by its share and writes how full it is", () => {
    const out = html(<TankLevel label="Water tank" value={150} low={0} high={200} unit="L" />);
    expect(out).toContain('aria-label="Water tank: 150 L, 75% full, between 0 and 200"');
    expect(out).toContain("75% full");
    expect(out).toContain("0 to 200 L");
    expect(out).toContain('height="81.0"');
    expect(html(<TankLevel label="t" value={null} />)).toContain("No value yet");
    expect(html(<TankLevel label="t" value={50} stale />)).not.toContain('class="text-primary"');
  });

  it("LowHighAverage names its three numbers", () => {
    const out = html(<LowHighAverage label="Temperature today" low={18} high={27.5} average={22.25} unit="°C" />);
    expect(out).toContain('role="group" aria-label="Temperature today"');
    expect(out).toMatch(/<dt[^>]*>Lowest<\/dt><dd[^>]*>18 °C<\/dd>/);
    expect(out).toMatch(/<dt[^>]*>Average<\/dt><dd[^>]*>22\.3 °C<\/dd>/);
    expect(out).toMatch(/<dt[^>]*>Highest<\/dt><dd[^>]*>27\.5 °C<\/dd>/);
    expect(html(<LowHighAverage label="t" low={null} high={null} average={null} />)).toContain("Nothing arrived in this time.");
  });
});

describe("blocks that show Things (spec 051)", () => {
  it("SparklineList has a row for each number: its name, a small line and its newest value", () => {
    const out = html(<SparklineList rows={[{ name: "Temperature", value: 21.5, unit: "°C", points: [20, 21, 21.5] }, { name: "Humidity", value: null, points: [] }]} />);
    expect(out.match(/<li/g)).toHaveLength(2);
    expect(out).toContain('aria-label="Temperature: from 20 °C to 21.5 °C"');
    expect(out).toContain(">21.5 °C<");
    expect(out).toContain('aria-label="Humidity: no line yet"');
    expect(out.match(/<path /g)).toHaveLength(1);
    expect(html(<SparklineList rows={[]} />)).toContain("Nothing yet");
  });

  it("LastHeard says how long ago, large, and whether it is there or quiet in words", () => {
    const there = html(<LastHeard lastSeen={now - 30_000} now={now} />);
    expect(there).toContain(">30 seconds ago<");
    expect(there).toContain("It is there");
    expect(there).toContain("bg-success");
    const quiet = html(<LastHeard lastSeen={now - 3 * 60_000} now={now} />);
    expect(quiet).toContain(">3 minutes ago<");
    expect(quiet).toContain("It has gone quiet");
    expect(quiet).not.toContain("bg-success");
    expect(html(<LastHeard lastSeen={now - 3 * 60_000} connected now={now} />)).toContain(">Just now<");
    expect(html(<LastHeard lastSeen={null} now={now} />)).toContain("It has not sent anything yet");
    // Without a clock (on the server) nothing is said about now.
    expect(html(<LastHeard lastSeen={now} />)).not.toMatch(/ago|there|quiet/);
  });

  it("FloorPlan pins Things on the picture, each state with its own shape and word", () => {
    const pins = [{ name: "Fridge", x: 0.25, y: 0.5, value: "4 °C" }, { name: "Door", x: 2, y: -1, state: "quiet" as const }, { name: "Oven", x: 0.9, y: 0.1, value: "260 °C", state: "alert" as const }];
    const out = html(<FloorPlan label="Kitchen" src="blob:https://app.example/1" pins={pins} />);
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Kitchen. Things: Fridge, 4 °C; Door, quiet; Oven, 260 °C, alert"');
    expect(out).toContain('<img src="blob:https://app.example/1" alt=""');
    expect(out).toContain("left:25%;top:50%");
    // A pin never leaves the picture, whatever it was given.
    expect(out).toContain("left:100%;top:0%");
    expect(out).toContain("bg-primary");
    expect(out).toContain("border-input bg-background");
    expect(out).toMatch(/rotate-45[^"]*bg-destructive/);
    expect(out).toMatch(/text-danger">alert</);
    expect(out).toMatch(/text-muted-foreground">quiet</);
    expect(out).not.toContain("<button");
    expect(out).toContain("3 Things on the picture");
  });
  it("FloorPlan makes each pin a handle while pins can be moved", () => {
    const out = html(<FloorPlan label="Kitchen" src="/plan.png" pins={[{ name: "Fridge", x: 0.25, y: 0.5 }, { name: "Oven", x: 0.5, y: 0.5, state: "alert" }]} onMovePin={() => undefined} onPlace={() => undefined} />);
    expect(out.match(/<button/g)).toHaveLength(2);
    expect(out).toContain('role="group"');
    expect(out).toContain('aria-label="Oven, alert. Drag it, or use the arrow keys."');
    expect(out).toContain("h-11 w-11");
    expect(out).toContain("touch-none");
    expect(out).toContain("cursor-crosshair");
    expect(out).toContain("Click the picture to place a Thing, drag a pin to move it");
  });
  it("FloorPlan says so when the picture is not there", () => {
    const out = html(<FloorPlan label="Kitchen" src={null} pins={[{ name: "Fridge", x: 0.2, y: 0.2 }]} />);
    expect(out).toContain("The picture is not there");
    expect(out).toContain('aria-label="Kitchen: the picture is not there. Things: Fridge"');
    expect(out).not.toContain("<img");
    expect(html(<FloorPlan label="Kitchen" src="" pins={[]} />)).toContain("No Things on it yet");
  });

  it("StatusGrid says for each Thing whether it is there, in a word, and counts them", () => {
    const out = html(<StatusGrid things={[{ name: "Fridge", there: true, value: "4 °C" }, { name: "Door", there: false }, { name: "Oven", there: true }]} />);
    expect(out).toContain("2 of 3 are there, 1 quiet");
    expect(out.match(/<li/g)).toHaveLength(3);
    expect(out.match(/>There</g)).toHaveLength(2);
    expect(out.match(/>Quiet</g)).toHaveLength(1);
    expect(out).toContain("border-dashed");
    expect(out).toContain(">4 °C<");
    expect(html(<StatusGrid things={[{ name: "a", there: true }, { name: "b", there: true }]} />)).toContain("All 2 are there");
    expect(html(<StatusGrid things={[]} />)).toContain("No Things to show yet");
  });

  it("SideBySide writes each number beside its bar and names the highest", () => {
    const out = html(<SideBySide label="Temperature in each room" unit="°C" rows={[{ name: "Kitchen", value: 24 }, { name: "Hall", value: 12 }, { name: "Attic", value: null }]} />);
    expect(out).toContain('aria-label="Temperature in each room"');
    expect(out).toContain("width:max(2px, 100%)");
    expect(out).toContain("width:max(2px, 50%)");
    expect(out).toContain(">24 °C<");
    expect(out).toContain(">No value yet<");
    expect(out).toContain("Highest: Kitchen, 24 °C");
    expect(html(<SideBySide label="t" rows={[]} />)).toContain("No Things to compare yet");
  });
});

describe("records, alerts and buttons (spec 051)", () => {
  const columns = [{ key: "name", label: "Name", type: "text" as const }, { key: "kg", label: "Weight", type: "number" as const }, { key: "paid", label: "Paid", type: "yes-no" as const }, { key: "day", label: "Day", type: "date" as const }];
  const rows = [{ id: "1", row: { name: "Asha", kg: 1250.5, paid: true, day: "2026-12-03" } }, { id: "2", row: { name: "Ravi", kg: null, paid: false } }];
  it("RecordsTable shows each cell by its column's type and scrolls inside its block", () => {
    const out = html(<RecordsTable label="Deliveries" columns={columns} rows={rows} />);
    expect(out).toContain('role="region" aria-label="Deliveries: 2 records"');
    expect(out).toContain("overflow-auto");
    expect(out.match(/<th /g)).toHaveLength(4);
    expect(out).toMatch(/<td[^>]*>Asha<\/td><td[^>]*tabular-nums[^>]*>1,250\.5<\/td><td[^>]*>Yes<\/td><td[^>]*>3 Dec 2026<\/td>/);
    expect(out).toMatch(/>No<\/td>/);
    expect(out).toContain('<span class="sr-only">Nothing</span>');
    // Only to read: no buttons.
    expect(out).not.toContain("<button");
  });
  it("RecordsTable has a button for each thing the caller lets people do", () => {
    const out = html(<RecordsTable label="Deliveries" columns={columns} rows={rows} onAdd={() => undefined} onChange={() => undefined} onDelete={() => undefined} />);
    expect(out.match(/<button/g)).toHaveLength(5);
    expect(out).toContain('aria-label="Change Asha"');
    expect(out).toContain('aria-label="Delete Ravi"');
    expect(out).toContain(">Add a record<");
    expect(out).toContain("min-h-11");
    const empty = html(<RecordsTable label="Deliveries" columns={columns} rows={[]} onAdd={() => undefined} />);
    expect(empty).toContain("No records yet");
    expect(empty).toContain(">Add a record<");
    expect(empty).not.toContain("<table");
    expect(html(<RecordsTable label="Deliveries" columns={columns} rows={[]} />)).not.toContain("<button");
  });

  it("AlertList says what each alert is about, since when, and who has it", () => {
    const alerts = [
      { id: "a", title: "Fridge is too warm", thing: "Fridge", since: now - 5 * 60_000, state: "open" as const, urgent: true, href: "/alerts/a" },
      { id: "b", title: "Door left open", thing: null, since: new Date(now - 2 * 3_600_000).toISOString(), state: "taken" as const, takenBy: "Asha" },
    ];
    const out = html(<AlertList alerts={alerts} now={now} onTake={() => undefined} />);
    expect(out).toContain('<a href="/alerts/a"');
    expect(out).toContain("Urgent: Fridge is too warm");
    expect(out).toContain("border-danger");
    expect(out).toContain("Fridge · ");
    expect(out).toContain("5 minutes ago · ");
    expect(out).toContain("Nobody has taken it");
    expect(out).toContain("2 hours ago · ");
    expect(out).toContain("Taken by Asha");
    // Only an alert nobody has taken can be taken.
    expect(out.match(/<button/g)).toHaveLength(1);
    expect(out).toContain('aria-label="Take it: Fridge is too warm"');
    expect(html(<AlertList alerts={alerts} now={now} onTake={() => undefined} busy="a" />)).toMatch(/<button[^>]*disabled=""[^>]*>Taking…</);
    expect(html(<AlertList alerts={alerts} now={now} />)).not.toContain("<button");
    expect(html(<AlertList alerts={[]} now={now} />)).toContain("No alerts are open");
  });

  it("ButtonGroup says what became of each press in words", () => {
    const out = html(<ButtonGroup label="Gate" onPress={() => undefined} buttons={[{ label: "Open" }, { label: "Close" }]} />);
    expect(out).toContain('role="group" aria-label="Gate"');
    expect(out.match(/<button/g)).toHaveLength(2);
    expect(out).toMatch(/<p role="status"[^>]*>Press one to send<\/p>/);
    const busy = html(<ButtonGroup label="Gate" onPress={() => undefined} buttons={[{ label: "Open", state: "busy" }, { label: "Close", state: "sent" }, { label: "Stop", state: "failed", saying: "It did not answer" }]} />);
    expect(busy).toMatch(/<button[^>]*data-state="busy"[^>]*disabled=""/);
    expect(busy.match(/disabled=""/g)).toHaveLength(1);
    expect(busy).toContain("Open: Sending…. Close: Sent. Stop: It did not answer");
    expect(html(<ButtonGroup label="Gate" disabled onPress={() => undefined} buttons={[{ label: "Open" }, { label: "Close" }]} />).match(/disabled=""/g)).toHaveLength(2);
  });
});

describe("blocks that belong to no Thing (spec 051)", () => {
  it("OwnHtmlFrame is a frame that may run scripts and nothing more", () => {
    const out = html(<OwnHtmlFrame src="https://abcdefghij.spaces.example/html-frame" html="<p>hello</p>" values={{ temperature: 21.5 }} title="My own block" />);
    expect(out).toMatch(/^<iframe /);
    expect(out).toContain('sandbox="allow-scripts"');
    expect(out).toContain('title="My own block"');
    expect(out).toContain('src="https://abcdefghij.spaces.example/html-frame"');
    expect(out).toContain('referrerPolicy="no-referrer"');
    expect(out).not.toContain("allow-same-origin");
    expect(out).not.toMatch(/srcdoc/i);
    // The person's HTML and the values are never written into the page itself: they go in as messages.
    expect(out).not.toContain("hello");
    expect(out).not.toContain("21.5");
    for (const no of ["allow-top-navigation", "allow-popups", "allow-forms", "allow-modals"]) expect(out).not.toContain(no);
  });

  it("VideoBlock has the player's own controls and loads only what it needs to start", () => {
    const out = html(<VideoBlock src="https://files.example/v.mp4" title="The yard" />);
    expect(out).toMatch(/^<video /);
    expect(out).toContain("controls");
    expect(out).toContain('preload="metadata"');
    expect(out).toContain('title="The yard"');
    expect(out).not.toMatch(/autoplay/i);
    expect(html(<VideoBlock src={null} title="The yard" />)).toContain("The video is not there");
  });

  it("PageInside frames an https address, without forms, windows or a way out", () => {
    const out = html(<PageInside src="https://abcdefghij.spaces.example/p/menu" title="Menu" />);
    expect(out).toContain('sandbox="allow-scripts allow-same-origin"');
    expect(out).toContain('referrerPolicy="no-referrer"');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain('title="Menu"');
    for (const no of ["allow-top-navigation", "allow-popups", "allow-forms"]) expect(out).not.toContain(no);
    for (const src of ["http://plain.example/", "javascript:alert(1)", "/p/menu", ""]) {
      const refused = html(<PageInside src={src} title="Menu" />);
      expect(refused).not.toContain("<iframe");
      expect(refused).toContain("This Page cannot be shown here");
    }
  });

  it("QrBlock draws the code and writes what it holds under it", () => {
    const out = html(<QrBlock text="https://example.org/menu" />);
    expect(out).toContain('aria-label="A code to scan: https://example.org/menu"');
    expect(out).toContain('fill="#ffffff"');
    expect(out).toMatch(/<figcaption[^>]*>https:\/\/example\.org\/menu<\/figcaption>/);
    expect(html(<QrBlock text="hello" label="Scan to see the menu" />)).toContain('aria-label="Scan to see the menu"');
    expect(html(<QrBlock text="" />)).toContain("Nothing to scan yet");
    expect(html(<QrBlock text={"x".repeat(5000)} />)).toContain("That is too long for a code");
  });

  it("Countdown counts in days, hours, minutes and seconds, and says when it is time", () => {
    const until = "2026-12-13T15:04:05Z";
    const out = html(<Countdown until={until} label="Harvest" now={now} />);
    expect(out).toContain('role="timer" aria-label="Harvest: 2 days, 3 hours and 4 minutes left"');
    expect(out).toMatch(/>2<\/span><span[^>]*>days<[\s\S]*>3<\/span><span[^>]*>hours<[\s\S]*>4<\/span><span[^>]*>minutes<[\s\S]*>5<\/span><span[^>]*>seconds</);
    expect(html(<Countdown until={until} now={Date.parse(until) - 86_400_000 - 1000} />)).toMatch(/>1<\/span><span[^>]*>day</);
    expect(html(<Countdown until={until} now={Date.parse(until)} />)).toContain(">It is time.<");
    expect(html(<Countdown until="whenever" now={now} />)).toContain("No day and time is set");
    // On the server there is no clock: no number is written that the browser would write differently.
    const server = html(<Countdown until={until} />);
    expect(server).not.toMatch(/>\d+<\/span>/);
    expect(server).not.toContain("It is time.");
  });

  it("Clock shows the time of a place, and nothing of the time before the page is open", () => {
    const out = html(<Clock timeZone="Asia/Kolkata" now={Date.parse("2026-12-11T08:35:09Z")} />);
    expect(out).toContain(">14:05:09</time>");
    expect(out).toContain("Friday 11 December · Kolkata");
    expect(html(<Clock timeZone="Asia/Kolkata" label="The farm" now={now} />)).toContain("· The farm");
    const server = html(<Clock timeZone="Asia/Kolkata" />);
    expect(server).not.toMatch(/\d\d:\d\d/);
    expect(server).not.toContain("<time");
    expect(server).toContain("Kolkata");
  });

  it("BlockHeading is a heading", () => {
    expect(html(<BlockHeading text="The greenhouse" />)).toMatch(/^<h2 class="[^"]*text-2xl[^"]*">The greenhouse<\/h2>$/);
    expect(html(<BlockHeading text="Beds" level={3} />)).toMatch(/^<h3 /);
  });

  it("LinkButton opens an https address in a new tab, and is plain words for anything else", () => {
    const out = html(<LinkButton href="https://example.org/manual" text="Read the manual" />);
    expect(out).toMatch(/^<a href="https:\/\/example\.org\/manual" target="_blank" rel="noopener noreferrer"/);
    expect(out).toContain("min-h-11");
    expect(out).toContain("(opens in a new tab)");
    for (const href of ["http://example.org", "javascript:alert(1)", " javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "/space", "example.org", ""]) {
      const refused = html(<LinkButton href={href} text="Read the manual" />);
      expect(refused, href).not.toContain("<a ");
      expect(refused, href).not.toContain("href");
      expect(refused, href).toContain("Read the manual");
    }
  });
});

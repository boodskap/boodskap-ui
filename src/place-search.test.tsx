// SPDX-License-Identifier: Apache-2.0
import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PLACES_UNAVAILABLE, SEARCH_WAIT_MS, type PlaceAnswer } from "./places";
import { NOTHING_ASKED, PlaceSearch, PlaceSearchView, placeKey, placeSearchSaid, placeSearcher, type PlaceSearchState, type PlacesFound } from "./index";

const colombo: PlaceAnswer = { words: "Colombo, Western Province, Sri Lanka", kind: "town", lat: 6.9271, lon: 79.8612, box: [79.8225, 6.8625, 79.8901, 6.9805] };
const kandy: PlaceAnswer = { words: "Temple Road, Kandy", kind: "street", lat: 7.2936, lon: 80.6337, box: null };
const galle: PlaceAnswer = { words: "Temple Road, Galle", kind: "street", lat: 6.0535, lon: 80.217, box: null };

/** A clock that only moves when the test says so. */
function standInClock() {
  let now = 0;
  let next = 1;
  const waiting = new Map<number, { at: number; run: () => void }>();
  return {
    timers: { set: (run: () => void, ms: number) => (waiting.set(next, { at: now + ms, run }), next++), clear: (handle: unknown) => void waiting.delete(handle as number) },
    pass(ms: number) {
      now += ms;
      for (const [handle, one] of [...waiting]) if (one.at <= now) (waiting.delete(handle), one.run());
    },
  };
}
const settled = () => new Promise((done) => setTimeout(done, 0));

describe("placeSearcher", () => {
  it("asks no more than once in half a second while typing, and only after three letters", async () => {
    const clock = standInClock();
    const asked: string[] = [];
    const shown: PlaceSearchState[] = [];
    const box = placeSearcher(async (query) => (asked.push(query), { data: [colombo], region: null }), (state) => shown.push(state), undefined, clock.timers);
    // A key every 100 ms: nothing is asked while the typing goes on.
    for (const text of ["C", "Co", "Col", "Colo", "Colom", "Colomb", "Colombo"]) {
      box.typed(text);
      clock.pass(100);
    }
    expect(asked).toEqual([]);
    expect(shown.at(-1)).toMatchObject({ waiting: true, answers: null });
    clock.pass(SEARCH_WAIT_MS - 101);
    expect(asked).toEqual([]);
    clock.pass(1);
    expect(asked).toEqual(["Colombo"]);
    await settled();
    expect(shown.at(-1)).toEqual({ waiting: false, answers: [colombo], sentence: null, failed: false });
    // Two letters ask nobody, and empty the list.
    box.typed("Co");
    clock.pass(SEARCH_WAIT_MS * 4);
    expect(asked).toEqual(["Colombo"]);
    expect(shown.at(-1)).toEqual(NOTHING_ASKED);
  });

  it("keeps what was found while the next question waits, and never shows an older answer over a newer question", async () => {
    const clock = standInClock();
    const answers = new Map<string, (found: PlacesFound) => void>();
    const shown: PlaceSearchState[] = [];
    const box = placeSearcher((query) => new Promise((answer) => answers.set(query, answer)), (state) => shown.push(state), undefined, clock.timers);
    box.typed("temple");
    clock.pass(SEARCH_WAIT_MS);
    box.typed("temple road");
    clock.pass(SEARCH_WAIT_MS);
    answers.get("temple road")!({ data: [kandy, galle], region: null });
    await settled();
    answers.get("temple")!({ data: [colombo], region: null });
    await settled();
    expect(shown.at(-1)!.answers).toEqual([kandy, galle]);
    box.typed("temple road g");
    expect(shown.at(-1)).toMatchObject({ waiting: true, answers: [kandy, galle] });
    box.stop();
    expect(shown.at(-1)).toEqual(NOTHING_ASKED);
  });

  it("says the three sentences: nothing found, nothing found in this part of the world, and not working", async () => {
    const clock = standInClock();
    const shown: PlaceSearchState[] = [];
    let answer: () => Promise<PlacesFound> = async () => ({ data: [], region: null });
    const box = placeSearcher(() => answer(), (state) => shown.push(state), undefined, clock.timers);
    const type = async (text: string) => {
      box.typed(text);
      clock.pass(SEARCH_WAIT_MS);
      await settled();
      return shown.at(-1)!;
    };
    expect(await type("xyzzy")).toEqual({ waiting: false, answers: [], sentence: "Nothing found. Try other words, or put a pin on the map.", failed: false });
    answer = async () => ({ data: [], region: "We can only find places in Sri Lanka here. Put a pin on the map instead." });
    expect((await type("xyzzy nothing")).sentence).toBe("We can only find places in Sri Lanka here. Put a pin on the map instead.");
    // The API's own sentence when finding places is not working; ours for anything else that went wrong.
    answer = () => Promise.reject(Object.assign(new Error("Finding places is resting. Put a pin on the map instead."), { status: 503 }));
    expect(await type("broken")).toEqual({ waiting: false, answers: null, sentence: "Finding places is resting. Put a pin on the map instead.", failed: true });
    answer = () => Promise.reject(new TypeError("Failed to fetch"));
    expect(await type("broken again")).toEqual({ waiting: false, answers: null, sentence: PLACES_UNAVAILABLE, failed: true });
    // In the page's language where it has the words.
    const hindi = placeSearcher(() => Promise.reject(new Error("no")), (state) => shown.push(state), (phrase) => `हिन्दी: ${phrase}`, clock.timers);
    hindi.typed("broken");
    clock.pass(SEARCH_WAIT_MS);
    await settled();
    expect(shown.at(-1)!.sentence).toBe(`हिन्दी: ${PLACES_UNAVAILABLE}`);
  });

  it("gives at most five answers", async () => {
    const clock = standInClock();
    const shown: PlaceSearchState[] = [];
    const many = Array.from({ length: 8 }, (_, i) => ({ ...kandy, words: `Temple Road ${i}` }));
    const box = placeSearcher(async () => ({ data: many, region: null }), (state) => shown.push(state), undefined, clock.timers);
    box.typed("temple road");
    clock.pass(SEARCH_WAIT_MS);
    await settled();
    expect(shown.at(-1)!.answers).toHaveLength(5);
  });
});

describe("placeKey", () => {
  it("moves through the answers with the arrow keys, around the ends", () => {
    expect(placeKey("ArrowDown", -1, 2)).toEqual({ move: 0 });
    expect(placeKey("ArrowDown", 0, 2)).toEqual({ move: 1 });
    expect(placeKey("ArrowDown", 1, 2)).toEqual({ move: 0 });
    expect(placeKey("ArrowUp", 0, 2)).toEqual({ move: 1 });
    expect(placeKey("ArrowUp", -1, 2)).toEqual({ move: 1 });
  });
  it("uses the marked answer with Enter (or the only one), and clears with Escape", () => {
    expect(placeKey("Enter", 1, 2)).toBe("use");
    expect(placeKey("Enter", -1, 1)).toBe("use");
    expect(placeKey("Enter", -1, 2)).toBeNull();
    expect(placeKey("Escape", -1, 0)).toBe("clear");
    expect(placeKey("Escape", 1, 2)).toBe("clear");
    // Every other key, and every key with no answers, is the box's own.
    expect(placeKey("a", 0, 2)).toBeNull();
    expect(placeKey("ArrowDown", -1, 0)).toBeNull();
    expect(placeKey("Enter", -1, 0)).toBeNull();
  });
});

describe("PlaceSearch", () => {
  it("is a labelled box that says what it is to those who cannot see it", () => {
    const out = html(<PlaceSearch ask={async () => ({ data: [], region: null })} onUse={() => undefined} />);
    expect(out).toMatch(/<label for="([^"]+)"[^>]*>Find a place<\/label><input id="\1"/);
    expect(out).toContain('placeholder="A street, an area or a town"');
    expect(out).toContain('role="combobox"');
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('aria-autocomplete="list"');
    expect(out).toMatch(/aria-controls="([^"]+)".*<ul id="\1" role="listbox"/);
    expect(out).toContain('role="status"');
    // Nothing found yet: no answers, and no credit for answers that are not there.
    expect(out).not.toContain('role="option"');
    expect(out).not.toContain("OpenStreetMap");
    expect(html(<PlaceSearch label="Find the depot" ask={async () => ({ data: [], region: null })} onUse={() => undefined} />)).toContain(">Find the depot</label>");
  });

  it("shows each answer in words with Use this place, the marked one said, and where the answers come from", () => {
    const out = html(<PlaceSearchView text="temple road" marked={1} state={{ waiting: false, answers: [kandy, galle], sentence: null, failed: false }} />);
    expect(out.match(/role="option"/g)).toHaveLength(2);
    expect(out.match(/Use this place/g)).toHaveLength(2);
    expect(out).toMatch(/aria-selected="false"[^>]*>.*Temple Road, Kandy/);
    expect(out).toMatch(/id="([^"]+)" role="option" aria-selected="true"[^>]*>.*Temple Road, Galle/);
    expect(out).toMatch(/aria-activedescendant="[^"]+-1"/);
    expect(out).toContain('aria-expanded="true"');
    expect(out).toMatch(/<p role="status" class="[^"]*sr-only[^"]*">2 places found<\/p>/);
    expect(out).toContain("© OpenStreetMap");
    // No colour is written here: every one is a token.
    expect(out).not.toMatch(/#[0-9a-fA-F]{3,8}\b|style="/);
    expect(placeSearchSaid({ waiting: false, answers: [colombo], sentence: null, failed: false })).toBe("1 place found");
  });

  it("shows that it is asking, and the sentence when nothing was found or finding is not working", () => {
    const waiting = html(<PlaceSearchView text="col" marked={-1} state={{ ...NOTHING_ASKED, waiting: true }} />);
    expect(waiting).toContain('aria-busy="true"');
    expect(waiting).toMatch(/<p role="status" class="text-sm text-muted-foreground">Looking…<\/p>/);
    const nothing = html(<PlaceSearchView text="xyzzy" marked={-1} state={{ waiting: false, answers: [], sentence: "We can only find places in Sri Lanka here. Put a pin on the map instead.", failed: false }} />);
    expect(nothing).toMatch(/<p role="status" class="text-sm text-muted-foreground">We can only find places in Sri Lanka here\. Put a pin on the map instead\.<\/p>/);
    expect(nothing).not.toContain('role="option"');
    const failed = html(<PlaceSearchView text="broken" marked={-1} state={{ waiting: false, answers: null, sentence: PLACES_UNAVAILABLE, failed: true }} />);
    expect(failed).toMatch(/<p role="status" class="text-sm text-danger">Finding places is not working just now\. Put a pin on the map instead\.<\/p>/);
    expect(failed).not.toContain("OpenStreetMap");
  });
});

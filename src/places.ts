// SPDX-License-Identifier: Apache-2.0
/**
 * What a place search box needs to know by itself: what an answer looks like, how many it shows,
 * and its pace. The answers come from whoever hands the box `ask`; nothing here calls anything.
 * The numbers are the same ones Boodskap's API goes by (`apps/web/lib/places.test.ts` holds the
 * two together).
 */
export type PlaceAnswer = {
  /** The short line people read: "2nd Avenue, Anna Nagar, Chennai". */
  words: string;
  kind: "house" | "street" | "area" | "town" | "region" | "country";
  lat: number;
  lon: number;
  /** The ground it covers, when it is more than a point: west, south, east, north. */
  box: [number, number, number, number] | null;
};

/** The most answers a search gives, and how a search box asks: after three letters, and half a second without typing. */
export const MAX_PLACES = 5;
export const SEARCH_MIN_LETTERS = 3;
export const SEARCH_WAIT_MS = 500;
export const MAX_QUERY_LENGTH = 200;
/** Every answer comes from OpenStreetMap's data (ODbL), and says so. */
export const PLACES_CREDIT = "© OpenStreetMap";
export const PLACES_UNAVAILABLE = "Finding places is not working just now. Put a pin on the map instead.";

/** What a person typed, as it is searched: one line, no ends, not too long. null: too short to search. */
export function readQuery(typed: unknown): string | null {
  if (typeof typed !== "string") return null;
  const q = typed.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
  return [...q].length >= SEARCH_MIN_LETTERS ? q : null;
}

export type Timers = { set(run: () => void, ms: number): unknown; clear(handle: unknown): void };
/**
 * The pace of a search box: it asks only after three letters and half a second without typing,
 * never on each key, and an answer to an older question is never shown over a newer one.
 * `typed` is called on every key; `ask` is called at most once per pause; `show` gets the answer.
 */
export function placeAsker<T>(ask: (query: string) => Promise<T>, show: (answer: T | null, query: string | null) => void, timers: Timers = { set: (run, ms) => setTimeout(run, ms), clear: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) }, waitMs = SEARCH_WAIT_MS) {
  let waiting: unknown = null;
  let turn = 0;
  return {
    typed(text: string) {
      if (waiting !== null) timers.clear(waiting);
      waiting = null;
      const mine = ++turn;
      const query = readQuery(text);
      if (query === null) return show(null, null);
      waiting = timers.set(() => {
        waiting = null;
        void ask(query).then(
          (answer) => mine === turn && show(answer, query),
          () => mine === turn && show(null, query),
        );
      }, waitMs);
    },
    stop() {
      if (waiting !== null) timers.clear(waiting);
      waiting = null;
      turn++;
    },
  };
}

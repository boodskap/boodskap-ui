// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { MAX_PLACES, PLACES_CREDIT, placeAsker, readQuery, type PlaceAnswer, type Timers } from "./places";
import { buttonClass } from "./button";
import { Input } from "./input";
import { cn, englishWords, type UiWords } from "./logic";
import { useUiWords } from "./words";

/** What a search answers: up to five places, and the sentence for "nothing found" where only a part of the world can be searched. */
export type PlacesFound = { data: readonly PlaceAnswer[]; region: string | null };
/** What the box shows under itself: it is asking, its answers, or one sentence (nothing found, or finding does not work). */
export type PlaceSearchState = { waiting: boolean; answers: readonly PlaceAnswer[] | null; sentence: string | null; failed: boolean };
export const NOTHING_ASKED: PlaceSearchState = { waiting: false, answers: null, sentence: null, failed: false };

/** Why asking failed, in a sentence: the API's own when finding places is not working (503), ours for anything else. */
const whyNot = (error: unknown, t: UiWords): string =>
  error instanceof Error && (error as { status?: unknown }).status === 503 && error.message !== ""
    ? error.message
    : t("Finding places is not working just now. Put a pin on the map instead.");

/**
 * What a search box does between the keys and the screen, with no screen in it: it asks at the
 * pace of `placeAsker` (three letters, half a second without typing, never an older answer over a
 * newer question) and hands `show` what to draw. `timers` are stand-ins for a test.
 */
export function placeSearcher(ask: (query: string) => Promise<PlacesFound>, show: (state: PlaceSearchState) => void, t: UiWords = englishWords, timers?: Timers) {
  let now = NOTHING_ASKED;
  let why: string | null = null;
  const say = (next: PlaceSearchState) => show((now = next));
  const asker = placeAsker<PlacesFound>(
    (query) => ask(query).catch((error: unknown) => {
      why = whyNot(error, t);
      throw error;
    }),
    (found, query) => {
      if (query === null) return say(NOTHING_ASKED);
      if (found === null) return say({ waiting: false, answers: null, sentence: why ?? whyNot(null, t), failed: true });
      if (found.data.length === 0) return say({ waiting: false, answers: [], sentence: found.region ?? t("Nothing found. Try other words, or put a pin on the map."), failed: false });
      say({ waiting: false, answers: found.data.slice(0, MAX_PLACES), sentence: null, failed: false });
    },
    timers,
  );
  return {
    /** Called on every key. */
    typed(text: string) {
      asker.typed(text);
      // What was found stays while the next question waits, so the list does not blink on each key.
      if (readQuery(text) !== null) say({ ...now, waiting: true });
    },
    /** The box was emptied, an answer was used, or the screen went away: nothing asked earlier is shown any more. */
    stop() {
      asker.stop();
      say(NOTHING_ASKED);
    },
  };
}

/** What a key does in the box: move to another answer, use the marked one, or clear. null: the key is the box's own. */
export function placeKey(key: string, marked: number, count: number): { move: number } | "use" | "clear" | null {
  if (key === "Escape") return "clear";
  if (count === 0) return null;
  if (key === "ArrowDown") return { move: marked >= count - 1 ? 0 : marked + 1 };
  if (key === "ArrowUp") return { move: marked <= 0 ? count - 1 : marked - 1 };
  // Enter uses the marked answer, or the only one there is.
  if (key === "Enter") return (marked >= 0 && marked < count) || count === 1 ? "use" : null;
  return null;
}

/** What is said to someone who cannot see the list: that it is asking, how many were found, or the sentence. */
export function placeSearchSaid(state: PlaceSearchState, t: UiWords = englishWords): string {
  if (state.sentence !== null) return state.sentence;
  if (state.answers && state.answers.length > 0) return state.answers.length === 1 ? t("1 place found") : t("{n} places found", { n: state.answers.length });
  return state.waiting ? t("Looking…") : "";
}

type ViewProps = {
  text: string; state: PlaceSearchState; marked: number; label?: string | undefined; placeholder?: string | undefined; className?: string | undefined;
  onText?(text: string): void; onKey?(event: KeyboardEvent<HTMLInputElement>): void; onUse?(place: PlaceAnswer): void; onMark?(index: number): void;
};

/** `PlaceSearch` as it is drawn for one moment: the box, its answers, and the line that says what happened. */
export function PlaceSearchView({ text, state, marked, label, placeholder, className, onText, onKey, onUse, onMark }: ViewProps) {
  const t = useUiWords();
  const id = useId();
  const answers = state.answers ?? [];
  const open = answers.length > 0;
  const said = placeSearchSaid(state, t);
  return (
    <div className={cn("grid gap-2", className)} data-place-search="">
      <Input
        label={label ?? t("Find a place")}
        placeholder={placeholder ?? t("A street, an area or a town")}
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && marked >= 0 ? `${id}-${marked}` : undefined}
        aria-busy={state.waiting || undefined}
        maxLength={200}
        value={text}
        onChange={(event) => onText?.(event.target.value)}
        onKeyDown={onKey}
      />
      <ul id={`${id}-list`} role="listbox" aria-label={t("Places found")} className={open ? "grid gap-1" : "hidden"}>
        {answers.map((place, i) => (
          <li
            key={`${place.words}-${place.lat}-${place.lon}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === marked}
            // The box keeps the keyboard: a press on an answer uses it and does not take the focus away.
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onMark?.(i)}
            onClick={() => onUse?.(place)}
            className={cn("flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border px-3 py-1.5", i === marked ? "border-ring bg-muted" : "border-border bg-background")}
          >
            <span className="min-w-0 break-words text-foreground">{place.words}</span>
            <span className={buttonClass("secondary", "md", "shrink-0")}>{t("Use this place")}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={cn("text-sm", state.failed ? "text-danger" : "text-muted-foreground", (open || said === "") && "sr-only")}>{said}</p>
      {open && <p className="text-sm text-muted-foreground">{PLACES_CREDIT}</p>}
    </div>
  );
}

/**
 * "Find a place": a box to type an address, a street or a town into, and up to five answers in
 * words, each with "Use this place". It asks only after three letters and half a second without
 * typing. The arrow keys move through the answers, Enter uses one, Escape clears the box. The
 * screen hands it `ask` (it reaches no server itself): an `ask` that fails shows the sentence that
 * finding places is not working, and whatever else the screen has (a map, a pin) goes on working.
 */
export function PlaceSearch({ ask, onUse, label, placeholder, timers, className }: {
  ask: (query: string) => Promise<PlacesFound>;
  onUse: (place: PlaceAnswer) => void;
  label?: string; placeholder?: string;
  /** Stand-in timers, for a test. */
  timers?: Timers;
  className?: string;
}) {
  const t = useUiWords();
  const [text, setText] = useState("");
  const [state, setState] = useState(NOTHING_ASKED);
  const [marked, setMarked] = useState(-1);
  // The newest of what the screen handed in, so the searcher is made once and a waiting question is not lost on a redraw.
  const latest = useRef({ ask, t });
  latest.current = { ask, t };
  const searcher = useRef<ReturnType<typeof placeSearcher> | null>(null);
  searcher.current ??= placeSearcher(
    (query) => latest.current.ask(query),
    (next) => {
      setState(next);
      if (!next.waiting) setMarked(-1);
    },
    (phrase, fill) => latest.current.t(phrase, fill),
    timers,
  );
  useEffect(() => () => searcher.current?.stop(), []);

  const type = (next: string) => {
    setText(next);
    searcher.current!.typed(next);
  };
  const use = (place: PlaceAnswer) => {
    searcher.current!.stop();
    setText(place.words);
    onUse(place);
  };
  const key = (event: KeyboardEvent<HTMLInputElement>) => {
    const answers = state.answers ?? [];
    const does = placeKey(event.key, marked, answers.length);
    if (does === null) return;
    event.preventDefault();
    if (does === "clear") {
      setText("");
      searcher.current!.stop();
    } else if (does === "use") use(answers[marked >= 0 ? marked : 0]!);
    else setMarked(does.move);
  };
  return <PlaceSearchView text={text} state={state} marked={marked} label={label} placeholder={placeholder} className={className} onText={type} onKey={key} onUse={use} onMark={setMarked} />;
}

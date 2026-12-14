// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { clockText, cn, mapTiles, sendingState } from "./logic";
import { MAP_TILES, MapTile } from "./map-tiles";
import { useUiWords } from "./words";

/** Whether a Thing is sending, in a sentence: "Sending now" or "Stopped sending 5 minutes ago". The dot is extra; the words say it. */
export function Presence({ lastSeen, connected = false, now, className }: { lastSeen: number | null; connected?: boolean; /** The time to compare with. Default: the clock, checked every 10 seconds. */ now?: number; className?: string }) {
  const t = useUiWords();
  const [clock, setClock] = useState(() => now ?? Date.now());
  useEffect(() => {
    if (now !== undefined) return setClock(now);
    setClock(Date.now());
    const id = setInterval(() => setClock(Date.now()), 10_000);
    return () => clearInterval(id);
  }, [now, lastSeen]);
  const { sending, text } = sendingState(lastSeen, clock, connected, t);
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm font-medium", sending ? "text-success" : "text-muted-foreground", className)}>
      <span aria-hidden className={cn("h-2.5 w-2.5 rounded-full", sending ? "bg-success" : "border-2 border-input")} />
      {text}
    </span>
  );
}

type EditableProps = {
  /** What is shown: the friendly name, or the name the Thing sends under when it has none. */
  value: string;
  /** What the button does, for screen readers: "Rename this Thing". */
  label: string;
  /** Save the new name. Throw to keep the field open with the message shown. */
  onSave(next: string): void | Promise<void>;
  className?: string;
};

/** A name that can be changed where it stands: click it, type, press Enter. Escape leaves it as it was. */
export function EditableName({ value, label, onSave, className }: EditableProps) {
  const t = useUiWords();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);

  if (!editing) {
    return (
      <button
        type="button"
        title={label}
        aria-label={`${value}. ${label}`}
        onClick={() => {
          setText(value);
          setProblem("");
          setEditing(true);
        }}
        className={cn("group inline-flex min-h-11 max-w-full items-center gap-2 rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", className)}
      >
        <span className="truncate">{value}</span>
        <span aria-hidden className="text-base font-normal text-muted-foreground group-hover:text-foreground">✎</span>
      </button>
    );
  }
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const next = text.trim();
    if (next === value || busy) return setEditing(false);
    setBusy(true);
    try {
      await onSave(next);
      setEditing(false);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : t("That did not save. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} className="grid gap-1">
      <span className="flex flex-wrap items-center gap-2">
        <input
          ref={field}
          aria-label={label}
          value={text}
          maxLength={100}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base font-normal text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
        />
        <button type="submit" disabled={busy} className="min-h-11 rounded-md bg-primary px-4 text-base font-semibold text-primary-foreground disabled:opacity-60">{t("Save")}</button>
        <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-md px-3 text-base font-medium text-foreground hover:bg-muted">{t("Cancel")}</button>
      </span>
      {problem && <span role="alert" className="text-sm font-normal text-danger">{problem}</span>}
    </form>
  );
}

/** On or off, in a word. `stale`: the Thing has stopped sending, so this is the last it said. */
export function OnOff({ value, stale = false, className }: { value: boolean | null; stale?: boolean; className?: string }) {
  const t = useUiWords();
  if (value === null) return <span className={cn("text-2xl font-semibold text-muted-foreground", className)}>{t("No value yet")}</span>;
  return (
    <span className={cn("inline-flex items-center gap-3 text-4xl font-semibold", stale ? "text-muted-foreground" : "text-foreground", className)}>
      <span aria-hidden className={cn("flex h-8 w-14 items-center rounded-full border-2 p-0.5", value && !stale ? "justify-end border-primary bg-primary" : value ? "justify-end border-input" : "justify-start border-input")}>
        <span className={cn("h-6 w-6 rounded-full", value && !stale ? "bg-primary-foreground" : "bg-input")} />
      </span>
      {value ? t("On") : t("Off")}
    </span>
  );
}

/** The latest lines of text a Thing sent, newest first, each with the time it came. */
export function LatestLines({ lines, stale = false, empty, className }: { lines: readonly { at: string | number; text: string }[]; stale?: boolean; empty?: string; className?: string }) {
  const t = useUiWords();
  if (lines.length === 0) return <p className={cn("text-muted-foreground", className)}>{empty ?? t("Nothing yet")}</p>;
  return (
    <ol className={cn("grid gap-1", className)}>
      {lines.map((line, i) => (
        <li key={`${line.at}-${i}`} className={cn("flex gap-3", i === 0 && !stale ? "text-foreground" : "text-muted-foreground", i === 0 && "text-lg font-semibold")}>
          <time className="shrink-0 text-sm font-normal tabular-nums text-muted-foreground" dateTime={new Date(line.at).toISOString()}>{clockText(line.at)}</time>
          <span className="min-w-0 break-words">{line.text}</span>
        </li>
      ))}
    </ol>
  );
}


/**
 * Where something is, on a map, with a pin. The place is also given under the map for those who
 * cannot see it, and for when the map's square is plain: in numbers, or in `words` when the screen
 * hands them in (the numbers are then the words' title, and in what a screen reader is told).
 */
export function MapView({ lat, lon, label, words, zoom = 14, tileUrl = MAP_TILES, stale = false, className }: {
  lat: number; lon: number; label: string;
  /** The place in words ("near 2nd Avenue, Anna Nagar, Chennai"), when the screen knows them: then they are read, and the numbers are behind them. */
  words?: string | null | undefined;
  zoom?: number; tileUrl?: string; stale?: boolean; className?: string;
}) {
  const t = useUiWords();
  const numbers = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
  const { tiles, pin, size } = mapTiles(lat, lon, zoom);
  return (
    <figure className={cn("grid gap-1.5", className)}>
      <div role="img" aria-label={words ? `${label}: ${words} (${numbers})` : `${label}: ${numbers}`} className="relative aspect-[3/2] w-full overflow-hidden rounded-md border border-border bg-muted">
        {/* Three by three tiles, moved so the place sits in the middle of the window. */}
        <div className={cn("absolute aspect-square w-[150%]", stale && "grayscale")} style={{ left: `${50 - pin.left * 1.5}%`, top: `calc(50% - ${(pin.top / 100) * 150 * 1.5}%)` }}>
          {tiles.map((t) => (
            <MapTile key={`${t.x}-${t.y}`} tiles={tileUrl} z={t.z} x={t.x} y={t.y} style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${100 / size}%`, height: `${100 / size}%` }} />
          ))}
        </div>
        <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-3xl leading-none drop-shadow">📍</span>
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
        {words ? <span title={numbers} data-place-numbers={numbers}>{words}</span> : <span className="tabular-nums">{numbers}</span>}
        <span>{t("Map © OpenStreetMap")}</span>
      </figcaption>
    </figure>
  );
}

/** Details most people never need (raw messages, tokens, commands), one click away and never in the way. */
export function ShowCode({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  const t = useUiWords();
  return (
    <details className={cn("group rounded-lg border border-border", className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-4 font-medium text-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open:rotate-90">›</span>
        {label ?? t("Show the code")}
      </summary>
      <div className="border-t border-border p-4">{children}</div>
    </details>
  );
}

/** Text a person may want to copy: a command, a token, a message. Scrolls sideways rather than breaking the page. */
export function CodeBlock({ children, className }: { children: string; className?: string }) {
  return <pre className={cn("overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm text-foreground", className)}><code>{children}</code></pre>;
}

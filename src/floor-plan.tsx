// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { cn, nudgePin, pinPlace, share01, type UiWords } from "./logic";
import { useUiWords } from "./words";

export type FloorPinState = "ok" | "quiet" | "alert";
export type FloorPin = {
  /** The Thing's name, as people read it. */
  name: string;
  /** Where it is on the picture: 0 to 1 from the left and from the top. */
  x: number;
  y: number;
  /** Its newest value, as it should be read: "21.5 °C". */
  value?: string;
  /** Default "ok". */
  state?: FloorPinState;
};

/** Each state has its own shape as well as its own colour (a dot, a ring with a dash, a diamond with a "!"), and its word is written beside the name. */
const MARK: Record<FloorPinState, string> = {
  ok: "h-4 w-4 rounded-full border-2 border-background bg-primary",
  quiet: "h-5 w-5 rounded-full border-2 border-input bg-background",
  alert: "h-5 w-5 rotate-45 rounded-sm border-2 border-background bg-destructive",
};
const wordOf = (state: FloorPinState, t: UiWords): string => (state === "quiet" ? t("quiet") : state === "alert" ? t("alert") : "");

function Mark({ state }: { state: FloorPinState }) {
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center shadow", MARK[state])}>
      {state === "alert" && <span className="-rotate-45 text-xs font-bold leading-none text-destructive-foreground">!</span>}
      {state === "quiet" && <span className="h-0.5 w-2 rounded-full bg-foreground" />}
    </span>
  );
}
function Words({ pin }: { pin: FloorPin }) {
  const t = useUiWords();
  const state = pin.state ?? "ok";
  const word = wordOf(state, t);
  return (
    <span className="pointer-events-none absolute left-1/2 top-full mt-0.5 flex max-w-36 -translate-x-1/2 items-baseline gap-1 whitespace-nowrap rounded bg-background px-1.5 text-sm text-foreground shadow">
      <span className="truncate">{pin.name}</span>
      {pin.value !== undefined && pin.value !== "" && <span className={cn("font-semibold tabular-nums", state === "quiet" && "text-muted-foreground")}>{pin.value}</span>}
      {word && <span className={cn("font-semibold", state === "alert" ? "text-danger" : "text-muted-foreground")}>{word}</span>}
    </span>
  );
}
const sayPin = (pin: FloorPin, t: UiWords) => [pin.name, pin.value ?? "", wordOf(pin.state ?? "ok", t)].filter(Boolean).join(", ");

/**
 * A picture of a place with Things pinned on it. Each pin shows the Thing's name, its newest value
 * and, when it is quiet or has an alert, that word and a different shape. With `onMovePin`, a pin is
 * dragged with a finger or the mouse, or moved with the arrow keys once it has the focus; with
 * `onPlace`, a click on the picture hands back the place under it. The component keeps no places of
 * its own: the caller puts the pin where it was carried. Without the picture it says so, plainly.
 */
export function FloorPlan({ src, pins, label, onMovePin, onPlace, className }: {
  /** The picture's address (it may be a `blob:` one). Null or empty: there is none. */
  src: string | null;
  pins: readonly FloorPin[];
  label: string;
  /** A pin was carried to another place: 0 to 1 from the left and from the top. */
  onMovePin?: ((index: number, x: number, y: number) => void) | undefined;
  /** The picture was clicked there. */
  onPlace?: ((x: number, y: number) => void) | undefined;
  className?: string;
}) {
  const t = useUiWords();
  const frame = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState<string | null>(null);
  // Another picture gets its own chance to load.
  useEffect(() => setBroken(null), [src]);
  const names = pins.length === 0 ? t("No Things on it yet") : t("Things: {names}", { names: pins.map((pin) => sayPin(pin, t)).join("; ") });

  if (!src || broken === src) {
    return (
      <div role="img" aria-label={t("{label}: the picture is not there. {names}", { label, names })} className={cn("grid min-h-24 place-items-center rounded-md border border-dashed border-input px-4 py-6 text-center text-muted-foreground", className)}>
        <p>{t("The picture is not there")}</p>
      </div>
    );
  }

  const under = (clientX: number, clientY: number) => {
    const box = frame.current?.getBoundingClientRect();
    return box ? pinPlace(clientX, clientY, box) : null;
  };
  const place = (event: MouseEvent<HTMLDivElement>) => {
    const at = onPlace ? under(event.clientX, event.clientY) : null;
    if (at) onPlace!(at.x, at.y);
  };
  const carry = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) return;
    const at = under(event.clientX, event.clientY);
    if (at) onMovePin?.(index, at.x, at.y);
  };
  const nudge = (index: number, pin: FloorPin) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const at = nudgePin(share01(pin.x), share01(pin.y), event.key, event.shiftKey);
    if (!at) return;
    event.preventDefault();
    onMovePin?.(index, at.x, at.y);
  };
  const editing = Boolean(onMovePin);
  return (
    <figure className={cn("grid min-h-0 gap-1.5", className)}>
      <div
        ref={frame}
        // While pins can be moved they are buttons, so the picture is a group of them and not one image.
        role={editing ? "group" : "img"}
        aria-label={editing ? label : `${label}. ${names}`}
        onClick={place}
        data-placing={onPlace ? "" : undefined}
        className={cn("relative w-full overflow-hidden rounded-md border border-border bg-muted", onPlace && "cursor-crosshair")}
      >
        <img src={src} alt="" draggable={false} onError={() => setBroken(src)} className="pointer-events-none block h-auto w-full select-none" />
        {pins.map((pin, i) => {
          const at = { left: `${share01(pin.x) * 100}%`, top: `${share01(pin.y) * 100}%` };
          const state = pin.state ?? "ok";
          if (!editing) {
            return (
              <span key={`${pin.name}-${i}`} aria-hidden data-pin={pin.name} className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center" style={at}>
                <Mark state={state} />
                <Words pin={pin} />
              </span>
            );
          }
          // Big enough for a finger; the mark in its middle is what is seen.
          return (
            <button
              key={`${pin.name}-${i}`}
              type="button"
              data-pin={pin.name}
              aria-label={t("{name}. Drag it, or use the arrow keys.", { name: sayPin(pin, t) })}
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => { event.stopPropagation(); event.currentTarget.setPointerCapture?.(event.pointerId); }}
              onPointerMove={carry(i)}
              onKeyDown={nudge(i, pin)}
              className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
              style={at}
            >
              <Mark state={state} />
              <Words pin={pin} />
            </button>
          );
        })}
      </div>
      <figcaption className="text-sm text-muted-foreground">
        {editing ? (onPlace ? t("Click the picture to place a Thing, drag a pin to move it") : t("Drag a pin to move it")) : onPlace ? t("Click the picture to place a Thing") : pins.length === 1 ? t("1 Thing on the picture") : t("{n} Things on the picture", { n: pins.length })}
      </figcaption>
    </figure>
  );
}

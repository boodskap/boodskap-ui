// SPDX-License-Identifier: Apache-2.0
"use client";

import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { cn, fromWindow, moveWindow, onWindow, windowMetres, windowTiles, type MapPlace, type MapShape, type MapWindow } from "./logic";
import { MAP_TILES, MapTile } from "./map-tiles";
import { useUiWords } from "./words";

/** How an area is drawn, by the number of its colour (0 to 5): three colours, each with a whole and a dashed edge. */
const AREA = [
  "fill-primary/15 stroke-primary",
  "fill-warning/15 stroke-warning",
  "fill-danger/15 stroke-danger",
  "fill-primary/15 stroke-primary [stroke-dasharray:1.6_1]",
  "fill-warning/15 stroke-warning [stroke-dasharray:1.6_1]",
  "fill-danger/15 stroke-danger [stroke-dasharray:1.6_1]",
] as const;
const DOT = ["bg-primary", "bg-warning", "bg-danger", "bg-primary", "bg-warning", "bg-danger"] as const;
const NAME = ["text-primary", "text-warning", "text-danger", "text-primary", "text-warning", "text-danger"] as const;

export type MapArea = { id: string; name: string; colour: number; shape: MapShape };
export type MapThing = { name: string; label: string; lat: number; lon: number; /** The colour of the area it is in, if it is in one. */ colour?: number | null };

function Area({ view, shape, className }: { view: MapWindow; shape: MapShape; className: string }) {
  if (shape.type === "circle") {
    const c = onWindow(view, shape.center);
    return <circle cx={c.left} cy={c.top} r={(shape.radiusM / windowMetres({ ...view, lat: shape.center.lat })) * 100} className={className} strokeWidth={0.6} vectorEffect="non-scaling-stroke" />;
  }
  const points = shape.points.map((p) => onWindow(view, p));
  if (points.length < 3) return <polyline points={points.map((p) => `${p.left},${p.top}`).join(" ")} className={cn(className, "fill-none")} strokeWidth={0.6} />;
  return <polygon points={points.map((p) => `${p.left},${p.top}`).join(" ")} className={className} strokeWidth={0.6} />;
}
const middle = (view: MapWindow, shape: MapShape) => {
  if (shape.type === "circle") return onWindow(view, shape.center);
  const points = shape.points.map((p) => onWindow(view, p));
  return { left: points.reduce((s, p) => s + p.left, 0) / points.length, top: points.reduce((s, p) => s + p.top, 0) / points.length };
};

/**
 * A map with named areas and Things on it. Each area has its name written in it, and each Thing is a
 * dot in the colour of the area it is in. With `onPick`, a click on the map hands back the place under
 * it: that is how an area is drawn. `draft` is the area being drawn, with a dot on each corner.
 * With `onMove`, the map is dragged with a finger or the mouse, and two fingers bring it closer or
 * further; with `onCorner`, each corner of the draft (a circle's middle) is a handle that can be
 * dragged, or moved with the arrow keys. Everything on it is also said in words (`aria-label`), for
 * those who cannot see the map.
 */
export function ZoneMap({ view, areas = [], things = [], draft = null, onPick, onMove, onCorner, label, tileUrl = MAP_TILES, stale = false, className }: {
  view: MapWindow; areas?: readonly MapArea[]; things?: readonly MapThing[]; draft?: MapShape | null;
  onPick?: ((place: MapPlace) => void) | undefined;
  /** The window after the map was dragged or pinched. */
  onMove?: ((view: MapWindow) => void) | undefined;
  /** A corner of the draft was carried to another place (a circle has one: its middle, number 0). */
  onCorner?: ((index: number, place: MapPlace) => void) | undefined;
  label: string; tileUrl?: string; stale?: boolean; className?: string;
}) {
  const t = useUiWords();
  const frame = useRef<HTMLDivElement>(null);
  // The fingers on the map, the window when the drag began, and whether it moved far enough to be a drag and not a click.
  const touch = useRef<{ points: Map<number, { x: number; y: number }>; from: MapWindow; at: { x: number; y: number }; apart: number; dragged: boolean }>({ points: new Map(), from: view, at: { x: 0, y: 0 }, apart: 0, dragged: false });
  const under = (clientX: number, clientY: number): MapPlace | null => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return null;
    return fromWindow(view, ((clientX - box.left) / box.width) * 100, ((clientY - box.top) / box.height) * 100);
  };
  const pick = (event: MouseEvent<HTMLDivElement>) => {
    // The click that ends a drag is not a pick.
    if (touch.current.dragged) return void (touch.current.dragged = false);
    const place = onPick ? under(event.clientX, event.clientY) : null;
    if (place) onPick!(place);
  };
  const apart = () => {
    const [a, b] = [...touch.current.points.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (!onMove) return;
    const t = touch.current;
    t.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    t.from = view;
    t.at = { x: event.clientX, y: event.clientY };
    t.apart = apart();
    if (t.points.size === 1) t.dragged = false;
  };
  const moved = (event: PointerEvent<HTMLDivElement>) => {
    const t = touch.current;
    if (!onMove || !t.points.has(event.pointerId)) return;
    t.points.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    if (t.points.size >= 2) {
      // Two fingers: twice as far apart is one step closer, half as far one step further.
      const now = apart();
      t.dragged = true;
      if (t.apart > 0 && (now >= t.apart * 1.6 || now <= t.apart / 1.6)) {
        onMove(moveWindow(view, { zoom: now > t.apart ? 1 : -1 }));
        t.apart = now;
      }
      return;
    }
    const [dx, dy] = [event.clientX - t.at.x, event.clientY - t.at.y];
    if (!t.dragged && Math.hypot(dx, dy) < 5) return;
    if (!t.dragged) event.currentTarget.setPointerCapture?.(event.pointerId);
    t.dragged = true;
    onMove(moveWindow(t.from, { dx: -dx / box.width, dy: -dy / box.height }));
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const t = touch.current;
    t.points.delete(event.pointerId);
    // One finger stays after a pinch: it drags on from where it is.
    const left = [...t.points.values()][0];
    if (left) {
      t.from = view;
      t.at = left;
    }
  };
  // A corner's handle: carried with the pointer, or moved a little with an arrow key.
  const carry = (index: number) => (event: PointerEvent<HTMLButtonElement>) => {
    if (event.buttons === 0 && event.pointerType === "mouse") return;
    if (!event.currentTarget.hasPointerCapture?.(event.pointerId)) return;
    const place = under(event.clientX, event.clientY);
    if (place) onCorner?.(index, place);
  };
  const nudge = (index: number, at: { left: number; top: number }) => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 5 : 1;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (!by) return;
    event.preventDefault();
    onCorner?.(index, fromWindow(view, at.left + by[0]!, at.top + by[1]!));
  };
  const said = [label, areas.length > 0 ? t("Zones: {names}", { names: areas.map((a) => a.name).join(", ") }) : "", things.length > 0 ? t("Things: {names}", { names: things.map((thing) => thing.label).join(", ") }) : ""].filter(Boolean).join(". ");
  const corners = draft === null ? [] : draft.type === "circle" ? [draft.center] : draft.points;
  const seen = (p: { left: number; top: number }) => p.left >= 0 && p.left <= 100 && p.top >= 0 && p.top <= 100;
  return (
    <figure className={cn("grid gap-1.5", className)}>
      <div
        ref={frame}
        role="img"
        aria-label={said}
        onClick={pick}
        onPointerDown={down}
        onPointerMove={moved}
        onPointerUp={up}
        onPointerCancel={up}
        data-drawing={onPick ? "" : undefined}
        data-middle={`${view.lat.toFixed(4)},${view.lon.toFixed(4)}`}
        data-zoom={view.zoom}
        className={cn("relative aspect-square w-full overflow-hidden rounded-md border border-border bg-muted", onMove && "cursor-grab touch-none select-none", onPick && "cursor-crosshair")}
      >
        <div className={cn("absolute inset-0", stale && "grayscale")}>
          {windowTiles(view).map((t) => (
            <MapTile key={`${t.x}-${t.y}`} tiles={tileUrl} z={t.z} x={t.x} y={t.y} style={{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.size}%`, height: `${t.size}%` }} />
          ))}
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
          {areas.map((a) => <Area key={a.id} view={view} shape={a.shape} className={AREA[a.colour % AREA.length]!} />)}
          {draft && <Area view={view} shape={draft} className="fill-foreground/10 stroke-foreground [stroke-dasharray:1_1]" />}
        </svg>
        {areas.map((a) => {
          const at = middle(view, a.shape);
          return seen(at) ? (
            <span key={a.id} aria-hidden className={cn("pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded bg-background/85 px-1.5 text-sm font-semibold", NAME[a.colour % NAME.length])} style={{ left: `${at.left}%`, top: `${at.top}%` }}>
              {a.name}
            </span>
          ) : null;
        })}
        {corners.map((c, i) => {
          const at = onWindow(view, c);
          if (!onCorner) return <span key={i} aria-hidden className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: `${at.left}%`, top: `${at.top}%` }} />;
          // Big enough for a finger; the dot in its middle is what is seen.
          return (
            <button
              key={i}
              type="button"
              aria-label={draft?.type === "circle" ? t("The middle of the circle. Drag it, or use the arrow keys.") : t("Corner {n} of {all}. Drag it, or use the arrow keys.", { n: i + 1, all: corners.length })}
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => { event.stopPropagation(); event.currentTarget.setPointerCapture?.(event.pointerId); }}
              onPointerMove={carry(i)}
              onKeyDown={nudge(i, at)}
              className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-move touch-none items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring"
              style={{ left: `${at.left}%`, top: `${at.top}%` }}
            >
              <span aria-hidden className="h-4 w-4 rounded-full border-2 border-background bg-foreground shadow" />
            </button>
          );
        })}
        {things.map((t) => {
          const at = onWindow(view, t);
          return seen(at) ? (
            <span key={t.name} aria-hidden className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${at.left}%`, top: `${at.top}%` }}>
              <span className={cn("h-4 w-4 rounded-full border-2 border-background shadow", t.colour === null || t.colour === undefined ? "bg-foreground" : DOT[t.colour % DOT.length])} />
              <span className="mt-0.5 max-w-28 truncate rounded bg-background/85 px-1 text-sm text-foreground">{t.label}</span>
            </span>
          ) : null;
        })}
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-3 text-sm text-muted-foreground">
        <span>{onPick ? (onCorner && corners.length > 0 ? t("Click the map to draw, drag a dot to move it") : t("Click the map to draw")) : things.length === 1 ? t("1 Thing on the map") : t("{n} Things on the map", { n: things.length })}</span>
        <span>Map © OpenStreetMap</span>
      </figcaption>
    </figure>
  );
}

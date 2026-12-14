// SPDX-License-Identifier: Apache-2.0
"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { cn } from "./logic";
import { useUiWords } from "./words";

/** A block on a drawing: where it is and how big, each from 0 to 1 of the drawing's width and height. */
export type FreeItem = { id: string; at: { x: number; y: number; w: number; h: number } };
/** One press of an arrow key moves or sizes a block by this much of the drawing. */
const KEY_STEP = 0.01;
const percent = (part: number) => `${Math.round(part * 10_000) / 100}%`;

/**
 * Blocks placed freely on a drawing, the sibling of `BoardGrid`. Each block sits where it was put, the
 * later ones over the earlier ones, on a background picture or on nothing. The drawing keeps its
 * shape (16 to 10, or the picture's own) and is never narrower than a tablet: a small screen scrolls
 * it sideways. `editing`: a block is picked by pressing it, carried by dragging it or with the arrow
 * keys, and sized by its corner or with Shift and the arrow keys; `tools` for the picked block are
 * shown above the drawing. Like the grid it only says where a block was carried (`onMove`, `onSize`,
 * in parts of the drawing): the caller decides where it may go.
 */
export function DrawingBoard<T extends FreeItem>({
  items, editing = false, background = null, label, nameOf, onMove, onSize, tools, children, className,
}: {
  items: readonly T[];
  editing?: boolean;
  /** A picture behind the blocks: an address this page made itself (`blob:`), never a file's own. */
  background?: string | null;
  /** What the drawing is called, for people who cannot see it. */
  label?: string;
  /** What a block is called, for the handles' labels. */
  nameOf?(item: T): string;
  onMove?(id: string, x: number, y: number): void;
  onSize?(id: string, w: number, h: number): void;
  /** More buttons for the picked block while editing (change, remove). */
  tools?(item: T): ReactNode;
  children(item: T): ReactNode;
  className?: string;
}) {
  const t = useUiWords();
  const canvas = useRef<HTMLDivElement>(null);
  const held = useRef<{ id: string; what: "move" | "size"; px: number; py: number; from: FreeItem["at"] } | null>(null);
  const [pickedId, setPicked] = useState<string | null>(null);
  const picked = editing ? items.find((item) => item.id === pickedId) ?? null : null;

  const start = (item: T, what: "move" | "size") => (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    setPicked(item.id);
    held.current = { id: item.id, what, px: event.clientX, py: event.clientY, from: { ...item.at } };
  };
  const drag = (event: PointerEvent<HTMLButtonElement>) => {
    const now = held.current;
    if (!now || !canvas.current) return;
    const box = canvas.current.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    const [dx, dy] = [(event.clientX - now.px) / box.width, (event.clientY - now.py) / box.height];
    if (dx === 0 && dy === 0) return;
    if (now.what === "move") onMove?.(now.id, now.from.x + dx, now.from.y + dy);
    else onSize?.(now.id, now.from.w + dx, now.from.h + dy);
  };
  const stop = () => {
    held.current = null;
  };
  const keys = (item: T, what: "move" | "size") => (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step) return;
    event.preventDefault();
    const [dx, dy] = [step[0]! * KEY_STEP, step[1]! * KEY_STEP];
    if (what === "size" || event.shiftKey) onSize?.(item.id, item.at.w + dx, item.at.h + dy);
    else onMove?.(item.id, item.at.x + dx, item.at.y + dy);
  };

  return (
    <div data-drawing data-editing={editing || undefined} className={cn("grid gap-3", className)}>
      {editing && (
        <div className="flex min-h-11 flex-wrap items-center gap-2">
          {picked ? (
            <>
              <p className="mr-auto min-w-0 truncate font-semibold text-foreground">{nameOf ? nameOf(picked) : t("This block")}</p>
              {tools?.(picked)}
            </>
          ) : (
            <p className="text-muted-foreground">{t("Press a block to pick it.")}</p>
          )}
        </div>
      )}
      {/* The handle of a block at the edge reaches past the drawing: while editing there is room around it. */}
      <div role="group" aria-label={label ?? t("Drawing")} tabIndex={editing ? undefined : 0} className={cn("overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", editing && "p-6")}>
        <div ref={canvas} data-canvas className={cn("relative min-w-[48rem] rounded-lg border border-border bg-background", !background && "aspect-[16/10]", editing && "outline-2 outline-offset-4 outline-dashed outline-border")}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn from bytes the page asked for itself */}
          {background && <img src={background} alt="" draggable={false} data-background className="block w-full select-none rounded-lg" />}
          <ul className="absolute inset-0">
            {items.map((item) => {
              const name = nameOf?.(item);
              const isPicked = picked?.id === item.id;
              return (
                <li
                  key={item.id}
                  data-block={item.id}
                  data-at={`${item.at.x},${item.at.y},${item.at.w},${item.at.h}`}
                  className="absolute"
                  style={{ left: percent(item.at.x), top: percent(item.at.y), width: percent(item.at.w), height: percent(item.at.h) }}
                >
                  <div className={cn("flex h-full w-full flex-col overflow-hidden", editing && "pointer-events-none select-none")}>{children(item)}</div>
                  {editing && (
                    <button
                      type="button"
                      aria-pressed={isPicked}
                      aria-label={name ? t("Move {name}. Arrow keys move it. With Shift they change its size.", { name }) : t("Move this block. Arrow keys move it. With Shift they change its size.")}
                      className={cn("absolute inset-0 cursor-grab touch-none rounded-md outline-offset-1 active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-ring", isPicked ? "outline-2 outline-ring" : "outline-1 outline-dashed outline-input")}
                      onPointerDown={start(item, "move")}
                      onPointerMove={drag}
                      onPointerUp={stop}
                      onPointerCancel={stop}
                      onFocus={() => setPicked(item.id)}
                      onKeyDown={keys(item, "move")}
                    />
                  )}
                  {editing && isPicked && (
                    <button
                      type="button"
                      aria-label={name ? t("Change the size of {name}. Arrow keys make it wider or taller.", { name }) : t("Change the size of this block. Arrow keys make it wider or taller.")}
                      className="absolute left-full top-full z-10 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize touch-none items-center justify-center rounded-full border border-input bg-background text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      onPointerDown={start(item, "size")}
                      onPointerMove={drag}
                      onPointerUp={stop}
                      onPointerCancel={stop}
                      onKeyDown={keys(item, "size")}
                    >
                      <span aria-hidden>⤡</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

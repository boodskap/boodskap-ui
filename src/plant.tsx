// SPDX-License-Identifier: Apache-2.0
"use client";

import type { ReactNode } from "react";
import { cn } from "./logic";
import { useUiWords } from "./words";

/**
 * The parts of a plant (spec 070): a tank, a pipe, a valve, a pump, a motor, a fan, a heater, a lamp,
 * an alarm light and a label. Each is a small drawing that stretches to the room it is given, on a
 * Board's grid or on a drawing. Nothing is told by colour alone: what is on also has another shape
 * (a filled part, rays, dashes that move) and says so in words.
 */

const outline = "fill-muted stroke-input [stroke-width:2]";
const lines = "fill-none [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:2.5]";
type Tone = "primary" | "warning" | "danger";
const TONES: Record<Tone, string> = { primary: "text-primary", warning: "text-warning", danger: "text-danger" };
/** The colour of a part that is on. A Thing that stopped sending is drawn quiet. */
const toneOf = (on: boolean | null, stale: boolean, tone: Tone = "primary") => (on === true ? (stale ? "text-muted-foreground" : TONES[tone]) : "text-muted-foreground");

/**
 * A tank that fills from the bottom. `fill` is how full it is, 0 to 100 (null: nothing arrived yet);
 * the percent is always written under it, and `value` beside it when that says more ("1,450 L").
 */
export function Tank({ fill, value, label, stale = false, className }: { fill: number | null; /** The number with its unit, as the Thing sent it. */ value?: string; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const percent = fill !== null && Number.isFinite(fill) ? Math.round(Math.min(100, Math.max(0, fill))) : null;
  const [width, height, pad] = [64, 120, 6];
  const inner = height - 2 * pad;
  // A tank that sends percent has said its number already.
  const more = value !== undefined && value !== "" && value.replace(/\s/g, "") !== `${percent}%` ? value : null;
  const says = percent === null ? t("{label}: no value yet", { label }) : more ? t("{label}: {value}, {percent}% full", { label, value: more, percent }) : t("{label}: {percent}% full", { label, percent });
  return (
    <figure data-part="tank" data-fill={percent ?? ""} className={cn("flex min-h-0 flex-col items-center gap-1", className)}>
      <svg role="img" aria-label={says} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="min-h-8 w-full flex-1 basis-12">
        <rect x={1.5} y={1.5} width={width - 3} height={height - 3} rx={6} className={outline} vectorEffect="non-scaling-stroke" />
        {percent !== null && percent > 0 && (
          <rect data-water x={pad} y={(pad + inner * (1 - percent / 100)).toFixed(1)} width={width - 2 * pad} height={Math.max(2, (inner * percent) / 100).toFixed(1)} rx={2} fill="currentColor" className={stale ? "text-muted-foreground" : "text-primary"} />
        )}
        {/* Quarter marks on the side, so half full reads as half without the number. */}
        {[0.25, 0.5, 0.75].map((mark) => <path key={mark} d={`M${width - 16} ${(pad + inner * (1 - mark)).toFixed(1)}h10`} className="fill-none stroke-input [stroke-width:2]" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <figcaption aria-hidden className="grid shrink-0 justify-items-center text-center leading-tight">
        <span className={cn("text-sm font-semibold tabular-nums", percent === null || stale ? "text-muted-foreground" : "text-foreground")}>{percent === null ? "—" : `${percent}%`}</span>
        {more && <span className="text-xs tabular-nums text-muted-foreground">{more}</span>}
      </figcaption>
    </figure>
  );
}

/**
 * A pipe. While something flows, dashes run along it the way it runs (`dir`); a still pipe is empty.
 * Whoever cannot see it is told in words. The dashes stand still for people who asked for less motion.
 */
export function Pipe({ flowing, dir = "right", label, stale = false, className }: { flowing: boolean; dir?: "right" | "left" | "down" | "up"; label: string; stale?: boolean; className?: string }) {
  const t = useUiWords();
  const upright = dir === "down" || dir === "up";
  const [width, height] = upright ? [20, 100] : [100, 20];
  return (
    <svg
      role="img"
      aria-label={flowing ? t("{label}: flowing", { label }) : t("{label}: still", { label })}
      data-part="pipe"
      data-flowing={flowing}
      data-dir={dir}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("block h-full min-h-3 w-full min-w-3", className)}
    >
      <rect x={1} y={1} width={width - 2} height={height - 2} rx={3} className={outline} vectorEffect="non-scaling-stroke" />
      {flowing && (
        <path
          d={upright ? "M10 2V98" : "M2 10H98"}
          vectorEffect="non-scaling-stroke"
          className={cn("fill-none [stroke-dasharray:10_8] [stroke-width:4]", stale ? "stroke-muted-foreground" : "stroke-primary", dir === "left" || dir === "up" ? "ui-flow-back" : "ui-flow")}
        />
      )}
    </svg>
  );
}

/** The frame of a part's small picture. */
function Picture({ tone, children }: { tone: string; children: ReactNode }) {
  return <svg aria-hidden viewBox="0 0 48 48" className={cn("min-h-6 w-full flex-1 basis-6", tone)}>{children}</svg>;
}

type PartProps = { /** What the Thing last said (null: nothing yet). */ on: boolean | null; label: string; stale?: boolean; className?: string };

/** A part that is on or off: its picture, and under it the word. */
function Part({ part, on, label, stale = false, className, children }: PartProps & { part: string; children: ReactNode }) {
  const t = useUiWords();
  const word = on === null ? t("No value yet") : on ? t("On") : t("Off");
  return (
    <figure role="img" aria-label={`${label}: ${word}`} data-part={part} data-on={on ?? undefined} className={cn("flex min-h-0 flex-col items-center justify-center gap-0.5", className)}>
      {children}
      <figcaption className={cn("shrink-0 text-xs font-semibold", on === true && !stale ? "text-foreground" : "text-muted-foreground")}>{word}</figcaption>
    </figure>
  );
}

type PressProps = PartProps & {
  /** Given this, the part is a button: pressing asks for the other state. */
  onPress?(next: boolean): void;
  disabled?: boolean;
  /** What became of the last press ("Sent", "Done"), said under it. */
  note?: ReactNode;
};

/** A part a person may press: a real button when `onPress` is given, otherwise only its picture and word. */
function Pressable({ part, on, label, stale = false, onPress, disabled = false, note, className, words, children }: PressProps & { part: string; words: readonly [on: string, off: string]; children: ReactNode }) {
  const t = useUiWords();
  const word = on === null ? t("No value yet") : on ? words[0] : words[1];
  const body = (
    <>
      {children}
      <span className={cn("shrink-0 text-xs font-semibold", on === true && !stale ? "text-foreground" : "text-muted-foreground")}>{word}</span>
    </>
  );
  const inside = "flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-0.5";
  return (
    <div data-part={part} data-on={on ?? undefined} className={cn("flex min-h-0 flex-col items-center gap-0.5", className)}>
      {onPress ? (
        <button
          type="button"
          aria-pressed={on === true}
          aria-label={label}
          disabled={disabled}
          onClick={() => onPress(on !== true)}
          className={cn(inside, "cursor-pointer rounded-md border border-input bg-background p-0.5 hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:hover:border-input")}
        >
          {body}
        </button>
      ) : (
        <div role="img" aria-label={`${label}: ${word}`} className={inside}>{body}</div>
      )}
      {note !== undefined && note !== null && <p role="status" className="w-full shrink-0 truncate text-center text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** A valve: open (filled) or shut (empty, with a bar across). With `onPress` it is pressed to open and shut it. */
export function Valve(props: PressProps) {
  const t = useUiWords();
  const open = props.on === true;
  return (
    <Pressable part="valve" words={[t("It is open"), t("It is shut")]} {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false)}>
        <path d="M24 24V11M16 11h16" className={cn(lines, "stroke-input")} />
        <path d="M6 14L24 24L6 34ZM42 14L24 24L42 34Z" className={cn("[stroke-linejoin:round] [stroke-width:2]", open ? "fill-current stroke-current" : "fill-muted stroke-input")} />
        {props.on === false && <path d="M24 16V32" className="fill-none stroke-input [stroke-linecap:round] [stroke-width:4]" />}
      </Picture>
    </Pressable>
  );
}

/** A pump: running (its arrow filled) or stopped (only its outline). With `onPress` it is pressed to start and stop it. */
export function Pump(props: PressProps) {
  const t = useUiWords();
  const running = props.on === true;
  return (
    <Pressable part="pump" words={[t("Running"), t("Stopped")]} {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false)}>
        <path d="M17 36l-4 7h22l-4-7" className={cn(lines, "stroke-input")} />
        <circle cx={24} cy={23} r={15} className={cn("fill-muted [stroke-width:2.5]", running ? "stroke-current" : "stroke-input")} />
        <path d="M18 15L33 23L18 31Z" className={cn("[stroke-linejoin:round] [stroke-width:2]", running ? "fill-current stroke-current" : "fill-none stroke-input")} />
      </Picture>
    </Pressable>
  );
}

/** A motor: its rotor turns while it is on. */
export function Motor(props: PartProps) {
  const on = props.on === true;
  return (
    <Part part="motor" {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false)}>
        <path d="M10 35v5h20v-5M34 24h9" className={cn(lines, "stroke-input")} />
        <rect x={6} y={13} width={28} height={22} rx={4} className={outline} />
        <g className={on ? "ui-spin" : undefined}>
          <circle cx={20} cy={24} r={7} className={cn("[stroke-width:2.5]", on ? "fill-current stroke-current" : "fill-none stroke-input")} />
          <path d="M20 17v14M13 24h14" className={cn(lines, on ? "stroke-muted" : "stroke-input")} />
        </g>
      </Picture>
    </Part>
  );
}

/** A fan: its blades are filled and spin while it is on. */
export function Fan(props: PartProps) {
  const on = props.on === true;
  return (
    <Part part="fan" {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false)}>
        <circle cx={24} cy={24} r={21} className={outline} />
        <g className={on ? "ui-spin" : undefined}>
          {/* Keeps the middle of the blades in the middle of the fan while they turn. */}
          <circle cx={24} cy={24} r={18} className="fill-none stroke-none" />
          {[0, 120, 240].map((turn) => (
            <path key={turn} d="M24 24C18 16 20 7 26 7C31 9 30 18 24 24Z" transform={`rotate(${turn} 24 24)`} className={cn("[stroke-linejoin:round] [stroke-width:2]", on ? "fill-current stroke-current" : "fill-none stroke-input")} />
          ))}
        </g>
        <circle cx={24} cy={24} r={3} className={on ? "fill-current" : "fill-input"} />
      </Picture>
    </Part>
  );
}

/** A heater: its coil is drawn stronger and warmth rises from it while it is on. */
export function Heater(props: PartProps) {
  const on = props.on === true;
  return (
    <Part part="heater" {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false, "warning")}>
        <rect x={4} y={24} width={40} height={18} rx={4} className={outline} />
        <path d="M9 38l4-10 4 10 4-10 4 10 4-10 4 10 4-10 2 5" className={cn(lines, on ? "stroke-current" : "stroke-input")} />
        {on && <path d="M13 19c-3-4 3-7 0-12M24 19c-3-4 3-7 0-12M35 19c-3-4 3-7 0-12" className={cn(lines, "stroke-current")} />}
      </Picture>
    </Part>
  );
}

/** A lamp: its bulb is filled and has rays while it is on. */
export function Lamp(props: PartProps) {
  const on = props.on === true;
  return (
    <Part part="lamp" {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false, "warning")}>
        <path d="M19 33h10v6H19zM21 43h6" className={cn(lines, "stroke-input")} />
        <circle cx={24} cy={22} r={10} className={cn("[stroke-width:2.5]", on ? "fill-current stroke-current" : "fill-muted stroke-input")} />
        {on && <path d="M24 3v5M7 22h5M41 22h-5M11 8l4 4M37 8l-4 4" className={cn(lines, "stroke-current")} />}
      </Picture>
    </Part>
  );
}

/** An alarm light: its dome is filled, has rays and flashes while something is wrong. */
export function AlarmLight(props: PartProps) {
  const on = props.on === true;
  return (
    <Part part="alarmlight" {...props}>
      <Picture tone={toneOf(props.on, props.stale ?? false, "danger")}>
        <path d="M13 35V25a11 11 0 0 1 22 0V35Z" className={cn("[stroke-linejoin:round] [stroke-width:2.5]", on ? "ui-flash fill-current stroke-current" : "fill-muted stroke-input")} />
        <rect x={7} y={35} width={34} height={8} rx={2} className={outline} />
        {on && <path d="M24 4v5M7 12l4 4M41 12l-4 4" className={cn(lines, "stroke-current")} />}
      </Picture>
    </Part>
  );
}

/** A few words on a drawing, on a plate of their own so they read on any background. */
export function PlantLabel({ text, className }: { text: string; className?: string }) {
  return <p data-part="label" className={cn("flex min-h-0 items-center overflow-hidden rounded-md bg-card px-2 text-sm font-semibold leading-tight text-card-foreground", className)}><span className="min-w-0 truncate">{text}</span></p>;
}

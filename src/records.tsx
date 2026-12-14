// SPDX-License-Identifier: Apache-2.0
"use client";

import { Button } from "./button";
import { useNow } from "./blocks";
import { agoText, cn, recordCell, type UiWords } from "./logic";
import { useUiWords } from "./words";

export type RecordsColumnType = "text" | "number" | "yes-no" | "date";
export type RecordsColumn = { key: string; label: string; type: RecordsColumnType };
/** One record: its id and what is in each column, by the column's key. */
export type RecordsRow = { id: string; row: Readonly<Record<string, string | number | boolean | null | undefined>> };

/**
 * A table of records. Each cell is shown by its column's type: words, a number, Yes or No, a day.
 * With `onChange`, `onDelete` and `onAdd` it has a button for each; without them it is only read.
 * A table wider or taller than its block scrolls inside it, and its headings stay in sight.
 */
export function RecordsTable<T extends RecordsRow>({ columns, rows, label, onAdd, onChange, onDelete, empty, className }: {
  columns: readonly RecordsColumn[];
  rows: readonly T[];
  /** The table's name, for screen readers. */
  label: string;
  onAdd?: (() => void) | undefined;
  onChange?: ((row: T) => void) | undefined;
  onDelete?: ((row: T) => void) | undefined;
  empty?: string;
  className?: string;
}) {
  const t = useUiWords();
  const add = onAdd && <div><Button variant="secondary" onClick={onAdd}>{t("Add a record")}</Button></div>;
  if (rows.length === 0) {
    return (
      <div className={cn("grid content-start gap-3", className)}>
        <p className="text-muted-foreground">{empty ?? t("No records yet")}</p>
        {add}
      </div>
    );
  }
  const first = columns[0];
  // What a record is called on its buttons: what its first column says. Nothing there: "this record".
  const nameOf = (row: T) => (first ? recordCell(first.type, row.row[first.key], t) : "");
  const acts = Boolean(onChange || onDelete);
  return (
    <div className={cn("flex min-h-0 min-w-0 flex-col gap-3", className)}>
      <div className="min-h-0 max-w-full overflow-auto rounded-md border border-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" tabIndex={0} role="region" aria-label={rows.length === 1 ? t("{label}: 1 record", { label }) : t("{label}: {n} records", { label, n: rows.length.toLocaleString("en-US") })}>
        <table className="w-max min-w-full border-collapse text-left">
          <thead>
            <tr>
              {columns.map((c) => <th key={c.key} scope="col" className={cn("sticky top-0 whitespace-nowrap bg-muted px-3 py-2 text-sm font-semibold text-foreground", c.type === "number" && "text-right")}>{c.label}</th>)}
              {acts && <th scope="col" className="sticky top-0 bg-muted px-3 py-2"><span className="sr-only">{t("What you can do")}</span></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-border">
                {columns.map((c) => {
                  const text = recordCell(c.type, row.row[c.key], t);
                  return (
                    <td key={c.key} className={cn("max-w-72 truncate px-3 py-2 text-foreground", c.type === "number" && "text-right tabular-nums", c.type !== "text" && "whitespace-nowrap")}>
                      {text === "" ? <span className="text-muted-foreground"><span aria-hidden>–</span><span className="sr-only">{t("Nothing")}</span></span> : text}
                    </td>
                  );
                })}
                {acts && (
                  <td className="px-3 py-1">
                    <span className="flex justify-end gap-2">
                      {onChange && <Button variant="secondary" aria-label={nameOf(row) ? t("Change {name}", { name: nameOf(row) }) : t("Change this record")} onClick={() => onChange(row)}>{t("Change")}</Button>}
                      {onDelete && <Button variant="ghost" aria-label={nameOf(row) ? t("Delete {name}", { name: nameOf(row) }) : t("Delete this record")} onClick={() => onDelete(row)}>{t("Delete")}</Button>}
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {add}
    </div>
  );
}

export type AlertRow = {
  id: string;
  title: string;
  /** The Thing it is about, as people read it. */
  thing?: string | null;
  /** When it was raised: milliseconds, or a time as text. */
  since: number | string;
  /** "open": nobody has taken it. "taken": someone is on it. */
  state: "open" | "taken";
  urgent?: boolean;
  /** Who took it, as people read it. */
  takenBy?: string | null;
  /** Where its own page is. */
  href?: string;
};

/**
 * The alerts that are open now: what each is about, which Thing, since when, and whether someone has
 * taken it. An urgent one says "Urgent" in words and has a stronger edge. With `onTake`, an alert
 * nobody has taken gets a "Take it" button.
 */
export function AlertList<T extends AlertRow>({ alerts, onTake, busy = null, now, empty, className }: {
  alerts: readonly T[];
  onTake?: ((alert: T) => void) | undefined;
  /** The id of the alert being taken right now: its button waits. */
  busy?: string | null;
  /** The time to compare with. Default: the clock, checked every 10 seconds. */
  now?: number;
  empty?: string;
  className?: string;
}) {
  const t = useUiWords();
  const clock = useNow(now);
  if (alerts.length === 0) return <p className={cn("text-muted-foreground", className)}><span aria-hidden>✓ </span>{empty ?? t("No alerts are open")}</p>;
  return (
    <ul className={cn("grid min-h-0 content-start gap-2 overflow-y-auto", className)}>
      {alerts.map((alert) => {
        const at = new Date(alert.since).getTime();
        const title = alert.urgent ? t("Urgent: {title}", { title: alert.title }) : alert.title;
        const state = alert.state === "taken" ? (alert.takenBy ? t("Taken by {name}", { name: alert.takenBy }) : t("Taken")) : t("Nobody has taken it");
        return (
          <li key={alert.id} className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md border bg-card px-3 py-2", alert.urgent ? "border-2 border-danger" : "border-border")}>
            <div className="grid min-w-0 gap-0.5">
              <p className="break-words font-semibold text-card-foreground">
                {alert.href ? <a href={alert.href} className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{title}</a> : title}
              </p>
              <p className="text-sm text-muted-foreground">
                {alert.thing ? `${alert.thing} · ` : ""}
                {!Number.isNaN(at) && <time dateTime={new Date(at).toISOString()}>{clock === null ? "" : `${agoText(clock - at, t)} · `}</time>}
                <span className={cn("font-medium", alert.state === "open" && "text-warning")}>{state}</span>
              </p>
            </div>
            {onTake && alert.state === "open" && <Button variant="secondary" disabled={busy === alert.id} aria-label={t("Take it: {title}", { title: alert.title })} onClick={() => onTake(alert)}>{busy === alert.id ? t("Taking…") : t("Take it")}</Button>}
          </li>
        );
      })}
    </ul>
  );
}

export type GroupButtonState = "idle" | "busy" | "sent" | "failed";
export type GroupButton = {
  label: string;
  /** What became of its last press. Default "idle". */
  state?: GroupButtonState;
  /** That, in the caller's own words ("Done", "It did not answer"), in place of the usual ones. */
  saying?: string;
};
const sayingOf = (state: GroupButtonState, t: UiWords): string => (state === "busy" ? t("Sending…") : state === "sent" ? t("Sent") : state === "failed" ? t("It could not be sent") : "");
const SIGN: Record<GroupButtonState, string> = { idle: "", busy: "…", sent: "✓", failed: "!" };

/**
 * A few buttons side by side, each sending something of its own. A button that is being sent waits;
 * what became of each press is said in words under the buttons, as for the single button block.
 */
export function ButtonGroup({ buttons, onPress, label, disabled = false, hint, className }: {
  buttons: readonly GroupButton[];
  onPress(index: number): void;
  /** What the group is for, for screen readers. */
  label: string;
  /** Nobody may press them (looking only, or changing the Board). */
  disabled?: boolean;
  /** What stands under the buttons until one was pressed. */
  hint?: string;
  className?: string;
}) {
  const t = useUiWords();
  const said = buttons.filter((b) => (b.state ?? "idle") !== "idle").map((b) => `${b.label}: ${b.saying ?? sayingOf(b.state!, t)}`);
  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {buttons.map((button, i) => {
          const state = button.state ?? "idle";
          return (
            <Button key={`${button.label}-${i}`} variant={i === 0 ? "primary" : "secondary"} data-state={state} disabled={disabled || state === "busy"} onClick={() => onPress(i)}>
              {button.label}
              {SIGN[state] && <span aria-hidden>{SIGN[state]}</span>}
            </Button>
          );
        })}
      </div>
      <p role="status" className="mt-auto text-sm text-muted-foreground">{said.length > 0 ? said.join(". ") : hint ?? t("Press one to send")}</p>
    </div>
  );
}

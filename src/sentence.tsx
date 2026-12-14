// SPDX-License-Identifier: Apache-2.0
"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "./logic";

/**
 * A sentence with blanks to fill in: "When [temperature] is [over] [30]". The words are plain text; each
 * blank is a real form control with its own label for screen readers, and the line wraps on a phone.
 */
export function Sentence({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-x-2.5 gap-y-3 text-xl leading-relaxed text-foreground", className)}>{children}</div>;
}

const BLANK =
  "min-h-11 max-w-full rounded-md border-2 border-input bg-background px-3 text-lg font-semibold text-foreground hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

/** A blank filled by choosing from a list. */
export function Blank<T extends string>({ label, value, options, onChange, disabled, className }: {
  label: string; value: T; options: readonly { id: T; name: string }[]; onChange(next: T): void; disabled?: boolean; className?: string;
}) {
  return (
    <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as T)} className={cn(BLANK, "pr-8", className)}>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );
}

/** A blank filled by typing: a number, a time, a few words. */
export function BlankInput({ label, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "aria-label"> & { label: string }) {
  return <input aria-label={label} className={cn(BLANK, "w-28 placeholder:font-normal placeholder:text-muted-foreground", className)} {...rest} />;
}

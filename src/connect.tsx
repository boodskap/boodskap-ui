// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState, type ReactNode } from "react";
import qrcode from "qrcode-generator";
import { cn } from "./logic";
import { useUiWords } from "./words";

type ChoiceProps = {
  /** A small picture that says it without words. Decoration: the title carries the meaning. */
  picture: string;
  title: string;
  /** One line: what happens when you pick it. */
  children?: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
};

/** One of a few large answers to a question. The whole card is the button. */
export function Choice({ picture, title, children, href, onClick, className }: ChoiceProps) {
  const look = cn(
    "flex min-h-28 w-full items-center gap-4 rounded-xl border-2 border-border bg-card p-5 text-left text-card-foreground",
    "hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    className,
  );
  const inside = (
    <>
      <span aria-hidden className="text-4xl leading-none">{picture}</span>
      <span className="grid gap-1">
        <span className="text-xl font-semibold">{title}</span>
        {children && <span className="text-muted-foreground">{children}</span>}
      </span>
    </>
  );
  return href ? <a href={href} onClick={onClick} className={look}>{inside}</a> : <button type="button" onClick={onClick} className={look}>{inside}</button>;
}

/** The squares of a QR code as one SVG path. */
export function qrPath(value: string): { path: string; count: number } {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  let path = "";
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) if (qr.isDark(row, col)) path += `M${col} ${row}h1v1h-1z`;
  }
  return { path, count };
}

/**
 * A code a phone's camera can read, so nothing has to be typed. Always black on white, on either theme:
 * cameras need it that way. The label says what scanning it does.
 */
export function QrCode({ value, label, size = 220, className }: { value: string; label: string; size?: number; className?: string }) {
  const { path, count } = qrPath(value);
  const quiet = 4;
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`${-quiet} ${-quiet} ${count + 2 * quiet} ${count + 2 * quiet}`} shapeRendering="crispEdges" className={cn("rounded-lg", className)}>
      <rect x={-quiet} y={-quiet} width={count + 2 * quiet} height={count + 2 * quiet} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}

/** Something to copy, with a button that copies it and says so. */
export function CopyCode({ children, label, className }: { children: string; label?: string; className?: string }) {
  const t = useUiWords();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(children);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className={cn("grid gap-2", className)}>
      <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 font-mono text-sm text-foreground"><code>{children}</code></pre>
      <div className="flex items-center gap-3">
        <button type="button" onClick={copy} className="min-h-11 rounded-md bg-primary px-5 text-base font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {label ?? t("Copy")}
        </button>
        <span role="status" className="text-sm font-medium text-success">{copied ? t("Copied") : ""}</span>
      </div>
    </div>
  );
}

/** A few views of the same thing, one shown at a time. Arrow keys are not needed: each tab is a button. */
export function Tabs<T extends string>({ tabs, value, onChange, label, className }: { tabs: readonly { id: T; name: string }[]; value: T; onChange(next: T): void; label: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={tab.id === value}
          onClick={() => onChange(tab.id)}
          className={cn(
            "min-h-11 rounded-md border px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            tab.id === value ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background text-foreground hover:bg-muted",
          )}
        >
          {tab.name}
        </button>
      ))}
    </div>
  );
}

/** Something is being waited for, and the screen will change by itself when it comes. */
export function Waiting({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={cn("flex items-center gap-3 rounded-lg border border-dashed border-input px-4 py-3 text-lg font-medium text-foreground", className)}>
      <span aria-hidden className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
      {children}
    </p>
  );
}

// SPDX-License-Identifier: Apache-2.0
"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "./logic";
import { useUiWords } from "./words";

export type ToastKind = "info" | "success" | "danger";
type Toast = { id: number; kind: ToastKind; text: string };

const marks: Record<ToastKind, { sign: string; colour: string }> = {
  info: { sign: "i", colour: "text-link border-link" },
  success: { sign: "✓", colour: "text-success border-success" },
  danger: { sign: "!", colour: "text-danger border-danger" },
};

/** What one toast looks like. The kind is shown by a sign as well as a colour. */
export function ToastView({ kind = "info", text, onDismiss }: { kind?: ToastKind; text: string; onDismiss?: () => void }) {
  const t = useUiWords();
  const mark = marks[kind];
  return (
    <div className="ui-rise flex w-full max-w-sm items-start gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-xl">
      <span aria-hidden className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full border text-sm font-bold", mark.colour)}>{mark.sign}</span>
      <p className="flex-1">{text}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label={t("Dismiss")} className="-m-1 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          ×
        </button>
      )}
    </div>
  );
}

const ToastContext = createContext<((text: string, kind?: ToastKind) => void) | null>(null);

/** Short messages that appear in a corner and leave on their own. Wrap the app in this once. */
export function ToastProvider({ children, lifetimeMs = 5000 }: { children: ReactNode; lifetimeMs?: number }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback(
    (text: string, kind: ToastKind = "info") => {
      const id = next.current++;
      // At most three at once: the oldest makes room.
      setToasts((list) => [...list.slice(-2), { id, kind, text }]);
      setTimeout(() => dismiss(id), lifetimeMs);
    },
    [dismiss, lifetimeMs],
  );
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Always in the page, so screen readers announce what is added to it. */}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-sm">
            <ToastView kind={t.kind} text={t.text} onDismiss={() => dismiss(t.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/** `const toast = useToast(); toast("Saved", "success")` */
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast needs a <ToastProvider> above it.");
  return show;
}

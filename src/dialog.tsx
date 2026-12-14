// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "./logic";

type Content = {
  title: string;
  /** One or two plain sentences: what will happen. */
  children?: ReactNode;
  /** The buttons, most important last. */
  actions?: ReactNode;
};

/** What a dialog looks like. Used by Dialog, and on its own wherever a still picture of one is needed. */
export function DialogSurface({ title, children, actions, titleId, wide = false, className }: Content & { titleId?: string; /** Room for something to work on. */ wide?: boolean; className?: string }) {
  return (
    <div className={cn("w-full rounded-xl border border-border bg-background p-6 text-foreground shadow-2xl", wide ? "max-w-2xl" : "max-w-md", className)}>
      <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
      {children && <div className="mt-2 text-muted-foreground">{children}</div>}
      {actions && <div className="mt-6 flex flex-wrap justify-end gap-3">{actions}</div>}
    </div>
  );
}

/**
 * A question that must be answered before going on. Built on the browser's own <dialog>, which keeps the
 * keyboard inside it, closes on Escape and gives the focus back afterwards.
 */
export function Dialog({ open, onClose, wide = false, ...content }: Content & { open: boolean; onClose: () => void; /** Room for something to work on, such as a picture to place things on. */ wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // A click on the dimmed area around the dialog closes it.
        if (event.target === ref.current) onClose();
      }}
      className={cn("m-auto w-[calc(100%-2rem)] bg-transparent p-0 backdrop:bg-black/60", wide ? "max-w-2xl" : "max-w-md")}
    >
      <DialogSurface titleId={titleId} wide={wide} className="ui-rise" {...content} />
    </dialog>
  );
}

// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import { cn } from "./logic";

type Props = {
  title: string;
  /** Why there is nothing here yet, in one sentence. */
  children?: ReactNode;
  /** What to do next: an empty screen always offers a way forward. Usually a Button or ButtonLink. */
  suggestion: ReactNode;
  className?: string;
};

export function EmptyState({ title, children, suggestion, className }: Props) {
  return (
    <div className={cn("grid justify-items-center gap-3 rounded-lg border border-dashed border-input px-6 py-10 text-center", className)}>
      <h3 className="text-xl font-semibold text-foreground">{title}</h3>
      {children && <p className="max-w-sm text-muted-foreground">{children}</p>}
      <div className="mt-2">{suggestion}</div>
    </div>
  );
}

// SPDX-License-Identifier: Apache-2.0
import { useId, type InputHTMLAttributes } from "react";
import { cn } from "./logic";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  /** Every field has a name people can read. */
  label: string;
  /** Keep the label for screen readers only, when the page already says what the field is. */
  hideLabel?: boolean;
  hint?: string;
  /** What is wrong, in plain words. Shown in place of the hint. */
  error?: string;
};

export function Input({ label, hideLabel, hint, error, className, ...rest }: Props) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-foreground"}>{label}</label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        className={cn(
          "min-h-11 w-full rounded-md border bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground",
          "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60",
          error ? "border-danger" : "border-input",
          className,
        )}
        {...rest}
      />
      {note && <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("text-sm", error ? "text-danger" : "text-muted-foreground")}>{note}</p>}
    </div>
  );
}

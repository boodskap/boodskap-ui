// SPDX-License-Identifier: Apache-2.0
import { cn } from "./logic";

/** The four accounts a person may sign in with (spec 106), in the order the buttons stand in. */
export type Provider = "google" | "microsoft" | "apple" | "github";
/** Their names are names: the same in every language. */
export const PROVIDER_NAMES: Record<Provider, string> = { google: "Google", microsoft: "Microsoft", apple: "Apple", github: "GitHub" };

const APPLE =
  "M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701";
const GITHUB =
  "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z";

/**
 * A provider's own mark, beside its name on a button. It says nothing itself: the button's words
 * name the provider. Google's and Microsoft's are their four colours, never changed, on a dark plate
 * where each is seen on the light theme and the dark one alike; Apple's and GitHub's are one colour,
 * the colour of the words beside them.
 */
export function ProviderMark({ provider, className }: { provider: Provider; className?: string }) {
  const size = cn("h-6 w-6 shrink-0", className);
  if (provider === "apple") {
    return <svg aria-hidden data-provider-mark="apple" viewBox="0 0 24 24" className={cn(size, "fill-current")}><path d={APPLE} /></svg>;
  }
  if (provider === "github") {
    return <svg aria-hidden data-provider-mark="github" viewBox="0 0 16 16" className={cn(size, "fill-current")}><path fillRule="evenodd" d={GITHUB} /></svg>;
  }
  return (
    <span aria-hidden data-provider-mark={provider} className={cn(size, "grid place-items-center rounded-sm bg-mark-plate")}>
      {provider === "google" ? (
        <svg viewBox="0 0 48 48" className="h-4 w-4">
          <path className="fill-google-red" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
          <path className="fill-google-blue" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
          <path className="fill-google-yellow" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
          <path className="fill-google-green" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
      ) : (
        <svg viewBox="0 0 21 21" className="h-4 w-4">
          <path className="fill-microsoft-red" d="M0 0h10v10H0z" />
          <path className="fill-microsoft-green" d="M11 0h10v10H11z" />
          <path className="fill-microsoft-blue" d="M0 11h10v10H0z" />
          <path className="fill-microsoft-yellow" d="M11 11h10v10H11z" />
        </svg>
      )}
    </span>
  );
}

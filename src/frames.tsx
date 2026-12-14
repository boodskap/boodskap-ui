// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { useNow } from "./blocks";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./button";
import { QrCode, qrPath } from "./connect";
import { FRAME_HTML, FRAME_SANDBOX, FRAME_VALUES, cn, countdownParts, countdownText, frameSaysReady, httpsOnly, wordList, zoneClock, zonePlace } from "./logic";
import { useUiWords } from "./words";

const missing = "grid min-h-24 place-items-center rounded-md border border-dashed border-input px-4 py-6 text-center text-muted-foreground";

/**
 * The frame a person's own HTML runs in. It is only the frame: the document at `src` is served from
 * somewhere else and speaks this protocol with the page:
 *
 * - the frame says `{ type: "boodskap:ready" }` when it has loaded;
 * - the page answers `{ type: "boodskap:html", html }`, then `{ type: "boodskap:values", values }`,
 *   and sends the values again each time they change.
 *
 * The sandbox is `allow-scripts` and nothing more: the frame has an origin of its own that is nobody's,
 * so it reads no cookie and no storage of the page and calls nothing as the person. For the same
 * reason the page can only post to it with "*", and it listens to nothing but the frame's own window.
 * When the HTML changes the frame starts again, so what the old HTML left behind is gone.
 */
export function OwnHtmlFrame({ src, html, values, title, className }: {
  /** Where the frame's own document is. */
  src: string;
  /** The person's HTML. */
  html: string;
  /** What the HTML is told: names and their newest values. */
  values: Readonly<Record<string, unknown>>;
  /** What the frame is, for screen readers. */
  title: string;
  className?: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  // How many times the frame has said it is ready: it says so again whenever it loads again.
  const [ready, setReady] = useState(0);
  // The frame starts again with other HTML or another document.
  const [turn, setTurn] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    setTurn((n) => n + 1);
  }, [html, src]);

  useEffect(() => {
    const hear = (event: MessageEvent) => {
      if (frameSaysReady(event, frame.current?.contentWindow)) setReady((n) => n + 1);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);

  // Values are compared by what they say, so a new object with the same values is not sent again.
  let told = "";
  try {
    told = JSON.stringify(values) ?? "";
  } catch {
    told = "";
  }
  const latest = useRef({ html, values });
  latest.current = { html, values };
  const sentHtml = useRef(-1);
  useEffect(() => {
    const inside = frame.current?.contentWindow;
    if (ready === 0 || !inside) return;
    // The frame's origin is nobody's ("null"), so there is no origin to name: "*" is the only way in.
    if (sentHtml.current !== ready) {
      sentHtml.current = ready;
      inside.postMessage({ type: FRAME_HTML, html: latest.current.html }, "*");
    }
    inside.postMessage({ type: FRAME_VALUES, values: told === "" ? {} : (JSON.parse(told) as unknown) }, "*");
  }, [ready, told]);

  return (
    <iframe
      key={turn}
      ref={frame}
      src={src}
      title={title}
      sandbox={FRAME_SANDBOX}
      referrerPolicy="no-referrer"
      allow=""
      className={cn("h-full min-h-24 w-full rounded-md border border-border bg-background", className)}
    />
  );
}

/** A video that plays when the person presses play. Without it: a plain "not there". */
export function VideoBlock({ src, title, className }: { /** The video's address. Null or empty: there is none. */ src: string | null; title: string; className?: string }) {
  const t = useUiWords();
  const [broken, setBroken] = useState<string | null>(null);
  useEffect(() => setBroken(null), [src]);
  if (!src || broken === src) return <div role="img" aria-label={t("{title}: the video is not there", { title })} className={cn(missing, className)}><p>{t("The video is not there")}</p></div>;
  return <video controls preload="metadata" playsInline src={src} title={title} aria-label={title} onError={() => setBroken(src)} className={cn("h-full max-h-full w-full rounded-md bg-muted", className)} />;
}

/**
 * One of the Space's own Pages or shared Boards, shown inside this one. The address must be https.
 * The sandbox lets the Page run and be itself (its own address, so it can ask for its own data), and
 * nothing more: no forms sent, no windows opened, and it cannot take the person away from this screen.
 */
export function PageInside({ src, title, className }: { src: string; title: string; className?: string }) {
  const t = useUiWords();
  const address = httpsOnly(src);
  if (!address) return <div role="img" aria-label={t("{title}: this Page cannot be shown here", { title })} className={cn(missing, className)}><p>{t("This Page cannot be shown here")}</p></div>;
  return <iframe src={address} title={title} sandbox="allow-scripts allow-same-origin" referrerPolicy="no-referrer" loading="lazy" allow="" className={cn("h-full min-h-24 w-full rounded-md border border-border bg-background", className)} />;
}

/** A code a phone can scan, with what it holds written under it. Always black on white, as cameras need it. */
export function QrBlock({ text, label, className }: { /** The address or words the code holds. */ text: string; /** What scanning it does, for screen readers. Default: "A code to scan" and the text. */ label?: string; className?: string }) {
  const t = useUiWords();
  let code: { path: string; count: number } | null = null;
  try {
    code = text === "" ? null : qrPath(text);
  } catch {
    code = null;
  }
  if (!code) return <p className={cn("text-muted-foreground", className)}>{text === "" ? t("Nothing to scan yet") : t("That is too long for a code")}</p>;
  return (
    <figure className={cn("grid min-h-0 justify-items-center gap-2", className)}>
      {/* It takes the width its block gives it, up to a size a camera reads from across a room. */}
      <QrCode value={text} label={label ?? t("A code to scan: {text}", { text })} className="h-auto w-full max-w-[14rem]" />
      <figcaption className="max-w-full break-all text-center text-sm text-muted-foreground">{text}</figcaption>
    </figure>
  );
}

// The key of each part, then what is written under its number: for many, and for one.
const PARTS = [["days", ...wordList("days", "day")], ["hours", ...wordList("hours", "hour")], ["minutes", ...wordList("minutes", "minute")], ["seconds", ...wordList("seconds", "second")]] as const;

/**
 * How long until a day and time: days, hours, minutes and seconds, counted each second. When the
 * moment has come it says "It is time." Nothing moves but the numbers, so there is nothing to still
 * for someone who asked for less motion; a listener is told the whole sentence, not every second.
 */
export function Countdown({ until, label, now, className }: {
  /** The moment it counts to, as an ISO time: "2026-12-31T23:59:00+05:30". */
  until: string;
  /** What it counts to, for screen readers: "New year". */
  label?: string;
  /** The time to count from. Default: the clock, each second. */
  now?: number;
  className?: string;
}) {
  const t = useUiWords();
  const clock = useNow(now, 1000);
  // Without a clock (the page is not open yet) the boxes are drawn empty, the same on the server and in the browser.
  const parts = countdownParts(until, clock ?? 0);
  if (!parts) return <p className={cn("text-muted-foreground", className)}>{t("No day and time is set")}</p>;
  const name = label ? `${label}: ` : "";
  if (clock !== null && parts.passed) return <p role="timer" aria-label={`${name}${t("It is time.")}`} className={cn("text-3xl font-semibold text-foreground", className)}>{t("It is time.")}</p>;
  return (
    <div role="timer" aria-label={clock === null ? `${name}${t("counting")}` : `${name}${countdownText(parts, t)}`} className={cn("grid grid-cols-4 gap-2 text-center", className)}>
      {PARTS.map(([key, many, one]) => (
        <p key={key} className="grid min-w-0 rounded-md bg-muted px-1 py-2">
          <span className="text-3xl font-semibold tabular-nums text-foreground">{clock === null ? "–" : parts[key]}</span>
          <span className="truncate text-sm text-muted-foreground">{t(clock !== null && parts[key] === 1 ? one : many)}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * The time in a place ("Asia/Kolkata"), counted each second, with the day and the place under it.
 * The time is put in once the page is open: the server never writes a time that is already old.
 */
export function Clock({ timeZone, label, now, className }: {
  /** An IANA time zone. Without one, or with one nobody knows: the reader's own. */
  timeZone?: string;
  /** What to call the place, in place of the zone's own name. */
  label?: string;
  /** The time to show. Default: the clock, each second. */
  now?: number;
  className?: string;
}) {
  const clock = useNow(now, 1000);
  const place = label ?? (timeZone ? zonePlace(timeZone) : "");
  if (clock === null) {
    return (
      <p className={cn("grid gap-0.5", className)}>
        <span aria-hidden className="whitespace-nowrap text-2xl font-semibold tabular-nums text-muted-foreground">––:––:––</span>
        <span className="text-sm text-muted-foreground">{place || " "}</span>
      </p>
    );
  }
  const { time, day } = zoneClock(clock, timeZone);
  return (
    <p className={cn("grid gap-0.5", className)}>
      <time dateTime={new Date(clock).toISOString()} className="whitespace-nowrap text-2xl font-semibold tabular-nums text-foreground">{time}</time>
      <span className="text-sm text-muted-foreground">{day}{place ? ` · ${place}` : ""}</span>
    </p>
  );
}

/** A big title over a group of blocks. */
export function BlockHeading({ text, level = 2, className }: { text: string; /** Which heading it is on its page. */ level?: 2 | 3; className?: string }) {
  const Tag = level === 3 ? "h3" : "h2";
  return <Tag className={cn("break-words font-semibold text-foreground", level === 3 ? "text-xl" : "text-2xl", className)}>{text}</Tag>;
}

/**
 * A button that opens a web address in a new tab. Only an https address becomes a link; anything
 * else (http, `javascript:`, a path) is shown as plain words that go nowhere.
 */
export function LinkButton({ href, text, variant = "secondary", size, className }: { href: string; text: string; variant?: ButtonVariant; size?: ButtonSize; className?: string }) {
  const t = useUiWords();
  const address = httpsOnly(href);
  if (!address) return <span data-not-a-link="" className={cn("inline-flex min-h-11 items-center font-semibold text-foreground", className)}>{text}</span>;
  return (
    <a href={address} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, size, className)}>
      {text}
      <span aria-hidden>↗</span>
      <span className="sr-only">{t("(opens in a new tab)")}</span>
    </a>
  );
}

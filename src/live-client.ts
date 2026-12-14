// SPDX-License-Identifier: Apache-2.0
/**
 * The client side of live: one open event stream from the API (GET /v1/spaces/{key}/live), kept open.
 * It reconnects by itself, asks for what it missed with the id of the last event it saw, and says
 * whether it is connected. No framework here, so it can be tested without a browser; useLive wraps it.
 */

export type LiveEvent =
  | { type: "value"; id: string; thing: string; signal: string; valueType: "number" | "boolean" | "text" | "location" | "time"; unit: string | null; value: number | boolean | string | { lat: number; lon: number }; at: string; /** Worked out by a calculated Signal: the Thing itself sent nothing. */ calculated?: boolean }
  | { type: "thing"; id: string; thing: string; event: "appeared" | "online" | "offline"; at: string }
  | { type: "message"; id: string; thing: string; via: string; payload: string; at: string }
  | { type: "board"; id: string; board: string; event: "made" | "changed" | "deleted"; at: string }
  | { type: "command"; id: string; thing: string; command: string; name: string; value: boolean | number | string | null; state: "waiting" | "sent" | "done" | "expired" | "taken_back"; at: string }
  | { type: "alert"; id: string; alert: string; event: "raised" | "changed" | "reminded"; state: "open" | "taken" | "done"; urgency: "normal" | "urgent"; title: string; thing: string | null; at: string }
  | { type: "group"; id: string; action: string; group: string | null; done: number; skipped: number; total: number; state: "waiting" | "done" | "stopped"; at: string }
  | { type: "zone"; id: string; thing: string; zone: string; name: string; event: "enters" | "leaves"; lat: number; lon: number; at: string }
  | { type: "zones"; id: string; zone: string; event: "made" | "changed" | "deleted"; at: string }
  | { type: "space"; id: string; event: "asleep" | "awake"; at: string }
  | { type: "usage"; id: string; meter: string; event: "warning" | "blocked"; used: number; limit: number; at: string }
  | { type: "rule"; id: string; rule: string; event: "made" | "changed" | "deleted" | "fired" | "back" | "paused"; at: string };

export type LiveFilter = { thing?: string; signal?: string; messages?: boolean };
/** connecting: not yet. live: events arrive as they happen. offline: lost; it is trying again by itself. */
export type LiveState = "connecting" | "live" | "offline";

export type LiveOptions = {
  /** The API's address: the part of your Space's address before `/v1`. */
  apiUrl: string;
  /** The Space's key or name. */
  space: string;
  /** The Bearer token to send: a session token or an API key. Asked again on every connect, so it can be renewed. */
  token: string | (() => string | Promise<string>);
  filter?: LiveFilter;
  onEvent(event: LiveEvent): void;
  onState?(state: LiveState, problem?: { status: number; title?: string }): void;
  /** First wait before trying again; it doubles up to 15 seconds. Default 1,000 ms. */
  retryMs?: number;
  /** The server sends something every 15 seconds. This long without anything means the line is dead. Default 40,000 ms. */
  silenceMs?: number;
  fetch?: typeof fetch;
};

/** Cut complete Server-Sent Events frames off the front of `buffer`. Returns them and what is left. */
export function parseSse(buffer: string): { frames: { id?: string; event?: string; data?: string }[]; rest: string } {
  const frames: { id?: string; event?: string; data?: string }[] = [];
  let rest = buffer.replace(/\r\n/g, "\n");
  for (let cut = rest.indexOf("\n\n"); cut >= 0; cut = rest.indexOf("\n\n")) {
    const frame: { id?: string; event?: string; data?: string } = {};
    for (const line of rest.slice(0, cut).split("\n")) {
      if (line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon < 0 ? line : line.slice(0, colon);
      const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
      if (field === "id") frame.id = value;
      else if (field === "event") frame.event = value;
      else if (field === "data") frame.data = frame.data === undefined ? value : `${frame.data}\n${value}`;
    }
    frames.push(frame);
    rest = rest.slice(cut + 2);
  }
  return { frames, rest };
}

export function liveUrl(apiUrl: string, space: string, filter: LiveFilter = {}): string {
  const query = new URLSearchParams();
  if (filter.thing) query.set("thing", filter.thing);
  if (filter.signal) query.set("signal", filter.signal);
  if (filter.messages) query.set("messages", "true");
  const text = query.toString();
  return `${apiUrl.replace(/\/+$/, "")}/v1/spaces/${encodeURIComponent(space)}/live${text ? `?${text}` : ""}`;
}

export function connectLive(options: LiveOptions): { close(): void } {
  const doFetch = options.fetch ?? fetch;
  const url = liveUrl(options.apiUrl, options.space, options.filter);
  const firstWait = options.retryMs ?? 1000;
  const silenceMs = options.silenceMs ?? 40_000;
  let closed = false;
  let lastId: string | undefined;
  let wait = firstWait;
  let current: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: LiveState | null = null;
  const say = (next: LiveState, problem?: { status: number; title?: string }) => {
    if (closed || (state === next && !problem)) return;
    state = next;
    options.onState?.(next, problem);
  };

  async function once(): Promise<void> {
    const abort = new AbortController();
    current = abort;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const heard = () => {
      clearTimeout(quiet);
      quiet = setTimeout(() => abort.abort(), silenceMs);
    };
    try {
      const token = typeof options.token === "function" ? await options.token() : options.token;
      heard();
      const res = await doFetch(url, {
        headers: { accept: "text/event-stream", authorization: `Bearer ${token}`, ...(lastId ? { "last-event-id": lastId } : {}) },
        signal: abort.signal,
        cache: "no-store",
      });
      if (!res.ok || !res.body) {
        const problem = (await res.json().catch(() => ({}))) as { title?: string };
        say("offline", { status: res.status, title: problem.title });
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        heard();
        // Anything at all from the server means the line is open.
        say("live");
        wait = firstWait;
        const parsed = parseSse(buffer + decoder.decode(value, { stream: true }));
        buffer = parsed.rest;
        for (const frame of parsed.frames) {
          if (!frame.event || frame.event === "bye" || frame.data === undefined) continue;
          if (frame.id) lastId = frame.id;
          let data: object;
          try {
            data = JSON.parse(frame.data) as object;
          } catch {
            continue;
          }
          if (!closed) options.onEvent({ ...data, type: frame.event, id: frame.id ?? "" } as LiveEvent);
        }
      }
    } catch {
      // The network went away, or we closed it. Either way the loop below decides what is next.
    } finally {
      clearTimeout(quiet);
      current = null;
    }
  }

  void (async () => {
    say("connecting");
    while (!closed) {
      await once();
      if (closed) return;
      say("offline");
      await new Promise<void>((resolve) => (timer = setTimeout(resolve, wait)));
      wait = Math.min(15_000, wait * 2);
    }
  })();

  return {
    close() {
      closed = true;
      clearTimeout(timer);
      current?.abort();
    },
  };
}

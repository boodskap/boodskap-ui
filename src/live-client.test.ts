// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { connectLive, liveUrl, parseSse, type LiveEvent, type LiveState } from "./live-client";

const frame = (id: string, n: number) => `id: ${id}\nevent: value\ndata: ${JSON.stringify({ thing: "t", signal: "n", valueType: "number", unit: null, value: n, at: "2026-12-09T10:00:00.000Z" })}\n\n`;
const until = async (done: () => boolean) => {
  for (let i = 0; i < 400 && !done(); i++) await new Promise((r) => setTimeout(r, 5));
};

/** A server that answers each connect with the next script: text chunks, then the line drops. */
function server(scripts: (string[] | { status: number; title: string } | "hang")[]) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string> });
    const script = scripts[Math.min(calls.length - 1, scripts.length - 1)]!;
    if (script === "hang") {
      return new Response(new ReadableStream({ start(c) { init.signal?.addEventListener("abort", () => c.error(new Error("aborted"))); } }));
    }
    if (!Array.isArray(script)) return new Response(JSON.stringify(script), { status: script.status });
    const encoder = new TextEncoder();
    return new Response(new ReadableStream({ start(c) { for (const chunk of script) c.enqueue(encoder.encode(chunk)); c.close(); } }));
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

describe("parseSse", () => {
  it("cuts whole frames and keeps the unfinished end", () => {
    const { frames, rest } = parseSse(`retry: 2000\n: connected\n\n${frame("7.0", 1)}id: 7.1\nevent: va`);
    expect(frames).toEqual([{}, { id: "7.0", event: "value", data: expect.stringContaining('"value":1') }]);
    expect(rest).toBe("id: 7.1\nevent: va");
    expect(parseSse("event: x\r\ndata: a\r\ndata: b\r\n\r\n").frames).toEqual([{ event: "x", data: "a\nb" }]);
  });
});

describe("liveUrl", () => {
  it("builds the address with its filters", () => {
    expect(liveUrl("https://api.example/", "green house")).toBe("https://api.example/v1/spaces/green%20house/live");
    expect(liveUrl("https://api.example", "abc", { thing: "probe", signal: "temp", messages: true })).toBe("https://api.example/v1/spaces/abc/live?thing=probe&signal=temp&messages=true");
  });
});

describe("connectLive", () => {
  it("hands over events, reconnects by itself and asks for what it missed", async () => {
    const half = frame("9.0", 3);
    const { calls, fetcher } = server([
      [": connected\n\n", frame("7.0", 1), frame("8.0", 2)],
      // A frame split across two pieces of the network.
      [": connected\n\n", half.slice(0, 20), half.slice(20)],
      "hang",
    ]);
    const events: LiveEvent[] = [];
    const states: LiveState[] = [];
    let tokens = 0;
    const live = connectLive({ apiUrl: "https://api.example", space: "abc", token: () => `t${++tokens}`, filter: { thing: "t" }, retryMs: 5, fetch: fetcher, onEvent: (e) => events.push(e), onState: (s) => states.push(s) });
    await until(() => calls.length >= 3);
    live.close();
    expect(events.map((e) => (e.type === "value" ? [e.id, e.value] : e.type))).toEqual([["7.0", 1], ["8.0", 2], ["9.0", 3]]);
    expect(events[0]).toMatchObject({ type: "value", thing: "t", signal: "n" });
    expect(calls.map((c) => c.headers["last-event-id"])).toEqual([undefined, "8.0", "9.0"]);
    expect(calls.map((c) => c.headers.authorization)).toEqual(["Bearer t1", "Bearer t2", "Bearer t3"]);
    expect(calls[0]!.url).toBe("https://api.example/v1/spaces/abc/live?thing=t");
    expect(states.slice(0, 5)).toEqual(["connecting", "live", "offline", "live", "offline"]);
  });

  it("says why when it is refused, keeps trying, and stops when closed", async () => {
    const { calls, fetcher } = server([{ status: 429, title: "Quota reached" }, [": connected\n\n"], "hang"]);
    const seen: [LiveState, number | undefined][] = [];
    const live = connectLive({ apiUrl: "https://api.example", space: "abc", token: "k", retryMs: 5, fetch: fetcher, onEvent: () => undefined, onState: (s, p) => seen.push([s, p?.status]) });
    await until(() => seen.some(([s]) => s === "live"));
    expect(seen[1]).toEqual(["offline", 429]);
    live.close();
    const after = calls.length;
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.length).toBe(after);
  });

  it("treats a silent line as dead and connects again", async () => {
    const { calls, fetcher } = server(["hang", [": connected\n\n", frame("3.0", 1)], "hang"]);
    const events: LiveEvent[] = [];
    const live = connectLive({ apiUrl: "https://api.example", space: "abc", token: "k", retryMs: 5, silenceMs: 30, fetch: fetcher, onEvent: (e) => events.push(e) });
    await until(() => events.length >= 1);
    live.close();
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(events).toHaveLength(1);
  });
});

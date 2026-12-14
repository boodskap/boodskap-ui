// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useRef, useState } from "react";
import { connectLive, type LiveEvent, type LiveFilter, type LiveState } from "./live-client";

/**
 * Watch a Space live. Reconnects by itself and catches up on what it missed; `connected` is false while
 * it is not connected, so a screen can say so. `onEvent` gets every event; `event` is the newest one.
 *
 *   const { connected } = useLive({ apiUrl, space: "greenhouse", token }, { thing: "probe" }, (e) => ...);
 */
export function useLive(
  space: { apiUrl: string; space: string; token: string | (() => string | Promise<string>) } | null,
  filter: LiveFilter = {},
  onEvent?: (event: LiveEvent) => void,
): { state: LiveState; connected: boolean; event: LiveEvent | null; problem: { status: number; title?: string } | null } {
  const [state, setState] = useState<LiveState>("connecting");
  const [event, setEvent] = useState<LiveEvent | null>(null);
  const [problem, setProblem] = useState<{ status: number; title?: string } | null>(null);
  // The newest callbacks, without reconnecting each time the caller renders.
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const token = useRef(space?.token);
  token.current = space?.token;
  const { apiUrl, space: key } = space ?? {};
  const { thing, signal, messages } = filter;

  useEffect(() => {
    // An empty address is fine: the API is on the same origin as the page.
    if (apiUrl === undefined || !key) return;
    setState("connecting");
    const live = connectLive({
      apiUrl,
      space: key,
      token: async () => {
        const value = token.current;
        return typeof value === "function" ? await value() : (value ?? "");
      },
      filter: { thing, signal, messages },
      onEvent(next) {
        setEvent(next);
        handler.current?.(next);
      },
      onState(next, why) {
        setState(next);
        setProblem(why ?? null);
      },
    });
    return () => live.close();
  }, [apiUrl, key, thing, signal, messages]);

  return { state, connected: state === "live", event, problem };
}

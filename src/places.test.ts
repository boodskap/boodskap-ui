// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from "vitest";
import { placeAsker, readQuery } from "./places";

describe("a search box", () => {
  /** A clock that only moves when the test says so. */
  function clock() {
    let now = 0;
    let n = 0;
    const waiting = new Map<number, { at: number; run: () => void }>();
    return {
      timers: { set: (run: () => void, ms: number) => (waiting.set(++n, { at: now + ms, run }), n), clear: (h: unknown) => void waiting.delete(h as number) },
      pass(ms: number) {
        now += ms;
        for (const [id, w] of [...waiting]) if (w.at <= now) (waiting.delete(id), w.run());
      },
    };
  }
  it("asks no more than once in half a second while typing, and only after three letters", async () => {
    const { timers, pass } = clock();
    const asked: string[] = [];
    const shown: [unknown, string | null][] = [];
    const box = placeAsker(async (q) => (asked.push(q), `answer to ${q}`), (answer, q) => shown.push([answer, q]), timers);
    for (const text of ["C", "Co"]) box.typed(text);
    pass(1000);
    expect(asked).toEqual([]);
    // Typing quickly: each key within the half second puts the asking off.
    for (const text of ["Col", "Colo", "Colom", "Colomb", "Colombo"]) (box.typed(text), pass(200));
    expect(asked).toEqual([]);
    pass(299);
    expect(asked).toEqual([]);
    pass(1);
    expect(asked).toEqual(["Colombo"]);
    await Promise.resolve();
    expect(shown.at(-1)).toEqual(["answer to Colombo", "Colombo"]);
    // Ten keys in five seconds, a pause after each fifth: two questions.
    asked.length = 0;
    for (let i = 0; i < 10; i++) (box.typed(`Kandy ${i}`), pass(i % 5 === 4 ? 600 : 100));
    expect(asked).toEqual(["Kandy 4", "Kandy 9"]);
  });
  it("never shows an older answer over a newer question, and clearing the box shows nothing", async () => {
    const { timers, pass } = clock();
    const answers = new Map<string, (value: string) => void>();
    const shown: [unknown, string | null][] = [];
    const box = placeAsker((q) => new Promise<string>((done) => answers.set(q, done)), (answer, q) => shown.push([answer, q]), timers);
    box.typed("Galle");
    pass(500);
    box.typed("Kandy");
    pass(500);
    answers.get("Kandy")!("K");
    await Promise.resolve();
    answers.get("Galle")!("G");
    await Promise.resolve();
    expect(shown).toEqual([["K", "Kandy"]]);
    box.typed("");
    expect(shown.at(-1)).toEqual([null, null]);
    box.typed("Jaffna");
    box.stop();
    pass(1000);
    expect(answers.has("Jaffna")).toBe(false);
  });
});

describe("what a search box searches", () => {
  it("needs three letters, and is one tidy line", () => {
    expect(readQuery("an")).toBeNull();
    expect(readQuery("  anna   nagar ")).toBe("anna nagar");
    expect(readQuery(7)).toBeNull();
  });
});

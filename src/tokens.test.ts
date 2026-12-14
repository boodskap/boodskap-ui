// SPDX-License-Identifier: Apache-2.0
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrast } from "./contrast";
import { COLOURS, SHAPE_PAIRS, TEXT, TEXT_PAIRS, themeCss, type ThemeName } from "./tokens";

const themeFile = new URL("./theme.css", import.meta.url);

describe("contrast", () => {
  it("measures the way WCAG does", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBe(1);
    expect(contrast("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#777777", "#ffffff")).toBeLessThan(4.5);
  });
});

describe.each(Object.keys(COLOURS) as ThemeName[])("%s theme", (theme) => {
  const c = COLOURS[theme];
  it.each(TEXT_PAIRS.map(([text, surface]) => [text, surface] as const))("%s on %s passes WCAG AA for text (4.5 to 1)", (text, surface) => {
    expect(contrast(c[text], c[surface])).toBeGreaterThanOrEqual(4.5);
  });
  it.each(SHAPE_PAIRS.map(([shape, surface]) => [shape, surface] as const))("%s on %s passes WCAG AA for shapes (3 to 1)", (shape, surface) => {
    expect(contrast(c[shape], c[surface])).toBeGreaterThanOrEqual(3);
  });
});

describe("tokens", () => {
  it("both themes define the same colours", () => {
    expect(Object.keys(COLOURS.dark)).toEqual(Object.keys(COLOURS.light));
  });
  it("no text is smaller than 13px", () => {
    expect(Math.min(...Object.values(TEXT)) * 16).toBeGreaterThanOrEqual(13);
  });
  it("theme.css is what tokens.ts says", () => {
    if (process.env.UPDATE_THEME) writeFileSync(themeFile, themeCss());
    expect(readFileSync(themeFile, "utf8")).toBe(themeCss());
  });
});

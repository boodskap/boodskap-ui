// SPDX-License-Identifier: Apache-2.0
/**
 * The design tokens: the one place colours, type sizes, spacing and corner sizes are decided.
 * `theme.css` is written from this file (`pnpm --filter @boodskap/ui theme`), and a test fails if the
 * two drift apart. The names follow shadcn/ui, so its components drop in unchanged.
 */
export const COLOURS = {
  light: {
    background: "#ffffff",
    foreground: "#0e121a",
    card: "#f6f7f9",
    "card-foreground": "#0e121a",
    muted: "#eceef2",
    "muted-foreground": "#525c70",
    border: "#d9dde5",
    input: "#7f889b",
    ring: "#0b7566",
    primary: "#0b7566",
    "primary-foreground": "#ffffff",
    secondary: "#e6e9ef",
    "secondary-foreground": "#0e121a",
    destructive: "#b42318",
    "destructive-foreground": "#ffffff",
    link: "#0a6b5e",
    success: "#0a6b3d",
    warning: "#8a4b00",
    danger: "#b42318",
    // The providers' own colours, for their marks on the sign-in buttons (spec 106). They are the
    // same on both themes: a brand's colour is not ours to change. The two marks of four colours
    // are drawn on a dark plate, where every one of the eight is seen (3 to 1).
    "mark-plate": "#131314",
    "google-blue": "#4285f4",
    "google-red": "#ea4335",
    "google-yellow": "#fbbc05",
    "google-green": "#34a853",
    "microsoft-red": "#f25022",
    "microsoft-green": "#7fba00",
    "microsoft-blue": "#00a4ef",
    "microsoft-yellow": "#ffb900",
  },
  dark: {
    background: "#07090d",
    foreground: "#eef1f7",
    card: "#0e121a",
    "card-foreground": "#eef1f7",
    muted: "#171c27",
    "muted-foreground": "#9aa3b8",
    border: "#1d2330",
    input: "#626d87",
    ring: "#2ee6c5",
    primary: "#2ee6c5",
    "primary-foreground": "#04211c",
    secondary: "#1d2330",
    "secondary-foreground": "#eef1f7",
    destructive: "#ff6b61",
    "destructive-foreground": "#2a0503",
    link: "#2ee6c5",
    success: "#4ade80",
    warning: "#ffb547",
    danger: "#ff8078",
    // The providers' own colours, for their marks on the sign-in buttons (spec 106). They are the
    // same on both themes: a brand's colour is not ours to change. The two marks of four colours
    // are drawn on a dark plate, where every one of the eight is seen (3 to 1).
    "mark-plate": "#131314",
    "google-blue": "#4285f4",
    "google-red": "#ea4335",
    "google-yellow": "#fbbc05",
    "google-green": "#34a853",
    "microsoft-red": "#f25022",
    "microsoft-green": "#7fba00",
    "microsoft-blue": "#00a4ef",
    "microsoft-yellow": "#ffb900",
  },
} as const;

export type ThemeName = keyof typeof COLOURS;
export type ColourName = keyof (typeof COLOURS)["light"];

/** Text on a surface: must reach 4.5 to 1 (WCAG AA for normal text). */
export const TEXT_PAIRS: readonly (readonly [ColourName, ColourName])[] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["foreground", "muted"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["destructive-foreground", "destructive"],
  ...(["link", "success", "warning", "danger"] as const).flatMap((text) =>
    (["background", "card", "muted"] as const).map((surface) => [text, surface] as const),
  ),
];

/** Shapes that carry meaning (field outlines, focus rings, meter fills): must reach 3 to 1. */
export const SHAPE_PAIRS: readonly (readonly [ColourName, ColourName])[] = [
  ["input", "background"],
  ["input", "card"],
  ["ring", "background"],
  ["ring", "card"],
  ["primary", "muted"],
  ["warning", "muted"],
  ["danger", "muted"],
  ["primary", "background"],
  ["destructive", "background"],
  // The parts of a plant (spec 070), drawn on a card: what is on, a heater that glows, an alarm light.
  ["primary", "card"],
  ["warning", "card"],
  ["danger", "card"],
  // The providers' marks (ProviderMark): each colour on the plate it is drawn on.
  ...(["google-blue", "google-red", "google-yellow", "google-green", "microsoft-red", "microsoft-green", "microsoft-blue", "microsoft-yellow"] as const).map(
    (colour) => [colour, "mark-plate"] as const,
  ),
];

/** Type scale in rem. Body text is never smaller than `sm`. */
export const TEXT = { xs: 0.8125, sm: 0.875, base: 1, lg: 1.125, xl: 1.375, "2xl": 1.75, "3xl": 2.25, "4xl": 3 } as const;
/** Corner sizes in rem. */
export const RADIUS = { sm: 0.5, md: 0.75, lg: 1, xl: 1.25 } as const;
/** One step of spacing in rem; every gap and padding is a multiple of it. */
export const SPACING = 0.25;
export const FONTS = {
  sans: '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;
/** How long a live value takes to move to its new place, in milliseconds. */
export const MOTION_MS = 400;

const vars = (theme: ThemeName, indent: string) =>
  [
    ...Object.entries(COLOURS[theme]).map(([name, value]) => `${indent}--${name}: ${value};`),
    `${indent}--ui-on-dark: ${theme === "dark" ? "block" : "none"};`,
    `${indent}--ui-on-light: ${theme === "light" ? "block" : "none"};`,
    `${indent}color-scheme: ${theme};`,
  ].join("\n");

/** The whole of theme.css. */
export function themeCss(): string {
  return `/* Written from tokens.ts by \`pnpm --filter @boodskap/ui theme\`. Do not edit by hand. */

/* Light is the default. Dark follows the device, unless data-theme says otherwise. */
:root,
[data-theme="light"] {
${vars("light", "  ")}
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
${vars("dark", "    ")}
  }
}
[data-theme="dark"] {
${vars("dark", "  ")}
}

@theme inline {
${Object.keys(COLOURS.light).map((name) => `  --color-${name}: var(--${name});`).join("\n")}
${Object.entries(TEXT).map(([name, rem]) => `  --text-${name}: ${rem}rem;`).join("\n")}
${Object.entries(RADIUS).map(([name, rem]) => `  --radius-${name}: ${rem}rem;`).join("\n")}
  --spacing: ${SPACING}rem;
  --font-sans: ${FONTS.sans};
  --font-mono: ${FONTS.mono};
}

/* Shown on one theme only, such as the two versions of the logo. */
.ui-on-dark { display: var(--ui-on-dark); }
.ui-on-light { display: var(--ui-on-light); }

/* Live values: a new point slides in from the right by one step. */
@keyframes ui-slide-in { from { transform: translateX(var(--ui-step, 0px)); } to { transform: none; } }
.ui-slide-in { animation: ui-slide-in ${MOTION_MS}ms cubic-bezier(0.22, 1, 0.36, 1); }
@keyframes ui-rise { from { opacity: 0; transform: translateY(0.5rem); } to { opacity: 1; transform: none; } }
.ui-rise { animation: ui-rise 200ms ease-out; }

/* The parts of a plant (spec 070): a pipe that flows, a fan that spins, an alarm light that flashes. */
@keyframes ui-flow { from { stroke-dashoffset: 18; } to { stroke-dashoffset: 0; } }
.ui-flow { animation: ui-flow 600ms linear infinite; }
.ui-flow-back { animation: ui-flow 600ms linear infinite reverse; }
@keyframes ui-spin { to { transform: rotate(360deg); } }
.ui-spin { transform-box: fill-box; transform-origin: center; animation: ui-spin 2s linear infinite; }
@keyframes ui-flash { 50% { opacity: 0.35; } }
.ui-flash { animation: ui-flash 1200ms ease-in-out infinite; }

@media (prefers-reduced-motion: reduce) {
  .ui-slide-in, .ui-rise, .ui-flow, .ui-flow-back, .ui-spin, .ui-flash { animation: none; }
}
`;
}

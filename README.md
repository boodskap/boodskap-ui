# @boodskap/ui

Boodskap's design system and its library of live blocks: buttons, cards and dialogs, and the
gauges, lines, bars, maps, tanks and switches a Board is made of. React 19, Tailwind 4.

```
npm install @boodskap/ui
```

```tsx
import { Gauge, LiveNumber, Card } from "@boodskap/ui";
import "@boodskap/ui/theme.css";

<Card><Gauge value={21.5} min={0} max={40} unit="°C" /></Card>
```

- Colours, type sizes, spacing and corners are decided once, in `src/tokens.ts`; `theme.css` is
  written from it. Every text and shape colour is a pair whose contrast is tested, in light and dark.
- The blocks only draw what they are handed. `useLive` keeps a screen connected to a Space's live
  events when you give it your Space's address; nothing here knows a host.
- Maps are drawn from one PMTiles file with `@boodskap/pmtiles`; no map request goes anywhere else.
- Every word a component says goes through `useUiWords`, so it can be said in another language.

Apache-2.0. To help, read `CONTRIBUTING.md`.

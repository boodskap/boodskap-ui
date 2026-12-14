// SPDX-License-Identifier: Apache-2.0
"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "./logic";
import { loadTile, onFileReplaced, pathOf, type DrawnTile, type TileFeature } from "@boodskap/pmtiles";

/** Where the stack's own map file is, on whichever host the page is on (nginx serves it on each). */
export const MAP_TILES = "/tiles/basemap.pmtiles";
const isArchive = (url: string) => /\.pmtiles(\?.*)?$/.test(url);

/**
 * How each layer of a Protomaps basemap is drawn, back to front, in the theme's own colours: so
 * the map is light in the light theme and dark in the dark one, and no colour is decided here.
 */
const LAYERS: { layer: string; type: TileFeature["type"]; className: (kind: string) => string | null }[] = [
  { layer: "earth", type: "area", className: () => "fill-card" },
  { layer: "landcover", type: "area", className: () => "fill-muted/60" },
  { layer: "landuse", type: "area", className: (kind) => (/park|forest|wood|grass|farm|meadow|garden|nature|cemetery|golf|pitch/.test(kind) ? "fill-primary/10" : "fill-muted/60") },
  { layer: "natural", type: "area", className: () => "fill-primary/10" },
  { layer: "water", type: "area", className: () => "fill-border" },
  { layer: "water", type: "line", className: () => "fill-none stroke-border [stroke-width:1.5]" },
  { layer: "buildings", type: "area", className: () => "fill-muted-foreground/15" },
  { layer: "roads", type: "line", className: (kind) => (kind === "path" || kind === "other" ? null : "fill-none stroke-card [stroke-linecap:round] " + (kind === "highway" ? "[stroke-width:5]" : kind === "major_road" ? "[stroke-width:4]" : "[stroke-width:2.5]")) },
  { layer: "roads", type: "line", className: (kind) => "fill-none stroke-muted-foreground/60 [stroke-linecap:round] " + (kind === "highway" ? "[stroke-width:3]" : kind === "major_road" ? "[stroke-width:2]" : kind === "rail" ? "[stroke-width:1] [stroke-dasharray:4_3]" : kind === "path" || kind === "other" ? "[stroke-width:0.75]" : "[stroke-width:1]") },
  { layer: "boundaries", type: "line", className: () => "fill-none stroke-muted-foreground [stroke-width:1] [stroke-dasharray:6_3]" },
];
const LABELS = 6;

function TileDrawing({ tile }: { tile: DrawnTile }) {
  const { x, y, size } = tile.view;
  const byName = new Map(tile.layers.map((l) => [l.name, l]));
  // Names of places, the biggest first, a few to a tile, and only those inside the part shown.
  const places = (byName.get("places")?.features ?? [])
    .filter((f) => f.type === "point" && f.name && f.rings[0]?.[0] && f.rings[0][0][0] >= x && f.rings[0][0][0] <= x + size && f.rings[0][0][1] >= y && f.rings[0][0][1] <= y + size)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, LABELS);
  return (
    <svg viewBox={`${x} ${y} ${size} ${size}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
      {LAYERS.map(({ layer, type, className }, i) =>
        (byName.get(layer)?.features ?? []).filter((f) => f.type === type).map((f, n) => {
          const drawn = className(f.kind);
          return drawn ? <path key={`${i}-${n}`} d={pathOf(f)} fillRule="evenodd" vectorEffect="non-scaling-stroke" className={drawn} /> : null;
        }),
      )}
      {places.map((f, n) => (
        <text key={n} x={f.rings[0]![0]![0]} y={f.rings[0]![0]![1]} textAnchor="middle" fontSize={size / 22} className="fill-foreground stroke-card [paint-order:stroke] [stroke-width:3]" vectorEffect="non-scaling-stroke">
          {f.name}
        </text>
      ))}
    </svg>
  );
}

/**
 * One square of the map. From the stack's own `.pmtiles` file it is drawn here, as shapes in the
 * theme's colours; from an address with `{z}/{x}/{y}` in it, it is a picture. Until it is there,
 * and where there is no map file, the square is plain: the pin and the place in words still say
 * where things are.
 */
export function MapTile({ tiles, z, x, y, className, style }: { tiles: string; z: number; x: number; y: number; className?: string; style?: CSSProperties }) {
  const archive = isArchive(tiles);
  const [tile, setTile] = useState<DrawnTile | null>(null);
  // Counted up when the map file was replaced on the server (spec 108): the square is then read from the new file.
  const [file, setFile] = useState(0);
  useEffect(() => (archive ? onFileReplaced((url) => url === tiles && setFile((n) => n + 1)) : undefined), [archive, tiles]);
  useEffect(() => {
    if (!archive) return;
    let gone = false;
    if (file === 0) setTile(null);
    void loadTile(tiles, z, x, y).then((loaded) => !gone && setTile(loaded));
    return () => {
      gone = true;
    };
  }, [archive, tiles, z, x, y, file]);
  if (!archive) {
    return <img alt="" loading="lazy" draggable={false} src={tiles.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y))} className={cn("pointer-events-none absolute select-none", className)} style={style} />;
  }
  return (
    <div data-tile={`${z}/${x}/${y}`} className={cn("pointer-events-none absolute select-none overflow-hidden", className)} style={style}>
      {tile && <TileDrawing tile={tile} />}
    </div>
  );
}

// SPDX-License-Identifier: Apache-2.0
// Builds what is published: `dist/`, from `src/`. Inside Boodskap's own repository the apps read
// `src/` directly, so this runs only when the package is packed (`prepack`).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "dist");
rmSync(dist, { recursive: true, force: true });
execFileSync(process.execPath, [join(dirname(fileURLToPath(import.meta.resolve("typescript"))), "tsc.js"), "-p", join(here, "tsconfig.build.json")], { stdio: "inherit" });
copyFileSync(join(here, "src", "theme.css"), join(dist, "theme.css"));

// The source says `from "./button"`, as a bundler reads it. Node wants the file's name, so what is
// published says `from "./button.js"`: it then works with a bundler and without one.
const files = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]));
for (const file of files(dist).filter((f) => /\.(js|d\.ts)$/.test(f))) {
  const text = readFileSync(file, "utf8");
  const fixed = text.replace(/(\bfrom\s+|\bimport\s+|\bimport\()(["'])(\.{1,2}\/[^"']+)\2/g, (whole, lead, quote, path) => {
    if (/\.(js|css|json)$/.test(path)) return whole;
    const target = join(dirname(file), path);
    const as = existsSync(`${target}.js`) ? `${path}.js` : existsSync(join(target, "index.js")) ? `${path}/index.js` : path;
    return `${lead}${quote}${as}${quote}`;
  });
  if (fixed !== text) writeFileSync(file, fixed);
}
console.log(`built ${files(dist).length} files into dist/`);

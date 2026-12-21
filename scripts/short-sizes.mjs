// Records the byte size of each public/shorts/*.mp4 in worker/short-sizes.json, so the worker can answer Range without reading the file.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const shorts = fileURLToPath(new URL("../public/shorts/", import.meta.url));
const sizes = Object.fromEntries(
  readdirSync(shorts)
    .filter((name) => name.endsWith(".mp4"))
    .sort()
    .map((name) => [`/shorts/${name}`, statSync(shorts + name).size]),
);
writeFileSync(new URL("../worker/short-sizes.json", import.meta.url), `${JSON.stringify(sizes, null, 2)}\n`);

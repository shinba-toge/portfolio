// Turns one recorded short into public/shorts/<id>.mp4 and <id>.jpg. Usage: node scripts/prepare-short.mjs <video> <id>
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [input, id] = process.argv.slice(2);
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

if (!input || !id) fail("Usage: node scripts/prepare-short.mjs <video> <id>");
if (!existsSync(input)) fail(`Not found: ${input}`);
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) fail("The id may use lowercase letters, digits and hyphens, e.g. resource-scheduler");

const probe = (file, entries) =>
  execFileSync("ffprobe", ["-v", "error", ...entries, "-of", "csv=p=0", file], { encoding: "utf8" }).trim();
const seconds = Number(probe(input, ["-show_entries", "format=duration"]));
if (!(seconds > 0)) fail("Could not read the video's length.");
if (seconds > 60.5) fail(`The video is ${seconds.toFixed(1)} s long; shorts must be 60 s or less.`);
const hasAudio = probe(input, ["-select_streams", "a", "-show_entries", "stream=index"]) !== "";

const work = mkdtempSync(join(tmpdir(), "short-"));
const video = join(work, `${id}.mp4`);
const poster = join(work, `${id}.jpg`);
try {
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y", "-i", input,
    "-vf", "scale='trunc(min(720,iw)/2)*2':-2",
    "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-profile:v", "high", "-pix_fmt", "yuv420p",
    ...(hasAudio ? ["-c:a", "aac", "-b:a", "128k"] : ["-an"]),
    "-movflags", "+faststart", video,
  ], { stdio: "inherit" });
  const [width, height] = probe(video, ["-select_streams", "v:0", "-show_entries", "stream=width,height"]).split(",").map(Number);
  if (!(height > width)) throw new Error(`The video is ${width}x${height}; shorts must be taller than wide.`);
  const megabytes = statSync(video).size / 1024 / 1024;
  if (megabytes > 25) throw new Error(`The video is ${megabytes.toFixed(1)} MB; the site serves files up to 25 MB. Shorten or simplify it.`);
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y", "-ss", String(Math.min(0.5, seconds / 2)), "-i", video,
    "-frames:v", "1", "-q:v", "4", poster,
  ], { stdio: "inherit" });

  const shorts = fileURLToPath(new URL("../public/shorts/", import.meta.url));
  mkdirSync(shorts, { recursive: true });
  copyFileSync(poster, join(shorts, `${id}.jpg`));
  copyFileSync(video, join(shorts, `${id}.mp4`));
  console.log(`public/shorts/${id}.mp4 (${megabytes.toFixed(1)} MB) and ${id}.jpg are ready.`);
  console.log(`Add { id: "${id}", title: "...", description: "..." } to shortVideos in src/data/portfolio.ts.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}

// Saves the first frame of the Hero crystal as the still pictures. Run it against `npm run start` after the scene changes.
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://127.0.0.1:3000/";
const gpu = { darwin: "metal", win32: "d3d11" }[process.platform] ?? "gl";
const posters = [
  { file: "public/art/crown-poster.webp", distance: 10.9, height: 420 },
  { file: "public/art/crown-poster-near.webp", distance: 8.5, height: 465 },
];

const browser = await chromium.launch({ args: [`--use-angle=${gpu}`] });
try {
  for (const { file, distance, height } of posters) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.6, reducedMotion: "reduce" });
    await page.goto(url);
    await page.getByText("Interactive 3D", { exact: true }).waitFor({ state: "attached", timeout: 30_000 });
    await page.addStyleTag({
      content: `html, body, body * { visibility: hidden !important; background: transparent !important; }
        .hero-art { width: ${Math.round(height * 1.4)}px !important; height: ${height}px !important; margin: 0 !important;
          --crown-camera-distance: ${distance} !important; }
        .hero-art * { -webkit-mask: none !important; mask: none !important; }
        .hero-art canvas { visibility: visible !important; }`,
    });
    await page.waitForTimeout(500);
    const png = await page.locator(".hero-art canvas").screenshot({ omitBackground: true });
    const webp = await page.evaluate(async (base64) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      const blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.9 });
      return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())));
    }, png.toString("base64"));
    await writeFile(file, Buffer.from(webp, "base64"));
    console.log(file);
    await page.close();
  }
} finally {
  await browser.close();
}

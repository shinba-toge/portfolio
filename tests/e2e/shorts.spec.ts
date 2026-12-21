import { expect as baseExpect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const expect = baseExpect.configure({ timeout: 30_000 });
const fixture = (name: string) =>
  fileURLToPath(new URL(`../fixtures/shorts/${name}`, import.meta.url));

/** The sample files live with the tests, so the site build never ships them. */
async function serveSample(page: Page) {
  const loaded: string[] = [];
  await page.route("**/shorts/*.mp4", (route) => {
    loaded.push(route.request().url());
    const body = readFileSync(fixture("sample.mp4"));
    const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers()["range"] ?? "");
    if (!range) return route.fulfill({ body, contentType: "video/mp4", headers: { "Accept-Ranges": "bytes" } });
    const start = Number(range[1]);
    const end = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
    return route.fulfill({
      status: 206,
      body: body.subarray(start, end + 1),
      contentType: "video/mp4",
      headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${body.length}` },
    });
  });
  await page.route("**/shorts/*.jpg", (route) => route.fulfill({ path: fixture("sample.jpg"), contentType: "image/jpeg" }));
  return loaded;
}

const shorts = (page: Page) => page.getByRole("region", { name: "Shorts" });
const first = (page: Page) => shorts(page).getByRole("figure").first();
const video = (page: Page) => first(page).locator("video");
const time = (page: Page) =>
  video(page).evaluate((element: HTMLVideoElement) => element.currentTime);
const muted = (page: Page) =>
  video(page).evaluate((element: HTMLVideoElement) => element.muted);
const paused = (page: Page) =>
  video(page).evaluate((element: HTMLVideoElement) => element.paused);

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
]) {
  test(`a short plays muted once on screen, and the visitor controls it at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const loaded = await serveSample(page);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(loaded).toEqual([]);

    await video(page).scrollIntoViewIfNeeded();
    await expect(
      shorts(page).getByRole("heading", { name: "Sample Short", exact: true }),
    ).toBeVisible();
    const box = (await video(page).boundingBox())!;
    expect(box.height / box.width).toBeCloseTo(16 / 9, 1);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBe(0);
    await expect.poll(() => time(page)).toBeGreaterThan(0.3);
    expect(await muted(page)).toBe(true);
    const speaker = first(page).locator("[data-icon]");
    await expect(speaker).toHaveAttribute("data-icon", "speaker-off");

    await first(page).getByRole("button", { name: "音を出す" }).click();
    expect(await muted(page)).toBe(false);
    await expect(
      first(page).getByRole("button", { name: "音を消す" }),
    ).toBeVisible();
    await expect(speaker).toHaveAttribute("data-icon", "speaker");

    await first(page).getByRole("button", { name: "一時停止" }).click();
    expect(await paused(page)).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(() => muted(page)).toBe(true);
    await video(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    expect(await paused(page)).toBe(true);

    await first(page).getByRole("button", { name: "再生" }).click();
    const from = await time(page);
    await expect.poll(() => time(page)).not.toBeCloseTo(from, 1);
    expect(await paused(page)).toBe(false);
  });
}

test("with reduced motion a short stays a still image until the visitor plays it", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const loaded = await serveSample(page);
  await page.goto("/");
  await video(page).scrollIntoViewIfNeeded();
  await page.waitForTimeout(1_000);
  expect(await paused(page)).toBe(true);
  expect(await time(page)).toBe(0);
  expect(loaded).toEqual([]);
  await expect(video(page)).toHaveAttribute("poster", "/shorts/sample.jpg");

  await first(page).getByRole("button", { name: "再生" }).click();
  await expect.poll(() => time(page)).toBeGreaterThan(0.3);
});

test("both menus lead to the shorts", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await serveSample(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "ナビゲーション" })
    .getByRole("link", { name: "Shorts" })
    .click();
  await expect(
    shorts(page).getByRole("heading", { name: "Shorts" }),
  ).toBeInViewport();
  await page
    .getByRole("navigation", { name: "ページ内ナビゲーション" })
    .getByRole("link", { name: "Works" })
    .click();
  await page
    .getByRole("navigation", { name: "ページ内ナビゲーション" })
    .getByRole("link", { name: "Shorts" })
    .click();
  await expect(
    shorts(page).getByRole("heading", { name: "Shorts" }),
  ).toBeInViewport();

  const sectionNav = page.getByRole("navigation", { name: "ページ内ナビゲーション" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sectionNav.getByRole("link", { name: "Shorts" })).toBeHidden();
  await expect(sectionNav.getByRole("link", { name: "GitHub" })).toBeVisible();
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 1024, height: 768 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 640 },
]) {
  test(`the mascot never covers a short or its buttons at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await serveSample(page);
    await page.goto("/");
    const section = await shorts(page).evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { top: box.top + scrollY, bottom: box.bottom + scrollY };
    });
    const covered = () =>
      page.evaluate(() => {
        const root = document.querySelector("[data-corner]")!;
        const seen = (element: Element) =>
          element.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          });
        const mascot = [
          ...root.querySelectorAll("button, button .bubble, [data-mascot]"),
        ]
          .filter(seen)
          .map((element) => element.getBoundingClientRect());
        return [...document.querySelectorAll("#shorts :is(video, button, input)")]
          .filter(seen)
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return mascot.some(
              (part) =>
                Math.min(box.right, part.right) -
                  Math.max(box.left, part.left) >
                  4 &&
                Math.min(box.bottom, part.bottom, innerHeight) -
                  Math.max(box.top, part.top) >
                  4,
            );
          })
          .map(
            (element) =>
              `${scrollY}: ${element.tagName} ${element.textContent}`,
          );
      });
    for (let y = section.top - viewport.height; y <= section.bottom; y += 120) {
      await page.evaluate((top) => scrollTo(0, top), y);
      // The mascot only comes back 500 ms after scrolling stops, so check once it may have.
      await page.waitForTimeout(800);
      await expect.poll(covered, { timeout: 1_000 }).toEqual([]);
    }
  });
}

test("turning on one short's sound mutes the others", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await serveSample(page);
  await page.goto("/");
  const figures = shorts(page).getByRole("figure");
  await figures.first().scrollIntoViewIfNeeded();
  await figures.nth(0).getByRole("button", { name: "音を出す" }).click();
  await figures.nth(1).getByRole("button", { name: "音を出す" }).click();
  const sound = await figures
    .locator("video")
    .evaluateAll((videos: HTMLVideoElement[]) => videos.map((element) => !element.muted));
  expect(sound).toEqual([false, true, false]);
  await expect(figures.nth(0).getByRole("button", { name: "音を出す" })).toBeVisible();
});

test("the seek bar shows the position and moves it by drag or arrow keys", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await serveSample(page);
  await page.goto("/");
  await video(page).scrollIntoViewIfNeeded();
  const seek = first(page).getByRole("slider", { name: "再生位置" });
  await expect(seek).toBeEnabled();
  await expect.poll(async () => Number(await seek.inputValue())).toBeGreaterThan(0.3);
  await first(page).getByRole("button", { name: "一時停止" }).click();

  await seek.fill("2");
  await expect.poll(() => time(page)).toBeCloseTo(2, 1);
  await expect(seek).toHaveAttribute("aria-valuetext", /^0:02 \/ 0:0[34]$/);
  await seek.press("ArrowLeft");
  await expect.poll(() => time(page)).toBe(0);
  await seek.press("ArrowRight");
  await expect.poll(() => time(page)).toBeGreaterThan(3.5);
});

const large = (page: Page) => page.getByRole("dialog", { name: "Sample Short" });
const largeVideo = (page: Page) => large(page).locator("video");

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`pressing a short opens it large in the middle with sound at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await serveSample(page);
    await page.goto("/");
    await video(page).scrollIntoViewIfNeeded();
    await expect.poll(() => time(page)).toBeGreaterThan(1);

    const open = async (how: "video" | "button") => {
      const from = await time(page);
      if (how === "video") await video(page).click();
      else await first(page).getByRole("button", { name: "大きく表示" }).click();
      await expect(large(page)).toBeVisible();
      await expect.poll(() => largeVideo(page).evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(from);
      expect(await largeVideo(page).evaluate((v: HTMLVideoElement) => v.muted)).toBe(false);
      expect(await paused(page)).toBe(true);
    };
    const closed = async () => {
      await expect(large(page)).toBeHidden();
      expect(await muted(page)).toBe(true);
      await expect.poll(() => paused(page)).toBe(false);
    };

    await open("video");
    const box = (await largeVideo(page).boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(2);
    expect(box.height / box.width).toBeCloseTo(16 / 9, 1);
    expect(Math.max(box.height / viewport.height, box.width / viewport.width)).toBeGreaterThan(0.8);
    await expect(large(page).getByRole("button", { name: "音を消す" })).toBeVisible();
    await expect(large(page).getByRole("slider", { name: "再生位置" })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`large-${viewport.width}.png`) });

    await largeVideo(page).click();
    expect(await largeVideo(page).evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await large(page).getByRole("button", { name: "再生" }).click();
    const at = await largeVideo(page).evaluate((v: HTMLVideoElement) => v.currentTime);

    await page.keyboard.press("Escape");
    await closed();
    expect(await time(page)).toBeGreaterThanOrEqual(at - 0.05);

    await open("button");
    await large(page).getByRole("button", { name: "閉じる" }).click();
    await closed();
    await expect(first(page).getByRole("button", { name: "大きく表示" })).toBeFocused();

    await open("video");
    const big = (await largeVideo(page).boundingBox())!;
    await page.mouse.move(big.x + big.width / 2, big.y + 60);
    await page.mouse.down();
    await page.mouse.move(4, viewport.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(large(page)).toBeVisible();
    await page.mouse.click(4, viewport.height / 2);
    await closed();
  });
}

test("holding the seek bar keeps its knob still while the video plays", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await serveSample(page);
  await page.goto("/");
  await video(page).scrollIntoViewIfNeeded();
  const seek = first(page).getByRole("slider", { name: "再生位置" });
  await expect(seek).toBeEnabled();
  const box = (await seek.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await page.mouse.down();
  const held = await seek.inputValue();
  await page.waitForTimeout(1_000);
  expect(await paused(page)).toBe(false);
  expect(await seek.inputValue()).toBe(held);
  await page.mouse.up();
  await expect.poll(() => seek.inputValue()).not.toBe(held);
});

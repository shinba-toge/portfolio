import { expect as baseExpect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const expect = baseExpect.configure({ timeout: 30_000 });
const fixture = (name: string) =>
  fileURLToPath(new URL(`../fixtures/shorts/${name}`, import.meta.url));

/** The sample files live with the tests, so the site build never ships them. */
async function serveSample(page: Page) {
  const loaded: string[] = [];
  await page.route("**/shorts/*.mp4", (route) => {
    loaded.push(route.request().url());
    return route.fulfill({ path: fixture("sample.mp4"), contentType: "video/mp4" });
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

    await first(page).getByRole("button", { name: "音を出す" }).click();
    expect(await muted(page)).toBe(false);
    await expect(
      first(page).getByRole("button", { name: "音を消す" }),
    ).toBeVisible();

    await first(page).getByRole("button", { name: "一時停止" }).click();
    expect(await paused(page)).toBe(true);
    await page.evaluate(() => scrollTo(0, 0));
    await expect.poll(() => muted(page)).toBe(true);
    await video(page).scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    expect(await paused(page)).toBe(true);

    await first(page).getByRole("button", { name: "再生" }).click();
    const from = await time(page);
    await expect.poll(() => time(page)).toBeGreaterThan(from + 0.3);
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
        return [...document.querySelectorAll("#shorts :is(video, button)")]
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
  const sound = await shorts(page)
    .locator("video")
    .evaluateAll((videos: HTMLVideoElement[]) => videos.map((element) => !element.muted));
  expect(sound).toEqual([false, true, false]);
  await expect(figures.nth(0).getByRole("button", { name: "音を出す" })).toBeVisible();
});

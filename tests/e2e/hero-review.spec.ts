import { expect, test } from "@playwright/test";

test("the CROWN controls stay open across native keyboard focus, with a persistent playback affordance", { tag: "@gpu" }, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const orbit = page.getByRole("button", { name: /クリスタルを回転/ });
  await expect(orbit).toBeVisible({ timeout: 30000 });
  await page.mouse.move(5, 5);
  const auxiliary = page.locator(".hero-actions");
  await expect(auxiliary).toBeHidden();
  const pause = page.getByRole("button", { name: "停止", exact: true });
  await expect(pause).toBeVisible();
  await expect(pause).toHaveAttribute("data-crystal-playback", "true");

  await page.getByRole("link", { name: "制作したデモを見る" }).focus();
  await page.keyboard.press("Tab");
  await expect(orbit).toBeFocused();
  await expect(auxiliary).toBeVisible();
  for (const name of ["上に回転", "下に回転", "正面へ"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name, exact: true })).toBeFocused();
    await expect(auxiliary).toBeVisible();
  }
  await page.keyboard.press("Enter");
  const art = page.locator(".hero-art");
  await expect(art).toHaveAttribute("data-crown-active", "false");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "再生", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Space");
  await expect(art).toHaveAttribute("data-crown-active", "true");
  await expect(pause).toBeFocused();
  await page.keyboard.press("Space");
  await expect(art).toHaveAttribute("data-crown-active", "false");
  await page.keyboard.press("Tab");
  await expect(
    page
      .locator(".hero-projects")
      .getByRole("link", { name: /Resource Scheduler/ }),
  ).toBeFocused();
  await expect(auxiliary).toBeHidden();
});

test("touch and reduced motion retain contextual rotation controls without displaying an unavailable playback affordance", { tag: "@gpu" }, async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto(baseURL!);
    const orbit = page.getByRole("button", { name: /クリスタルを回転/ });
    await expect(orbit).toBeVisible({ timeout: 30000 });
    const auxiliary = page.locator(".hero-actions");
    await expect(auxiliary).toBeHidden();
    const playback = page.locator("[data-crystal-playback]");
    await expect(playback).toBeDisabled();
    await expect(playback).toBeHidden();
    await orbit.tap();
    await expect(auxiliary).toBeVisible();
    await expect(orbit).toHaveAttribute("data-orbit-active", "false");
    await page.getByRole("button", { name: "正面へ" }).tap();
    await page.locator(".hero-copy p").tap();
    await expect(auxiliary).toBeHidden();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(playback).toBeEnabled();
    await expect(playback).toBeVisible();
  } finally {
    await context.close();
  }
});

test("all three planned work faces, their hard shadows and the scroll cue fit ordinary short desktop viewports", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  for (const [width, height] of [
    [1280, 720],
    [1366, 768],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const deck = page.locator(".hero-projects > a");
    await expect(deck).toHaveCount(3);
    for (const card of await deck.all()) {
      const bounds = await card.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const depth = parseFloat(
          getComputedStyle(element).getPropertyValue("--graphic-shadow-depth"),
        );
        // A conservative allowance for the rotated 45-degree shadow.
        return {
          bottom: rect.bottom + depth * Math.SQRT2,
          right: rect.right + depth * Math.SQRT2,
          top: rect.top,
          left: rect.left,
        };
      });
      expect(bounds.bottom).toBeLessThanOrEqual(height + 1);
      expect(bounds.right).toBeLessThanOrEqual(width + 1);
      expect(bounds.top).toBeGreaterThanOrEqual(-1);
      expect(bounds.left).toBeGreaterThanOrEqual(-1);
    }
    await expect(page.locator(".scroll-cue")).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

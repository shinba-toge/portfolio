import { expect as baseExpect, test, type Page } from "@playwright/test";

// The Hero crystal can block a CPU-rendered page for seconds, and these tests are not about speed.
const timeout = 30_000;
const expect = baseExpect.configure({ timeout });

const launcher = (page: Page) => page.getByRole("button", { name: /チャットを開く/ });
const panel = (page: Page) => page.getByRole("region", { name: "チャット", exact: true });

/** On a phone the mascot hides while the Hero demo links sit in its corner, so scroll until it stands. */
async function openChat(page: Page) {
  await expect
    .poll(async () => {
      if (await launcher(page).isVisible()) return true;
      await page.evaluate(() => scrollBy(0, 120));
      return false;
    })
    .toBe(true);
  await launcher(page).click();
}

async function ask(page: Page, question: string) {
  await panel(page).getByRole("button", { name: question }).first().click();
  await expect(panel(page).locator("[data-status]").last()).toHaveAttribute("data-status", "done");
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
]) {
  test(`a visitor reads the RAG design and reaches mail at ${viewport.width}px, with no outside request`, async ({ page }) => {
    const outside: string[] = [];
    page.on("request", (request) => {
      if (!request.url().startsWith("http://127.0.0.1") && !/^(data|blob):/.test(request.url())) outside.push(request.url());
    });
    await page.setViewportSize(viewport);
    await page.goto("/");
    await openChat(page);
    const opened: string[] = [];
    page.on("request", (request) => opened.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await expect(panel(page)).toBeInViewport({ ratio: 1 });
    await ask(page, "RAG はどう設計する？");
    await panel(page).getByRole("button", { name: "設計を詳しく見る" }).click();
    const dialog = page.getByRole("dialog", { name: "RAG の設計" });
    await expect(dialog).toBeInViewport({ ratio: 1 });
    const mail = dialog.getByRole("link", { name: "この内容で相談する" });
    await mail.scrollIntoViewIfNeeded();
    await expect(mail).toBeInViewport();
    await expect(mail).toHaveAttribute("href", "mailto:togeworks@gmail.com");
    expect(await dialog.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(panel(page)).toBeVisible();
    await ask(page, "デモを見たい");
    await expect(panel(page).getByRole("link", { name: /Operations Desk/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    expect(outside).toEqual([]);
    expect(opened.filter((entry) => !/\/(_next|art|works|tech)\//.test(entry))).toEqual([]);
  });
}

test("the whole chat works from the keyboard and gives focus back", async ({ page }) => {
  await page.goto("/");
  await launcher(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("log", { name: "会話" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "チャットボットはどう作る？" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel(page).getByRole("button", { name: "設計を詳しく見る" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(launcher(page)).toBeFocused();
  await expect(panel(page)).toBeHidden();
});

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [768, 1024], [390, 844], [320, 640]] as const) {
  test(`the mascot never covers anything to press from top to bottom at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const corner = page.locator("[data-corner]");
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const covered = () =>
      page.evaluate(() => {
        const root = document.querySelector("[data-corner]")!;
        const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
        const mascot = [...root.querySelectorAll("button, button .bubble, [data-mascot]")]
          .filter(seen)
          .map((element) => element.getBoundingClientRect());
        return [...document.querySelectorAll('main :is(a[href], button, summary, [role="button"]), .site-footer a[href]')]
          .filter(seen)
          .filter((element) => {
            const box = element.getBoundingClientRect();
            return mascot.some((part) =>
              Math.min(box.right, part.right) - Math.max(box.left, part.left) > 4 &&
              Math.min(box.bottom, part.bottom, innerHeight) - Math.max(box.top, part.top) > 4,
            );
          })
          .map((element) => `${scrollY}: ${element.textContent?.trim().slice(0, 30)}`);
      });
    const corners = new Set<string | null>();
    // First a steady scroll, then stops long enough for the mascot to come back up.
    for (const [stride, rest] of [[120, 100], [480, 800]] as const) {
      for (let y = 0; y <= end + stride; y += stride) {
        await page.evaluate((top) => scrollTo(0, top), y);
        await page.waitForTimeout(rest);
        await expect.poll(covered, { timeout: 1_000 }).toEqual([]);
        if (rest > 500) corners.add(await corner.getAttribute("data-corner"));
      }
    }
    expect(corners).toContain("free");
  });
}

for (const [width, height] of [[1280, 720], [390, 844]] as const) {
  test(`while scrolling the mascot only hides, and comes back once scrolling rests at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const corner = page.locator("[data-corner]");
    const rests: [number, string | null][] = [];
    const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let y = 0; y <= end; y += 240) {
      await page.evaluate((top) => scrollTo(0, top), y);
      await page.waitForTimeout(800);
      rests.push([y, await corner.getAttribute("data-corner")]);
    }
    // From a spot where it stands, across links, to the next spot where it stands.
    const hidden = rests.findIndex(([, state], index) => state !== "free" && rests[index - 1]?.[1] === "free");
    const start = rests[hidden - 1][0];
    const stop = rests.slice(hidden).find(([, state]) => state === "free")![0];
    await page.evaluate((top) => scrollTo(0, top), start);
    await expect(corner).toHaveAttribute("data-corner", "free");

    const run = await page.evaluate(async (target) => {
      const root = document.querySelector("[data-corner]")!;
      const hiding = { free: 0, ducked: 1, away: 2 } as Record<string, number>;
      const changes: string[] = [];
      let longestCover = 0;
      let cover = 0;
      new MutationObserver(() => changes.push(root.getAttribute("data-corner")!)).observe(root, { attributeFilter: ["data-corner"] });
      const seen = (element: Element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      const pressable = [...document.querySelectorAll('main :is(a[href], button, summary, [role="button"]), .site-footer a[href]')];
      let before = root.getAttribute("data-corner")!;
      let rises = 0;
      while (scrollY < target) {
        scrollBy(0, Math.min(20, target - scrollY));
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const now = root.getAttribute("data-corner")!;
        if (hiding[now] < hiding[before]) rises++;
        before = now;
        const mascot = [...root.querySelectorAll("button, button .bubble, [data-mascot]")].filter(seen).map((element) => element.getBoundingClientRect());
        const covering = pressable.filter(seen).some((element) => {
          const box = element.getBoundingClientRect();
          return mascot.some((part) =>
            Math.min(box.right, part.right) - Math.max(box.left, part.left) > 4 &&
            Math.min(box.bottom, part.bottom, innerHeight) - Math.max(box.top, part.top) > 4,
          );
        });
        cover = covering ? cover + 1 : 0;
        longestCover = Math.max(longestCover, cover);
      }
      const stopped = performance.now();
      await new Promise((resolve) => setTimeout(resolve, 300));
      const soon = root.getAttribute("data-corner");
      while (root.getAttribute("data-corner") !== "free" && performance.now() - stopped < 2000) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      return { rises, longestCover, hid: changes.some((value) => value !== "free"), soon, back: Math.round(performance.now() - stopped), last: root.getAttribute("data-corner") };
    }, stop);

    expect(run.hid).toBe(true);
    expect(run.rises).toBe(0);
    expect(run.longestCover).toBeLessThanOrEqual(3);
    expect(run.soon).not.toBe("free");
    expect(run.last).toBe("free");
    expect(run.back).toBeGreaterThanOrEqual(450);
  });
}

test("reduced motion keeps the still mascot and a missing WebGL does not affect the chat", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await openChat(page);
  await ask(page, "どんな仕事を頼める？");
  await expect(page.locator("[data-mascot]")).toHaveAttribute("data-mascot", "still");
  await expect(page.locator("[data-mascot] img")).toBeVisible();
  await context.close();
});

for (const [width, height] of [[844, 390], [640, 360], [320, 256]] as const) {
  test(`an answer stays readable on a short ${width}x${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await openChat(page);
    await ask(page, "チャットボットはどう作る？");
    const log = await page.getByRole("log", { name: "会話" }).boundingBox();
    expect(log!.height).toBeGreaterThanOrEqual(100);
    const next = await page.getByRole("group", { name: "次の質問" }).boundingBox();
    expect(next!.y + next!.height).toBeLessThanOrEqual(height);
  });
}

test("the full design scrolls from the keyboard and leaves the page in place", async ({ page }) => {
  await page.goto("/");
  await launcher(page).click();
  await ask(page, "RAG はどう設計する？");
  await page.getByRole("button", { name: "設計を詳しく見る" }).press("Enter");
  const body = page.getByRole("region", { name: "設計の内容" });
  await expect(body).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => body.evaluate((element) => element.scrollTop), { timeout }).toBeGreaterThan(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "設計を詳しく見る" })).toBeFocused();
});

test("closing the chat where the mascot would hide still gives focus back to it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const corner = page.locator("[data-corner]");
  const hidden = await corner.evaluate(async (root) => {
    for (let top = 0; top < document.documentElement.scrollHeight; top += 40) {
      scrollTo(0, top);
      await new Promise((resolve) => setTimeout(resolve, 80));
      if (root.getAttribute("data-corner") === "away" && top > 0) return top;
    }
    return -1;
  });
  expect(hidden).toBeGreaterThan(0);
  await page.evaluate(() => scrollTo(0, 0));
  await openChat(page);
  await page.evaluate((top) => scrollTo(0, top), hidden);
  await page.keyboard.press("Escape");
  await expect(launcher(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-corner]")).toHaveAttribute("data-corner", "away");
});

test("before the page script runs, the mascot covers no Hero link on a phone", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(baseURL!);
  await expect(launcher(page)).toBeHidden();
  await context.close();
});

import { expect as baseExpect, test, type Page } from "@playwright/test";

// The Hero crystal can block a CPU-rendered page for seconds, and these tests are not about speed.
const timeout = 30_000;
const expect = baseExpect.configure({ timeout });

const launcher = (page: Page) => page.getByRole("button", { name: /チャットを開く/ });
const panel = (page: Page) => page.getByRole("region", { name: "チャット", exact: true });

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
    await launcher(page).click();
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

for (const [width, height] of [[1280, 720], [1280, 800], [1440, 900], [1024, 768]] as const) {
  test(`the mascot leaves the Hero demo links and the footer link free at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const reachable = (selector: string) =>
      page.locator(selector).evaluateAll((links) =>
        links.every((link) => {
          const box = link.getBoundingClientRect();
          return [0.1, 0.5, 0.9].every((part) => link.contains(document.elementFromPoint(box.left + box.width * part, box.top + box.height / 2)));
        }),
      );
    await expect(launcher(page)).toBeVisible();
    expect(await reachable(".hero-projects > a")).toBe(true);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect(page.locator("[data-corner]")).toHaveAttribute("data-corner", "footer");
    await expect.poll(() => reachable(".site-footer > a:last-child"), { timeout }).toBe(true);
  });
}

test("reduced motion keeps the still mascot and a missing WebGL does not affect the chat", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/");
  await launcher(page).click();
  await ask(page, "どんな仕事を頼める？");
  await expect(page.locator("[data-mascot]")).toHaveAttribute("data-mascot", "still");
  await expect(page.locator("[data-mascot] img")).toBeVisible();
  await context.close();
});

for (const [width, height] of [[844, 390], [640, 360], [320, 256]] as const) {
  test(`an answer stays readable on a short ${width}x${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await launcher(page).click();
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

for (const [width, height] of [[768, 1024], [390, 844]] as const) {
  test(`the mascot ducks while the mail and GitHub links are on screen at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    for (const link of [page.getByRole("link", { name: /メールを送る/ }), page.getByRole("link", { name: /GitHubを見る/ })]) {
      await link.evaluate((element) => scrollTo(0, element.getBoundingClientRect().bottom + scrollY - innerHeight + 90));
      await expect(page.locator("[data-corner]")).not.toHaveAttribute("data-corner", "free");
    }
  });
}

import { expect, test, type Page } from "@playwright/test";

const projectIds = ["scheduler", "workflow", "desk"] as const;
const projectNames = [
  "Resource Scheduler",
  "AI Workflow Studio",
  "Operations Desk",
] as const;
const demoUrls = [
  "https://resource-scheduler.togeworks.workers.dev",
  "https://ai-workflow-studio.togeworks.workers.dev",
  "https://operations-desk.togeworks.workers.dev",
] as const;
const comicScenes = ["engineering", "quality", "about"] as const;

test("production portfolio renders the approved editorial hierarchy and planned projects", async ({
  page,
  baseURL,
}) => {
  const errors: string[] = [];
  const outgoing: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (
      !request.url().startsWith(baseURL!) &&
      !request.url().startsWith("data:")
    )
      outgoing.push(request.url());
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Build with intent/i }),
  ).toBeVisible();
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  for (const id of ["engineering", "works", "about", "contact", "github"])
    await expect(page.locator("#" + id)).toHaveCount(1);
  for (const [index, id] of projectIds.entries()) {
    const card = page.locator("#" + id);
    await expect(
      card.getByRole("heading", { name: projectNames[index] }),
    ).toBeAttached();
    const demo = card.getByRole("link");
    await expect(demo).toHaveAccessibleName(
      `デモを開く: ${projectNames[index]}`,
    );
    await expect(demo).toHaveAttribute("href", demoUrls[index]);
    await expect(card.getByText("デモを開く", { exact: true })).toBeVisible();
    const screen = card.locator(".work-visual img");
    await screen.scrollIntoViewIfNeeded();
    await expect(screen).toHaveAttribute("alt", "");
    const frame = (await card.locator(".mock-app").boundingBox())!;
    const shown = (await screen.boundingBox())!;
    expect(shown.width).toBeGreaterThan(frame.width * 0.9);
    expect(shown.x).toBeGreaterThanOrEqual(frame.x);
    expect(shown.y).toBeGreaterThanOrEqual(frame.y);
    expect(shown.x + shown.width).toBeLessThanOrEqual(frame.x + frame.width);
    expect(shown.y + shown.height).toBeLessThanOrEqual(frame.y + frame.height);
    await expect
      .poll(() =>
        screen.evaluate((image: HTMLImageElement) =>
          image.complete ? image.naturalWidth : 0,
        ),
      )
      .toBeGreaterThan(0);
    expect(
      new URL(
        await screen.evaluate((image: HTMLImageElement) => image.currentSrc),
      ).origin,
    ).toBe(new URL(page.url()).origin);
  }
  const nav = page.getByRole("navigation", {
    name: "ナビゲーション",
    exact: true,
  });
  await nav.getByRole("link", { name: "Works", exact: true }).click();
  await expect(page).toHaveURL(/#works$/);
  await expect(page.locator("#works")).toBeInViewport();
  await nav.getByRole("link", { name: "Engineering", exact: true }).click();
  await expect(page).toHaveURL(/#engineering$/);
  await nav.getByRole("link", { name: "About", exact: true }).click();
  await expect(page).toHaveURL(/#about$/);
  const github = page.locator(
    'a[href="https://github.com/shinba-toge"],a[href="https://github.com/shinba-toge?tab=repositories"]',
  );
  await expect(github.first()).toBeAttached();
  expect(errors).toEqual([]);
  expect(outgoing).toEqual([]);
});

/** Scroll a real stage to a controlled point in its viewport-relative path. */
async function scrollStageTo(
  stage: import("@playwright/test").Locator,
  progress: number,
) {
  await stage.evaluate((element, value) => {
    const targetTop =
      window.innerHeight * (0.98 - 0.74 * value) - (value === 1 ? 2 : 0);
    window.scrollTo({
      top: window.scrollY + element.getBoundingClientRect().top - targetTop,
      behavior: "instant",
    });
  }, progress);
  await expect
    .poll(
      async () => {
        const value = await stage.evaluate((element) =>
          Number.parseFloat(
            (element as HTMLElement).style.getPropertyValue("--comic-progress"),
          ),
        );
        return Math.abs(value - progress);
      },
      { timeout: 15000 },
    )
    .toBeLessThan(0.035);
}

test("comic layers scrub with the scroll position, hold their pose and reverse when scrolling up", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  for (const name of comicScenes) {
    const scene = page.locator(`[data-comic-scene="${name}"]`);
    const stage = scene.locator("[data-comic-stage]");
    // Reach a partial position so lazy images are requested before asserting motion.
    await scrollStageTo(stage, 0.27);
    await expect(stage).toHaveAttribute("data-reveal", "scrubbing", {
      timeout: 15000,
    });
    for (const image of await scene.locator("img[src*='/art/comic/']").all()) {
      await expect
        .poll(
          () =>
            image.evaluate(
              (node: HTMLImageElement) =>
                node.complete && node.naturalWidth > 0,
            ),
          { timeout: 15000 },
        )
        .toBe(true);
      await expect(image).toHaveAttribute("alt", "");
    }
    const layers = scene.locator("[data-comic-layer]");
    const first = await layers
      .nth(0)
      .evaluate((e) => getComputedStyle(e).transform);
    const subject = scene.locator(
      `[data-comic-layer="${{ engineering: "C02", quality: "C05", about: "C07" }[name]}"]`,
    );
    const partial = await subject.evaluate(
      (e) => getComputedStyle(e).transform,
    );
    expect(partial).not.toBe("none");
    expect(partial).not.toBe(first);
    await scrollStageTo(stage, 0.6);
    const middle = await subject.evaluate((e) => getComputedStyle(e).transform);
    expect(middle).not.toBe(partial);
    await page.waitForTimeout(220);
    expect(await subject.evaluate((e) => getComputedStyle(e).transform)).toBe(
      middle,
    );
    await scrollStageTo(stage, 1);
    await expect(stage).toHaveAttribute("data-reveal", "entered");
    await expect(subject).toHaveCSS("transform", "none");
    await scrollStageTo(stage, 0.27);
    await expect(stage).toHaveAttribute("data-reveal", "scrubbing");
    expect(
      await subject.evaluate((e) => getComputedStyle(e).transform),
    ).not.toBe("none");
    expect(
      await subject.evaluate((e) => getComputedStyle(e).transform),
    ).not.toBe(middle);
  }
});

test("comic scrub maintains the mobile layout and responds to a live reduced-motion preference", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const stage = page.locator(
    '[data-comic-scene="engineering"] [data-comic-stage]',
  );
  await scrollStageTo(stage, 0.47);
  await expect(stage).toHaveAttribute("data-reveal", "scrubbing");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveAttribute("data-reveal", "static");
  await expect(stage.locator('[data-comic-layer="C02"]')).toHaveCSS(
    "transform",
    "none",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await scrollStageTo(stage, 0.37);
  await expect(stage).toHaveAttribute("data-reveal", "scrubbing");
  expect(
    await stage
      .locator('[data-comic-layer="C02"]')
      .evaluate((el) => getComputedStyle(el).transform),
  ).not.toBe("none");
});

test("reduced motion exposes the final composition and narrow layouts remain scrollable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/");
  for (const width of [390, 320, 850, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    // Keep the approved second phrase intact at ordinary text sizes.
    const lineCount = await page
      .locator("#engineering-title")
      .evaluate((heading) => {
        const phrase = heading.querySelector("br")?.nextSibling;
        if (!phrase) throw new Error("Missing Engineering heading phrase");
        const range = document.createRange();
        range.selectNodeContents(phrase);
        return new Set(
          Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
        ).size;
      });
    expect(lineCount).toBe(1);
    const trailingSpace = await page
      .locator("#engineering")
      .evaluate(
        (section) =>
          section.getBoundingClientRect().bottom -
          section.querySelector(".concept-grid")!.getBoundingClientRect()
            .bottom,
      );
    expect(trailingSpace).toBeLessThanOrEqual(width <= 390 ? 40 : 74);
  }
  await page.setViewportSize({ width: 390, height: 900 });
  for (const name of comicScenes) {
    const scene = page.locator(`[data-comic-scene="${name}"]`);
    await scene.scrollIntoViewIfNeeded();
    await expect(scene.locator("[data-comic-stage]")).toHaveAttribute(
      "data-reveal",
      "static",
    );
    const layer = scene.locator("[data-comic-layer]").last();
    await expect(layer).toBeVisible();
    await expect(layer).toHaveCSS("opacity", "1");
  }
});

test("CROWN renders, continues inertial rotation after a quick drag, and can be stopped", { tag: "@gpu" }, async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const surface = page.getByRole("button", { name: /クリスタルを回転/ });
  await expect(surface).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("study-canvas").locator("canvas")).toHaveCount(1);
  await page.mouse.move(5, 5);
  await expect(page.locator(".hero-actions")).toBeHidden();
  await surface.hover();
  await expect(page.locator(".hero-actions")).toBeVisible();
  await page.mouse.move(5, 5);
  await expect(page.locator(".hero-actions")).toBeHidden();
  await page.keyboard.press("Tab");
  await surface.focus();
  await expect(page.locator(".hero-actions")).toBeVisible();
  await page.getByRole("button", { name: "正面へ" }).click();
  const box = await surface.boundingBox();
  if (!box) throw new Error("No crystal surface");
  const x = box.x + box.width * 0.4,
    y = box.y + box.height * 0.35;
  const cdp = await page.context().newCDPSession(page);
  const timestamp = Date.now() / 1000;
  try {
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x,
      y,
      timestamp,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      buttons: 1,
      clickCount: 1,
      timestamp: timestamp + 0.02,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: x + 85,
      y: y + 7,
      button: "left",
      buttons: 1,
      timestamp: timestamp + 0.04,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: x + 170,
      y: y + 15,
      button: "left",
      buttons: 1,
      timestamp: timestamp + 0.06,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: x + 170,
      y: y + 15,
      button: "left",
      buttons: 0,
      clickCount: 1,
      timestamp: timestamp + 0.075,
    });
  } finally {
    await cdp.detach();
  }
  await expect(surface).toHaveAttribute("data-orbit-active", "true");
  await page.waitForTimeout(650);
  await expect(surface).toHaveAttribute("data-orbit-active", "true");
  await page.getByRole("button", { name: "停止", exact: true }).click();
  await expect(surface).toHaveAttribute("data-orbit-active", "false");
  await expect(
    page.getByRole("button", { name: "再生", exact: true }),
  ).toBeVisible();
});

test("WebGL is optional and an unavailable scene still has a usable portfolio", async ({
  browser,
  baseURL,
}) => {
  const b = await browser.browserType().launch({ args: ["--disable-webgl"] });
  try {
    const page = await b.newPage({ reducedMotion: "reduce" });
    await page.goto(baseURL!);
    await expect(page.getByText("静止画表示", { exact: true })).toBeAttached({
      timeout: 25000,
    });
    await expect(page.getByTestId("crown-poster")).toBeVisible();
    expect(await stillLoaded(page)).toBe(true);
    await expect(page.locator(".hero-actions")).toBeHidden();
    await page.getByRole("link", { name: "制作したデモを見る" }).click();
    await expect(page.locator("#works")).toBeInViewport();
  } finally {
    await b.close();
  }
});

const stillLoaded = (page: Page) =>
  page.getByTestId("crown-poster").evaluate(async (still) => {
    const url = getComputedStyle(still).backgroundImage.match(/url\("?(.+?)"?\)/)?.[1];
    if (!url) return false;
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {});
    return image.naturalWidth > 0;
  });

for (const [width, still] of [[1200, "crown-poster-near"], [390, "crown-poster"]] as const) {
  test(`a CPU renderer keeps the still crystal and never loads the 3D scene at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.getByText("静止画表示", { exact: true })).toBeAttached();
    await expect(page.getByTestId("crown-poster")).toBeVisible();
    await expect(page.getByTestId("study-canvas")).toHaveCount(0);
    await expect(page.getByTestId("crown-poster")).toHaveCSS("background-image", new RegExp(`${still}\\.webp`));
    expect(await stillLoaded(page)).toBe(true);
  });
}

test("planned demo cards navigate to the corresponding work and disclose design notes", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [index, id] of projectIds.entries()) {
    const deck = page.locator(".hero-projects");
    await deck
      .getByRole("link", { name: new RegExp(projectNames[index]) })
      .click();
    await expect(page).toHaveURL(new RegExp("#" + id + "$"));
    const card = page.locator("#" + id);
    await expect(
      card.getByRole("heading", { name: projectNames[index] }),
    ).toBeInViewport();
    const note = card.locator("details");
    await expect(note).not.toHaveAttribute("open", "");
    await note.locator("summary").click();
    await expect(note).toHaveAttribute("open", "");
    await note.locator("summary").click();
    await expect(note).not.toHaveAttribute("open", "");
  }
});

test("missing generated art uses the original static illustration and preserves copy", async ({
  page,
}) => {
  await page.route("**/art/comic/C02.webp", (route) => route.abort());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const stage = page.locator(
    '[data-comic-scene="engineering"] [data-comic-stage]',
  );
  await stage.scrollIntoViewIfNeeded();
  await expect(stage.locator("[data-comic-fallback]")).toBeAttached({
    timeout: 15000,
  });
  const img = stage.locator("img");
  await expect
    .poll(() =>
      img.evaluate(
        (node: HTMLImageElement) => node.complete && node.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await expect(page.locator("#engineering h2")).toBeVisible();
});

/** The phase is relative to the whole section crossing the viewport. */
async function scrollDepthTo(
  background: import("@playwright/test").Locator,
  phase: number,
) {
  await background.evaluate((element, value) => {
    const section = element.parentElement!;
    const rect = section.getBoundingClientRect();
    const targetTop =
      window.innerHeight -
      (value + 1) * 0.5 * (window.innerHeight + rect.height);
    window.scrollTo({
      top: window.scrollY + rect.top - targetTop,
      behavior: "instant",
    });
  }, phase);
  await expect
    .poll(
      async () => {
        const p = await background.evaluate((el) =>
          Number.parseFloat(
            (el as HTMLElement).style.getPropertyValue("--depth-progress"),
          ),
        );
        return Math.abs(p - phase);
      },
      { timeout: 15000 },
    )
    .toBeLessThan(0.025);
}
async function depthOffsets(background: import("@playwright/test").Locator) {
  return await background.locator("[data-depth-layer]").evaluateAll((layers) =>
    layers.map((el) => {
      const transform = getComputedStyle(el).transform;
      const matrix = new DOMMatrixReadOnly(
        transform === "none" ? undefined : transform,
      );
      return { x: matrix.m41, y: matrix.m42 };
    }),
  );
}

test("section backgrounds have independent scroll depths while text layout stays fixed", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  for (const variant of ["hero", "engineering", "quality", "works", "about"]) {
    const background = page.locator(`[data-scroll-depth="${variant}"]`);
    await expect(background).toHaveCount(1);
    await expect(background).toHaveAttribute("aria-hidden", "true");
    await expect(background).toHaveCSS("pointer-events", "none");
    for (const distance of ["far", "mid", "near"])
      await expect(
        background.locator(`[data-depth-layer="${distance}"]`),
      ).toHaveCount(1);
  }
  for (const variant of ["engineering", "quality", "works", "about"]) {
    const background = page.locator(`[data-scroll-depth="${variant}"]`);
    await scrollDepthTo(background, -0.3);
    await expect(background).toHaveAttribute("data-depth-motion", "active");
    const a = await depthOffsets(background);
    const textOffset = await background.evaluate((el) => {
      const section = el.parentElement!;
      return (
        section.querySelector("h2")!.getBoundingClientRect().top -
        section.getBoundingClientRect().top
      );
    });
    await scrollDepthTo(background, 0.3);
    const b = await depthOffsets(background);
    const delta = b.map((part, i) => part.y - a[i].y);
    expect(delta.every((value) => Math.abs(value) > 10)).toBe(true);
    expect(new Set(delta.map(Math.round)).size).toBe(3);
    const currentOffset = await background.evaluate((el) => {
      const section = el.parentElement!;
      return (
        section.querySelector("h2")!.getBoundingClientRect().top -
        section.getBoundingClientRect().top
      );
    });
    expect(Math.abs(currentOffset - textOffset)).toBeLessThan(1);
    await page.waitForTimeout(200);
    expect(await depthOffsets(background)).toEqual(b);
    await scrollDepthTo(background, -0.3);
    const reversed = await depthOffsets(background);
    for (const [i, offset] of reversed.entries()) {
      expect(Math.abs(offset.y - a[i].y)).toBeLessThan(2);
    }
  }
});

test("background depth remains responsive and becomes static with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const background = page.locator('[data-scroll-depth="engineering"]');
  await scrollDepthTo(background, 0.3);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const moved = await depthOffsets(background);
  expect(moved.some((layer) => Math.abs(layer.y) > 5)).toBe(true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(background).toHaveAttribute("data-depth-motion", "static");
  expect(
    (await depthOffsets(background)).every(
      (layer) => layer.x === 0 && layer.y === 0,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 320, height: 900 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

async function scrollChapterTo(
  section: import("@playwright/test").Locator,
  progress: number,
) {
  await section.evaluate((node, p) => {
    const targetTop = innerHeight * (0.94 - 0.44 * p) - (p === 1 ? 2 : 0);
    window.scrollTo({
      top: scrollY + node.getBoundingClientRect().top - targetTop,
      behavior: "instant",
    });
  }, progress);
  await expect
    .poll(
      async () => {
        const value = await section.evaluate((el) =>
          Number.parseFloat(
            (el as HTMLElement).style.getPropertyValue("--chapter-progress"),
          ),
        );
        return Math.abs(value - progress);
      },
      { timeout: 15000 },
    )
    .toBeLessThan(0.035);
}

test("chapter boundaries cut diagonally with scrolling, then settle while headings keep their position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator(".masthead [data-chapter-transition]")).toHaveCount(
    0,
  );
  await expect(page.locator("#github [data-chapter-transition]")).toHaveCount(
    1,
  );
  for (const id of ["engineering", "quality", "works", "about"]) {
    const section = page.locator("#" + id);
    const transition = section.locator("[data-chapter-transition]");
    await expect(transition).toHaveCount(1);
    await expect(transition).toHaveCSS("pointer-events", "none");
    const paper = transition.locator('[data-chapter-fold="paper"]');
    const edge = transition.locator('[data-chapter-fold="edge"]');
    const line = section.locator(".chapter-line");
    await scrollChapterTo(section, 0.2);
    await expect(section).toHaveAttribute("data-chapter-motion", "active");
    const initial = await paper.evaluate((el) => getComputedStyle(el).clipPath);
    const initialEdge = await edge.evaluate(
      (el) => getComputedStyle(el).clipPath,
    );
    expect(initial).toContain("polygon");
    expect(initialEdge).toContain("polygon");
    expect(initialEdge).not.toBe(initial);
    const initialHeading = await section.evaluate(
      (el) =>
        el.querySelector("h2")!.getBoundingClientRect().top -
        el.getBoundingClientRect().top,
    );
    const lineScale = await line.evaluate(
      (el) =>
        new DOMMatrixReadOnly(
          getComputedStyle(el).transform === "none"
            ? undefined
            : getComputedStyle(el).transform,
        ).m11,
    );
    expect(lineScale).toBeGreaterThan(0);
    expect(lineScale).toBeLessThan(0.99);
    await scrollChapterTo(section, 0.68);
    const middle = await paper.evaluate((el) => getComputedStyle(el).clipPath);
    expect(middle).not.toBe(initial);
    await page.waitForTimeout(200);
    expect(await paper.evaluate((el) => getComputedStyle(el).clipPath)).toBe(
      middle,
    );
    await scrollChapterTo(section, 1);
    const finished = await paper.evaluate(
      (el) => getComputedStyle(el).clipPath,
    );
    expect(finished).not.toBe(middle);
    expect(
      await line.evaluate(
        (el) =>
          new DOMMatrixReadOnly(
            getComputedStyle(el).transform === "none"
              ? undefined
              : getComputedStyle(el).transform,
          ).m11,
      ),
    ).toBeCloseTo(1, 2);
    const lastHeading = await section.evaluate(
      (el) =>
        el.querySelector("h2")!.getBoundingClientRect().top -
        el.getBoundingClientRect().top,
    );
    expect(Math.abs(lastHeading - initialHeading)).toBeLessThan(1);
    await scrollChapterTo(section, 0.2);
    expect(
      await paper.evaluate((el) => getComputedStyle(el).clipPath),
    ).not.toBe(finished);
  }
  await page
    .getByRole("navigation", { name: "ナビゲーション", exact: true })
    .getByRole("link", { name: "GitHub", exact: true })
    .click();
  await expect(page.locator("#github")).toBeInViewport();
  await expect(page.locator("#github")).toHaveAttribute(
    "data-chapter-motion",
    "active",
  );
  await expect(
    page.locator(
      '[data-chapter-transition="contact"] [data-chapter-fold="paper"]',
    ),
  ).toHaveCSS("pointer-events", "none");
});

test("chapter cuts fit mobile and settle immediately with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const section = page.locator("#quality");
  const transition = section.locator("[data-chapter-transition]");
  await scrollChapterTo(section, 0.45);
  const before = await transition
    .locator('[data-chapter-fold="paper"]')
    .evaluate((el) => getComputedStyle(el).clipPath);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const overlap = await transition.evaluate(
    (el) =>
      el.closest("section")!.getBoundingClientRect().top -
      el.getBoundingClientRect().top,
  );
  expect(overlap).toBeGreaterThan(0);
  expect(overlap).toBeLessThanOrEqual(36);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(section).toHaveAttribute("data-chapter-motion", "static");
  expect(
    await transition
      .locator('[data-chapter-fold="paper"]')
      .evaluate((el) => getComputedStyle(el).clipPath),
  ).not.toBe(before);
  await expect(section.locator(".chapter-line")).toHaveCSS("transform", "none");
});

/** Real surface bounds and top vertices in viewport coordinates. */
async function chapterSurface(section: import("@playwright/test").Locator) {
  return section.evaluate((el) => {
    const paper = el.querySelector('[data-chapter-fold="paper"]')!;
    const shadow = el.querySelector('[data-chapter-fold="edge"]')!;
    const bounds = paper.getBoundingClientRect();
    const sectionBounds = el.getBoundingClientRect();
    const topVertices = (surface: Element) => {
      const rect = surface.getBoundingClientRect();
      const clip = getComputedStyle(surface).clipPath;
      const points = clip.slice("polygon(".length, -1).split(",");
      if (!clip.startsWith("polygon(") || points.length < 4)
        throw new Error("Expected a chapter cut");
      const coordinate = (value: string, span: number) =>
        Number.parseFloat(value) * (value.endsWith("%") ? span / 100 : 1);
      return points.slice(0, -2).map((point) => {
        const [x, y] = point.trim().split(/\s+/);
        return {
          x: rect.left + coordinate(x, rect.width),
          y: rect.top + coordinate(y, rect.height),
        };
      });
    };
    return {
      top: sectionBounds.top,
      bottom: sectionBounds.bottom,
      paperTop: bounds.top,
      paperBottom: bounds.bottom,
      left: bounds.left,
      width: bounds.width,
      face: topVertices(paper),
      shadow: topVertices(shadow),
      layerCount: paper.querySelectorAll("[data-depth-layer]").length,
      sectionBackground: getComputedStyle(el).backgroundColor,
      borderTop: getComputedStyle(el).borderTopWidth,
    };
  });
}

function chapterEdgeY(
  vertices: readonly { x: number; y: number }[],
  x: number,
) {
  for (let i = 1; i < vertices.length; i++) {
    const a = vertices[i - 1],
      b = vertices[i];
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return vertices[vertices.length - 1].y;
}

test("settled chapter seams use a continuous folded backdrop and a fine hard shadow without a horizontal gap", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const width of [1440, 795, 390, 320, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const id of [
      "engineering",
      "quality",
      "works",
      "about",
      "contact",
      "github",
    ]) {
      const section = page.locator("#" + id);
      const surface = await chapterSurface(section);
      expect(surface.face).toHaveLength(3);
      expect(surface.shadow).toHaveLength(3);
      const [first, fold, last] = surface.face;
      const rise = Math.abs(first.y - last.y);
      const reversed = id === "works" || id === "about";
      expect((fold.x - surface.left) / surface.width).toBeCloseTo(
        reversed ? 0.32 : 0.68,
        2,
      );
      expect(Math.max(first.y, last.y) - fold.y).toBeCloseTo(3, 1);
      expect(rise).toBeGreaterThanOrEqual(
        id === "github"
          ? width >= 1440
            ? 24
            : 16
          : (width >= 1440 ? 50 : 20) - 0.1,
      );
      expect(surface.paperTop).toBeLessThan(surface.top);
      expect(Math.abs(surface.paperBottom - surface.bottom)).toBeLessThan(1);
      expect(
        Math.abs(Math.max(...surface.face.map((v) => v.y)) - surface.top),
      ).toBeLessThan(1);
      expect(surface.sectionBackground).toBe("rgba(0, 0, 0, 0)");
      expect(surface.borderTop).toBe("0px");
      expect(surface.layerCount).toBe(id === "github" ? 0 : 3);
      const thickness = surface.face.map(
        (point, i) => point.y - surface.shadow[i].y,
      );
      for (const [i, expected] of (reversed
        ? [3, 2, 2]
        : [2, 2, 3]
      ).entries()) {
        expect(thickness[i]).toBeCloseTo(expected, 1);
        expect(surface.shadow[i].x).toBeCloseTo(surface.face[i].x, 1);
      }
      expect(surface.width).toBeGreaterThanOrEqual(width - 1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("chapter shadows render as a single subtle folded edge on the actual screen", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, height] of [
    [795, 620],
    [390, 900],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    for (const id of ["quality", "about", "contact"]) {
      const section = page.locator("#" + id);
      await section.evaluate((el) =>
        scrollTo({
          top: scrollY + el.getBoundingClientRect().top - 220,
          behavior: "instant",
        }),
      );
      const s = await chapterSurface(section);
      const x = Math.round(width * (id === "about" ? 0.16 : 0.84));
      const y = Math.round(
        (chapterEdgeY(s.face, x) + chapterEdgeY(s.shadow, x)) / 2,
      );
      const image = (await page.screenshot()).toString("base64");
      const pixels = await page.evaluate(
        async ({ image, x, y, join }) => {
          const img = new Image();
          img.src = "data:image/png;base64," + image;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(img, 0, 0);
          const color = (py: number) =>
            Array.from(ctx.getImageData(x, py, 1, 1).data).slice(0, 3);
          return {
            edges: [color(y - 1), color(y), color(y + 1)],
            above: color(join - 2),
            below: color(join + 2),
          };
        },
        { image, x, y, join: Math.round(s.top) },
      );
      const expected = id === "quality" ? [100, 134, 176] : [177, 199, 227];
      expect(
        pixels.edges.some((rgb) =>
          rgb.every((v, i) => Math.abs(v - expected[i]) <= 8),
        ),
      ).toBe(true);
      expect(
        Math.max(...pixels.above.map((v, i) => Math.abs(v - pixels.below[i]))),
      ).toBeLessThanOrEqual(8);
    }
  }
});

test("overlapping chapter artwork keeps the hero scroll cue and Engineering content clear", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, height, size] of [
    [1440, 900, 16],
    [795, 620, 16],
    [390, 900, 16],
    [320, 900, 32],
    [720, 620, 32],
  ]) {
    await page.setViewportSize({ width, height });
    await page.addStyleTag({ content: `html{font-size:${size}px!important}` });
    const engineering = await chapterSurface(page.locator("#engineering"));
    const cue = await page.locator("#home .scroll-cue").boundingBox();
    expect(cue).not.toBeNull();
    const edgeAt = (x: number) => chapterEdgeY(engineering.shadow, x);
    expect(cue!.y + cue!.height).toBeLessThanOrEqual(
      Math.min(edgeAt(cue!.x), edgeAt(cue!.x + cue!.width)),
    );
    const quality = await chapterSurface(page.locator("#quality"));
    const grid = await page.locator("#engineering .concept-grid").boundingBox();
    expect(grid).not.toBeNull();
    expect(grid!.y + grid!.height).toBeLessThanOrEqual(
      Math.min(...quality.shadow.map((v) => v.y)),
    );
  }
});

test("expanded tech stack displays local brand icons and wraps at narrow widths", async ({
  page,
  baseURL,
}) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith("data:"))
      external.push(r.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/#about");
  const primary = page.getByRole("list", { name: "主要技術" });
  await expect(primary.locator("img")).toHaveCount(4);
  const disclosure = page.locator("#about .stack-disclosure");
  const summary = disclosure.locator("summary");
  await expect(disclosure).not.toHaveAttribute("open", "");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(disclosure).toHaveAttribute("open", "");
  await expect(disclosure.locator("li")).toHaveCount(30);
  const images = disclosure.locator("img");
  await expect(images).toHaveCount(29);
  for (const img of await images.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        img.evaluate(
          (el) =>
            (el as HTMLImageElement).complete &&
            (el as HTMLImageElement).naturalWidth > 0,
        ),
      )
      .toBe(true);
  }
  for (const [width, size] of [
    [390, 16],
    [320, 16],
    [320, 32],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: `html{font-size:${size}px !important}` });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect(
      await disclosure
        .locator("li")
        .evaluateAll((els) =>
          els
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.textContent),
        ),
    ).toEqual([]);
  }
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(disclosure).not.toHaveAttribute("open", "");
  expect(external).toEqual([]);
});

test("review polishes narrow headings, card alignment, and the initial mobile navigation", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 795, height: 620 });
  await page.goto("/");
  const contactTitle = page.locator("#contact h2");
  const font = async (locator: import("@playwright/test").Locator) =>
    Number.parseFloat(
      await locator.evaluate((el) => getComputedStyle(el).fontSize),
    );
  expect(await font(contactTitle)).toBeGreaterThanOrEqual(45);
  expect(await font(contactTitle)).toBeLessThanOrEqual(52);
  await page.setViewportSize({ width: 801, height: 620 });
  const sideBySide = await font(contactTitle);
  await page.setViewportSize({ width: 800, height: 620 });
  expect(Math.abs((await font(contactTitle)) - sideBySide)).toBeLessThanOrEqual(
    15,
  );
  await page.setViewportSize({ width: 795, height: 620 });
  await page.locator("#works").evaluate((el) =>
    scrollTo({
      top: scrollY + el.getBoundingClientRect().top - 55,
      behavior: "instant",
    }),
  );
  const positions = await page
    .locator("#works .work-card summary")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(1);
  for (const number of await page.locator("#works .work-number").all())
    await expect(number).toHaveCSS("z-index", "1");
  await page.setViewportSize({ width: 320, height: 900 });
  const qualityTitle = page.locator("#quality h2");
  const lines = await qualityTitle.evaluate(
    (el) =>
      el.getBoundingClientRect().height /
      Number.parseFloat(getComputedStyle(el).lineHeight),
  );
  expect(lines).toBeLessThan(2.1);
  await expect(page.locator("#quality .quality-tags")).toHaveCount(0);
  await expect(page.locator("#quality figcaption")).toHaveCount(0);
  await expect(page.locator("#quality [data-comic-scene]")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const initialNav = page.locator(".site-header nav");
    expect(await font(initialNav)).toBeGreaterThanOrEqual(13);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("works arrival shows actual project names and previews in the first desktop viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const name of projectNames)
    await expect(
      page
        .locator(".hero-projects")
        .getByRole("link", { name: new RegExp(name) }),
    ).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator(".scroll-cue")).toBeInViewport({ ratio: 0.99 });
  await page
    .getByRole("link", { name: "制作したデモを見る", exact: true })
    .click();
  await expect(page).toHaveURL(/#works$/);
  for (const [i, id] of projectIds.entries()) {
    await expect(
      page.locator("#" + id).getByRole("heading", { name: projectNames[i] }),
    ).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#" + id + " .work-visual")).toBeInViewport({
      ratio: 0.7,
    });
  }
});

test("hero content remains readable and reachable when text size is 200 percent", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [width, height] of [
    [320, 800],
    [720, 450],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.addStyleTag({ content: "html {font-size:32px !important;}" });
    const measurements = await page.locator(".masthead").evaluate((section) => {
      const parent = section.getBoundingClientRect();
      const read = (selector: string) => {
        const el = section.querySelector<HTMLElement>(selector)!;
        const r = el.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          scroll: el.scrollWidth,
          width: el.clientWidth,
        };
      };
      return {
        windowWidth: document.documentElement.clientWidth,
        docWidth: document.documentElement.scrollWidth,
        sectionTop: parent.top,
        sectionBottom: parent.bottom,
        headline: read("h1"),
        copy: read(".hero-copy"),
        cards: read(".hero-projects"),
        art: read(".hero-art"),
        cta: read(".hero-copy .skew-cta"),
        headerWidth:
          document.querySelector<HTMLElement>(".site-header")!.scrollWidth,
      };
    });
    expect(measurements.docWidth).toBeLessThanOrEqual(width);
    expect(measurements.headerWidth).toBeLessThanOrEqual(width + 1);
    expect(measurements.headline.scroll).toBeLessThanOrEqual(
      measurements.headline.width + 1,
    );
    for (const element of [
      measurements.headline,
      measurements.copy,
      measurements.cards,
      measurements.cta,
    ]) {
      expect(element.left).toBeGreaterThanOrEqual(-1);
      expect(element.right).toBeLessThanOrEqual(width + 1);
      expect(element.top).toBeGreaterThanOrEqual(measurements.sectionTop - 1);
      expect(element.bottom).toBeLessThanOrEqual(
        measurements.sectionBottom + 1,
      );
    }
    expect(measurements.copy.bottom).toBeLessThanOrEqual(
      measurements.cards.top + 2,
    );
    await page
      .getByRole("link", { name: "制作したデモを見る", exact: true })
      .click();
    await expect(page).toHaveURL(/#works$/);
    const clippedText = await page
      .locator("main h2,main h3,main .story-description,main .work-detail>span")
      .evaluateAll((nodes) =>
        nodes
          .filter((el) => el.scrollWidth > el.clientWidth + 2)
          .map((el) => el.textContent?.trim()),
      );
    expect(clippedText).toEqual([]);
  }
});

test("opaque comic cutouts keep moving without showing their background through the subject", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  for (const [scene, asset] of [
    ["engineering", "C02"],
    ["quality", "C05"],
    ["about", "C08"],
  ] as const) {
    const stage = page.locator(
      `[data-comic-scene="${scene}"] [data-comic-stage]`,
    );
    await scrollStageTo(stage, 0.6);
    const subject = stage.locator(`[data-comic-layer="${asset}"]`);
    await expect(subject).toHaveCSS("opacity", "1");
    const transform = await subject.evaluate(
      (el) => getComputedStyle(el).transform,
    );
    expect(transform).not.toBe("none");
    expect(transform).not.toBe("matrix(1, 0, 0, 1, 0, 0)");
  }
});

test("single-tap angle buttons rotate CROWN and the scene sleeps after the art leaves view", { tag: "@gpu" }, async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 900 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "no-preference",
  });
  try {
    const p = await context.newPage();
    await p.goto(
      "http://127.0.0.1:" + (process.env.PORTFOLIO_TEST_PORT ?? 3107) + "/",
    );
    const art = p.locator(".hero-art");
    const surface = p.getByRole("button", { name: /クリスタルを回転/ });
    await expect(surface).toBeVisible({ timeout: 30000 });
    await expect(p.locator(".hero-actions")).toBeHidden();
    await surface.tap();
    await expect(p.locator(".hero-actions")).toBeVisible();
    await p.locator(".hero-copy p").tap();
    await expect(p.locator(".hero-actions")).toBeHidden();
    await surface.tap();
    await expect(p.locator(".hero-actions")).toBeVisible();
    await p.getByRole("button", { name: "正面へ" }).tap();
    const before = await p.getByTestId("study-canvas").locator("canvas").screenshot();
    await p.getByRole("button", { name: "上に回転", exact: true }).tap();
    await p.waitForTimeout(250);
    const after = await p.getByTestId("study-canvas").locator("canvas").screenshot();
    expect(Buffer.compare(before, after)).not.toBe(0);
    await p.getByRole("button", { name: "再生", exact: true }).tap();
    await expect(art).toHaveAttribute("data-crown-active", "true");
    await art.evaluate((el) =>
      window.scrollTo({
        top: scrollY + el.getBoundingClientRect().bottom + 5,
        behavior: "instant",
      }),
    );
    await expect(art).toHaveAttribute("data-crown-active", "false");
  } finally {
    await context.close();
  }
});

test("compact chapter navigation appears below the hero and keeps real anchor destinations accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const nav = page.locator("[data-section-nav]");
  await expect(nav).toBeHidden();
  await page.locator("#quality").scrollIntoViewIfNeeded();
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Works", exact: true }).click();
  await expect(page).toHaveURL(/#works$/);
  await expect(page.locator("#works h2")).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await expect(page.locator("#home h1")).toHaveAttribute("lang", "en");
  await expect(
    page.locator('#github a[href="https://github.com/shinba-toge"]'),
  ).toBeAttached();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(nav).toBeHidden();
});

test("post-Hero navigation uses a separate angular rail and Top stamp with reserved shadow space", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.locator("[data-section-nav]");
  await page.locator("#quality").scrollIntoViewIfNeeded();
  await expect(nav).toBeVisible();
  const rail = nav.locator("[data-nav-rail]");
  const top = nav.locator("[data-nav-top]");
  await expect(rail.getByRole("link")).toHaveCount(6);
  await expect(top).toHaveAttribute("href", "#top");
  expect(
    await nav
      .getByRole("link")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
  ).toEqual([
    "#engineering",
    "#works",
    "#shorts",
    "#about",
    "#contact",
    "#github",
    "#top",
  ]);
  await expect(nav).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(rail).toHaveCSS("background-color", "rgb(20, 34, 56)");
  await expect(top).toHaveCSS("background-color", "rgb(255, 255, 255)");
  for (const [width, size] of [
    [1440, 16],
    [795, 16],
    [390, 16],
    [320, 16],
    [320, 32],
    [720, 32],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: `html{font-size:${size}px!important}` });
    const depth = width <= 690 ? 6 : 8;
    const bounds = await nav.boundingBox();
    expect(bounds).not.toBeNull();
    for (const panel of [rail, top]) {
      const shadow = await panel.evaluate((el) => {
        const css = getComputedStyle(el, "::after");
        const r = el.getBoundingClientRect();
        return {
          depth: parseFloat(css.getPropertyValue("--graphic-shadow-depth")),
          right: parseFloat(css.right),
          bottom: parseFloat(css.bottom),
          clip: css.clipPath,
          pointer: css.pointerEvents,
          faceRight: r.right,
          faceBottom: r.bottom,
          faceLeft: r.left,
        };
      });
      expect(shadow.depth).toBe(depth);
      expect(shadow.right).toBe(-depth);
      expect(shadow.bottom).toBe(-depth);
      expect(shadow.clip).toContain("polygon");
      expect(shadow.pointer).toBe("none");
      expect(shadow.faceLeft).toBeGreaterThanOrEqual(bounds!.x - 1);
      expect(shadow.faceRight + depth).toBeLessThanOrEqual(
        bounds!.x + bounds!.width + 2,
      );
      expect(shadow.faceBottom + depth).toBeLessThanOrEqual(
        bounds!.y + bounds!.height + 2,
      );
    }
    for (const link of await nav.getByRole("link").all()) {
      const r = await link.boundingBox();
      expect(r!.height).toBeGreaterThanOrEqual(43);
      expect(r!.x).toBeGreaterThanOrEqual(0);
      expect(r!.x + r!.width).toBeLessThanOrEqual(width);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (size === 16 && width <= 390)
      expect(bounds!.height).toBeLessThanOrEqual(130);
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.addStyleTag({ content: "html{font-size:16px!important}" });
  const engineering = rail.getByRole("link", {
    name: "Engineering",
    exact: true,
  });
  await engineering.focus();
  await expect(engineering).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#engineering$/);
  await expect(page.locator("#engineering h2")).toBeInViewport();
  await page.locator("#quality").scrollIntoViewIfNeeded();
  await expect(nav).toBeVisible();
  const contact = rail.getByRole("link", { name: "Contact", exact: true });
  await contact.focus();
  await expect(contact).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator("#contact h2")).toBeInViewport();
  await top.click();
  await expect(page).toHaveURL(/#top$/);
  await expect(nav).toBeHidden();
});

test("the Works, Contact and GitHub components share the Hero hard shadow geometry", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const [width, size] of [
    [1440, 16],
    [795, 16],
    [390, 16],
    [320, 16],
    [320, 32],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.addStyleTag({ content: `html{font-size:${size}px!important}` });
    const compact = width <= 690;
    const targets = [
      [page.locator("#works .work-visual"), compact ? 6 : 8],
      [page.locator("#works .work-flag"), compact ? 5 : 6],
      [page.locator("#contact [data-contact-card]"), compact ? 7 : 12],
      [page.locator("#contact .skew-cta"), compact ? 7 : 10],
      [page.locator("#github .skew-cta"), compact ? 7 : 10],
      [page.locator(".site-footer .logo > span"), compact ? 5 : 7],
    ] as const;
    for (const [locator, depth] of targets) {
      for (const element of await locator.all()) {
        const s = await element.evaluate((el) => {
          const a = getComputedStyle(el, "::after"),
            r = el.getBoundingClientRect();
          return {
            depth: parseFloat(a.getPropertyValue("--graphic-shadow-depth")),
            right: parseFloat(a.right),
            bottom: parseFloat(a.bottom),
            clip: a.clipPath,
            pointer: a.pointerEvents,
            overflow: getComputedStyle(el).overflow,
            faceRight: r.right,
          };
        });
        expect(s.depth).toBe(depth);
        expect(s.right).toBe(-depth);
        expect(s.bottom).toBe(-depth);
        expect(s.clip).toContain("polygon");
        expect(s.pointer).toBe("none");
        expect(s.faceRight + depth).toBeLessThanOrEqual(width + 1);
      }
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("header stamps use extended graphic shadows and nav hover has a reversible, accessible motion", async ({
  browser,
  baseURL,
}) => {
  // Isolate CSS timing from the software-rendered WebGL scene. Real CROWN
  // rendering and interaction are covered by separate production E2E tests.
  const b = await browser.browserType().launch({ args: ["--disable-webgl"] });
  try {
    const page = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "no-preference",
    });
    await page.goto(baseURL!);
    const header = page.getByRole("banner");
    const stamp = header.locator(".logo > span");
    const nav = header.getByRole("navigation", {
      name: "ナビゲーション",
      exact: true,
    });
    const github = nav.getByRole("link", { name: "GitHub", exact: true });
    for (const [element, extent] of [
      [stamp, 10],
      [github, 12],
    ] as const) {
      const shadow = await element.evaluate((el) => {
        const style = getComputedStyle(el, "::after");
        return {
          extent: parseFloat(style.getPropertyValue("--header-shadow-depth")),
          clip: style.clipPath,
          offset: parseFloat(style.right),
        };
      });
      expect(shadow.extent).toBe(extent);
      expect(shadow.clip).toContain("polygon");
      expect(shadow.offset).toBe(-extent);
    }
    const marker = async (link: import("@playwright/test").Locator) =>
      await link.evaluate((el) => {
        const css = getComputedStyle(el, "::before");
        return {
          opacity: Number(css.opacity),
          transform: css.transform,
          duration: css.transitionDuration,
        };
      });
    for (const name of ["Works", "Engineering", "About", "Contact"]) {
      const link = nav.getByRole("link", { name, exact: true });
      const rest = await marker(link);
      expect(rest.opacity).toBe(0);
      await link.hover();
      await expect.poll(async () => (await marker(link)).opacity).toBe(1);
      const highlighted = await marker(link);
      expect(highlighted.transform).not.toBe(rest.transform);
      expect(parseFloat(highlighted.duration)).toBeGreaterThan(0);
      await page.mouse.move(5, 5);
      await expect.poll(async () => (await marker(link)).opacity).toBe(0);
    }
    // Keyboard receives the same graphic marker and a visible focus treatment.
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const engineering = nav.getByRole("link", {
      name: "Engineering",
      exact: true,
    });
    await expect(engineering).toBeFocused();
    await expect.poll(async () => (await marker(engineering)).opacity).toBe(1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(parseFloat((await marker(engineering)).duration)).toBe(0);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#engineering$/);
  } finally {
    await b.close();
  }
});

test("header stamps and navigation remain usable on compact touch and enlarged text layouts", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 800 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  try {
    const p = await context.newPage();
    await p.goto(baseURL!);
    const header = p.getByRole("banner");
    const nav = header.getByRole("navigation", {
      name: "ナビゲーション",
      exact: true,
    });
    for (const width of [320, 390, 720]) {
      await p.setViewportSize({ width, height: 800 });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      for (const link of await nav.getByRole("link").all()) {
        const box = await link.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(43);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      }
    }
    await p.setViewportSize({ width: 320, height: 800 });
    await p.addStyleTag({ content: "html{font-size:32px!important;}" });
    expect(await header.evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    expect(
      await header.locator(".logo > span").evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return (
          range.getBoundingClientRect().width <=
          el.getBoundingClientRect().width + 1
        );
      }),
    ).toBe(true);
    await nav.getByRole("link", { name: "Engineering", exact: true }).tap();
    await expect(p).toHaveURL(/#engineering$/);
  } finally {
    await context.close();
  }
});

test("contact shows a mail link and a readable address from the navigation", async ({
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
    const p = await context.newPage();
    await p.goto(baseURL!);
    await p
      .getByRole("navigation", { name: "ナビゲーション", exact: true })
      .getByRole("link", { name: "Contact", exact: true })
      .tap();
    await expect(p).toHaveURL(/#contact$/);
    const contact = p.locator("#contact");
    await expect(contact.locator("h2")).toBeInViewport();
    const mail = contact.getByRole("link", { name: "メールを送る" });
    const address = contact.getByText("togeworks@gmail.com", { exact: true });
    await expect(mail).toHaveAttribute("href", "mailto:togeworks@gmail.com");
    for (const [width, font] of [
      [1440, 16],
      [390, 16],
      [320, 16],
      [720, 32],
      [320, 32],
    ] as const) {
      await p.setViewportSize({ width, height: 900 });
      await p.addStyleTag({ content: `html{font-size:${font}px!important;}` });
      for (const element of [mail, address]) {
        const box = (await element.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      expect((await mail.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  } finally {
    await context.close();
  }
});

test("hero foreground and rear planes follow different scroll depths and hold/reverse their pose", async ({
  browser,
  baseURL,
}) => {
  const b = await browser.browserType().launch({ args: ["--disable-webgl"] });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "no-preference",
    });
    await p.goto(baseURL!);
    const far = p.locator('[data-scroll-depth="hero"]');
    const front = p.locator('[data-scroll-depth="hero-foreground"]');
    await expect(front).toHaveCount(1);
    await expect(front).toHaveAttribute("aria-hidden", "true");
    await expect(front).toHaveCSS("pointer-events", "none");
    await scrollDepthTo(far, 0.1);
    await expect(front).toHaveAttribute("data-depth-motion", "active");
    const positions = async () => ({
      near: await front
        .locator("[data-hero-front-layer]")
        .evaluateAll((nodes) =>
          nodes.map((el) => {
            const transform = getComputedStyle(el).transform;
            const matrix = new DOMMatrixReadOnly(
              transform === "none" ? undefined : transform,
            );
            return { x: matrix.m41, y: matrix.m42 };
          }),
        ),
      far: await depthOffsets(far),
    });
    const a = await positions();
    expect(a.near.length).toBeGreaterThanOrEqual(1);
    await scrollDepthTo(far, 0.55);
    const c = await positions();
    expect(c.far[0].y - a.far[0].y).toBeGreaterThan(10);
    expect(c.far[1].y - a.far[1].y).toBeGreaterThan(5);
    expect(c.near.some((part, i) => part.y - a.near[i].y < -30)).toBe(true);
    await p.waitForTimeout(200);
    expect(await positions()).toEqual(c);
    await scrollDepthTo(far, 0.1);
    const reversed = await positions();
    for (const [i, part] of reversed.near.entries())
      expect(Math.abs(part.y - a.near[i].y)).toBeLessThan(2);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await expect(front).toHaveAttribute("data-depth-motion", "static");
    await expect
      .poll(() =>
        front.evaluate((el) => el.style.getPropertyValue("--depth-progress")),
      )
      .toBe("0");
    const staticPose = await positions();
    await p.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
    await p.waitForTimeout(150);
    expect(await positions()).toEqual(staticPose);
    await p.setViewportSize({ width: 390, height: 900 });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await p.setViewportSize({ width: 320, height: 800 });
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  } finally {
    await b.close();
  }
});

test("hero CTA and demonstration links share the header's long graphic shadow and remain reachable", async ({
  browser,
  baseURL,
}) => {
  const b = await browser.browserType().launch({ args: ["--disable-webgl"] });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    await p.goto(baseURL!);
    const nav = p.getByRole("navigation", {
      name: "ナビゲーション",
      exact: true,
    });
    expect(
      await nav
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
    ).toEqual(["#engineering", "#works", "#shorts", "#about", "#contact", "#github"]);
    const cta = p.locator(".hero-copy .skew-cta");
    const cards = p.locator(".hero-projects > a");
    const readShadow = async (link: import("@playwright/test").Locator) =>
      await link.evaluate((el) => {
        const s = getComputedStyle(el, "::after");
        return {
          depth: parseFloat(s.getPropertyValue("--graphic-shadow-depth")),
          right: parseFloat(s.right),
          clip: s.clipPath,
          events: s.pointerEvents,
        };
      });
    const shadow = await readShadow(cta);
    expect(shadow.depth).toBe(10);
    expect(shadow.right).toBe(-10);
    expect(shadow.clip).toContain("polygon");
    expect(shadow.events).toBe("none");
    for (const card of await cards.all()) {
      const shadow = await readShadow(card);
      expect(shadow.depth).toBe(8);
      expect(shadow.right).toBe(-8);
      expect(shadow.clip).toContain("polygon");
      expect(shadow.events).toBe("none");
      await expect(card).toBeInViewport({ ratio: 0.99 });
    }
    await cta.click();
    await expect(p).toHaveURL(/#works$/);
    for (const [width, font] of [
      [390, 16],
      [320, 16],
      [320, 32],
    ] as const) {
      await p.setViewportSize({ width, height: 900 });
      await p.addStyleTag({ content: `html{font-size:${font}px!important;}` });
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      for (const link of [cta, ...(await cards.all())]) {
        const rect = await link.boundingBox();
        const extent = (await readShadow(link)).depth;
        expect(rect!.x).toBeGreaterThanOrEqual(-1);
        expect(rect!.x + rect!.width + extent).toBeLessThanOrEqual(width + 1);
      }
    }
  } finally {
    await b.close();
  }
});

test("the listed short loads only when reached, then plays muted", async ({ page }) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith(".mp4")) requested.push(request.url());
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(requested).toEqual([]);
  const video = page.getByRole("region", { name: "Shorts" }).locator("video").first();
  await expect(video).toHaveAttribute("src", "/shorts/kaigo-sottonetto.mp4");
  const poster = await page.request.get((await video.getAttribute("poster"))!);
  expect(poster.status()).toBe(200);
  await video.scrollIntoViewIfNeeded();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.5);
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
  expect(requested.length).toBeGreaterThan(0);
});

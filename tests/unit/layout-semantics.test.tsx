import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import { ProjectPreview } from "@/components/projects/project-preview";
import { projects } from "@/data/portfolio";

describe("portfolio landmarks", () => {
  it("exposes the site header and footer outside the main content", () => {
    render(<Home />);
    const banner = screen.getByRole("banner");
    const main = screen.getByRole("main");
    const footer = screen.getByRole("contentinfo");

    expect(main).not.toContainElement(banner);
    expect(main).not.toContainElement(footer);
    expect(banner.parentElement).toBe(main.parentElement);
    expect(footer.parentElement).toBe(main.parentElement);
    expect(main.parentElement).toHaveAttribute("id", "top");

    const nav = within(banner).getByRole("navigation", {
      name: "ナビゲーション",
    });
    const navigationTargets = within(nav)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    const linkedSectionsInPageOrder = Array.from(
      main.querySelectorAll("section[id]"),
    )
      .map((section) => `#${section.id}`)
      .filter((target) => navigationTargets.includes(target));
    expect(navigationTargets).toEqual(linkedSectionsInPageOrder);
    expect(navigationTargets).toEqual([
      "#engineering",
      "#works",
      "#about",
      "#contact",
      "#github",
    ]);
    for (const target of [
      "works",
      "engineering",
      "about",
      "contact",
      "github",
    ]) {
      expect(
        within(nav).getByRole("link", { name: new RegExp(target, "i") }),
      ).toHaveAttribute("href", `#${target}`);
      expect(main.querySelector(`#${target}`)).not.toBeNull();
    }
    expect(
      within(footer).getByRole("link", { name: /Back to top/i }),
    ).toHaveAttribute("href", "#top");
    expect(within(nav).getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "#github",
    );
    expect(
      screen.queryByRole("navigation", { name: "ページ内ナビゲーション" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "GitHubを見る" })).toHaveAttribute(
      "href",
      "https://github.com/shinba-toge",
    );
    const primaryStack = screen.getByRole("list", { name: "主要技術" });
    for (const technology of ["Next.js", "TypeScript", "React", "Supabase"]) {
      expect(within(primaryStack).getByText(technology)).toBeVisible();
    }
    expect(primaryStack.querySelectorAll('img[src^="/tech/"]')).toHaveLength(4);
    expect(screen.getByText("Tech stack.")).toHaveAttribute("lang", "en");
    expect(screen.getByRole("heading", { name: "Next up." })).toHaveAttribute(
      "lang",
      "en",
    );
    for (const project of projects) {
      expect(
        screen.getByRole("heading", { name: project.name }),
      ).toHaveAttribute("lang", "en");
    }
  });

  it("groups the expanded stack and uses decorative local logos without duplicating their accessible text", () => {
    render(<Home />);
    const summary = screen.getByText("Tech stack.");
    const disclosure = summary.closest("details")!;
    expect(disclosure).not.toHaveAttribute("open");
    fireEvent.click(summary);
    expect(disclosure).toHaveAttribute("open");
    const groupNames = [
      "Web / UI",
      "Mobile",
      "Backend / Data",
      "AI & Workflow",
      "Quality / CI",
      "Cloud / Ops",
    ];
    expect(
      Array.from(disclosure.querySelectorAll("dt"), (node) => node.textContent),
    ).toEqual(groupNames);
    const skills = disclosure.querySelectorAll("li");
    expect(skills).toHaveLength(30);
    expect(
      new Set(Array.from(skills, (node) => node.textContent?.trim())).size,
    ).toBe(30);
    for (const technology of [
      "Claude Code",
      "Codex",
      "GitHub Actions",
      "pstack",
      "AWS",
    ]) {
      expect(within(disclosure).getByText(technology)).toBeVisible();
    }
    const logos = Array.from(disclosure.querySelectorAll("img"));
    expect(logos).toHaveLength(29);
    expect(
      logos.every(
        (logo) =>
          logo.getAttribute("alt") === "" &&
          /^\/tech\/[a-z0-9]+\.svg$/.test(logo.getAttribute("src") ?? ""),
      ),
    ).toBe(true);
    expect(
      within(disclosure)
        .getByText("pstack")
        .closest("li")
        ?.querySelector("img"),
    ).toBeNull();
  });

  it("places a unique Contact chapter between About and the unchanged GitHub profile section", () => {
    render(<Home />);
    const main = screen.getByRole("main");
    const about = main.querySelector("#about")!;
    const contact = screen.getByRole("region", {
      name: /まずは、\s*話すところから。/,
    });
    const github = main.querySelector<HTMLElement>("#github")!;

    expect(contact.tagName).toBe("SECTION");
    expect(contact).toHaveAttribute("id", "contact");
    expect(contact).toHaveAttribute("aria-labelledby", "contact-title");
    expect(main.querySelectorAll("#contact")).toHaveLength(1);
    expect(about.nextElementSibling).toBe(contact);
    expect(contact.nextElementSibling).toBe(github);
    expect(within(contact).getByText("05 / Contact")).toBeVisible();
    expect(
      within(contact).getByText(
        "Web・モバイル開発、業務改善、AI活用のご相談をお聞かせください。",
      ),
    ).toBeVisible();
    expect(
      contact.querySelector('[data-scroll-depth="inquiry"]'),
    ).toHaveAttribute("aria-hidden", "true");
    expect(contact.querySelectorAll("[data-depth-layer]")).toHaveLength(3);
    expect(
      github.querySelector('[data-scroll-depth="contact"]'),
    ).toHaveAttribute("aria-hidden", "true");
    expect(
      within(github).getByRole("link", { name: "GitHubを見る" }),
    ).toHaveAttribute("href", "https://github.com/shinba-toge");
  });

  it("presents the approved story and distinguishes planned concepts from completed work", () => {
    render(<Home />);
    expect(screen.getByText("速くつくる。深く考える。")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: /画面で、\s*認識を揃える。/ }),
    ).toBeVisible();
    const engineering = screen.getByRole("region", {
      name: /画面で、\s*認識を揃える。/,
    });
    expect(within(engineering).getByText("01 / Engineering")).toBeVisible();
    expect(
      within(engineering).queryByText("PLAN → PROTOTYPE → BUILD"),
    ).not.toBeInTheDocument();
    expect(
      within(engineering).queryByText("Prototype."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        /「こんな機能がほしい」を、まず画面に。\s*試作で要件を具体化し、業務に合う設計へ。/,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: /同じミスを、\s*次のルールに。/ }),
    ).toBeVisible();
    const quality = screen.getByRole("region", {
      name: /同じミスを、\s*次のルールに。/,
    });
    expect(within(quality).getByText("02 / AI-driven quality")).toBeVisible();
    expect(quality.querySelector("figcaption")).toBeNull();
    expect(
      quality.querySelector('[data-comic-scene="quality"]'),
    ).toHaveAttribute("aria-hidden", "true");
    expect(quality.querySelector(".quality-tags")).toBeNull();
    expect(
      screen.getByText(
        "繰り返す実装ミスは、コミット前の自動検証へ。変更を可視化し、重要な機能はコードまで確認する。生まれた時間を、設計と対話に使います。",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "これまでの開発で培ったアイデアを、オリジナルのデモへ。",
      ),
    ).toBeVisible();
    expect(
      screen.getByText("予定が変わっても、計画は止めない。"),
    ).toBeVisible();
    expect(
      screen.getByText("日報や問い合わせを、根拠つきのレポートに。"),
    ).toBeVisible();
    expect(
      screen.getByText("棚から、支払いまで。在庫・発注・支払いをひとつに。"),
    ).toBeVisible();
    expect(screen.getByText("Inventory / Operations")).toBeVisible();
    expect(screen.getByText("在庫とお金の照合")).toBeInTheDocument();
    expect(document.querySelector("#works")).not.toHaveTextContent(
      /設計する。|設計にする。/,
    );
    expect(screen.queryByText(/公開準備中/)).not.toBeInTheDocument();
    expect(
      [
        ...document.querySelectorAll<HTMLImageElement>(
          "#works .work-visual img",
        ),
      ].map((image) => [image.getAttribute("src"), image.alt]),
    ).toEqual([
      ["/works/scheduler.webp", ""],
      ["/works/workflow.webp", ""],
      ["/works/desk.webp", ""],
    ]);
    expect(
      screen.getByRole("heading", { name: /面倒を、\s*仕組みに。/ }),
    ).toBeVisible();
    expect(
      screen.getByText(
        /Web・モバイルの要件定義から本番運用まで。\s*使う人の話に耳を傾け、依頼の先にある「もっと使いやすく」を考えることが好きです。/,
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "More to build." }),
    ).toBeVisible();
    expect(screen.getByText("まだまだ、つくりたいものがある。")).toBeVisible();
  });
});

describe("illustrative operations preview", () => {
  it("retains distinct status labels without a uniform green indicator", () => {
    const { container } = render(<ProjectPreview project={projects[2]} />);
    expect(screen.getAllByText("Approved")).toHaveLength(2);
    expect(screen.getByText("Pending")).toBeVisible();
    expect(screen.getByText("Review")).toBeVisible();
    expect(container.querySelector(".status-dot")).toBeNull();
  });
});

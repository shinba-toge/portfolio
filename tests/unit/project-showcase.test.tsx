import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectShowcase } from "@/components/projects/project-showcase";
import { REDUCED_MOTION, setMatches } from "./media";

const projectNames = ["Resource Scheduler", "AI Workflow Studio", "Operations Desk"] as const;
function projectButton(name: (typeof projectNames)[number]) {
  return screen.getByRole("button", { name: new RegExp(name, "i") });
}

describe("ProjectShowcase", () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    setMatches(REDUCED_MOTION, true);
    scrollIntoView.mockClear();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });

  it("uses the visible project name and describes where selection leads", () => {
    render(<ProjectShowcase />);
    const card = screen.getByRole("button", { name: /^Resource Scheduler$/ });
    expect(card).toHaveAccessibleDescription("選択すると作品の詳細に移動します。");
  });

  it("presents concept previews truthfully, with one project selected", () => {
    render(<ProjectShowcase />);
    expect(screen.getByRole("heading", { name: /build with intent/i })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Works." })).toBeVisible();
    expect(screen.getByText("制作予定のオリジナルデモ")).toBeVisible();
    expect(screen.getByText("制作予定のデモ")).toBeVisible();
    expect(screen.getByText("デモ・ソースは準備中")).toBeVisible();
    expect(screen.getByRole("link", { name: "作品を見る" })).toHaveAttribute("href", "#works");
    expect(screen.queryByRole("button", { name: "モーションを試す" })).not.toBeInTheDocument();
    expect(projectButton(projectNames[0])).toHaveAttribute("aria-pressed", "true");
    expect(projectButton(projectNames[1])).toHaveAttribute("aria-pressed", "false");
    expect(projectButton(projectNames[2])).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("01 / 03")).toBeVisible();
    expect(screen.getByRole("heading", { name: projectNames[0] })).toBeVisible();
    const works = screen.getByRole("region", { name: "Works." });
    expect(within(works).queryByRole("link", { name: /Demo|Source/i })).not.toBeInTheDocument();
  });

  it("synchronizes hero cards, work preview headings, and wraparound controls", () => {
    render(<ProjectShowcase />);
    fireEvent.click(projectButton(projectNames[1]));
    expect(projectButton(projectNames[1])).toHaveAttribute("aria-pressed", "true");
    expect(projectButton(projectNames[0])).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { name: projectNames[1] })).toBeVisible();
    expect(screen.getByText("02 / 03")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "次の作品" }));
    expect(screen.getByRole("heading", { name: projectNames[2] })).toBeVisible();
    expect(screen.getByText("03 / 03")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "次の作品" }));
    expect(screen.getByText("01 / 03")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "前の作品" }));
    expect(projectButton(projectNames[2])).toHaveAttribute("aria-pressed", "true");
  });

  it("commits animated selections and lets the user pause ambient motion", () => {
    setMatches(REDUCED_MOTION, false);
    vi.useFakeTimers();
    const { container } = render(<ProjectShowcase />);
    const pause = screen.getByRole("button", { name: "背景モーションの一時停止" });
    expect(pause).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pause);
    expect(pause).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(pause);
    expect(pause).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(projectButton(projectNames[1]));
    expect(screen.getByText("02 / 03")).toBeVisible();
    expect(container.querySelector(".work-visual .wipe.play")).not.toBeNull();
    expect(container.querySelector(".hero-area .wipe")).toBeNull();
    act(() => vi.advanceTimersByTime(350));
    expect(container.querySelector(".work-visual .wipe.play")).toBeNull();
  });

  it("reveals the chosen project's Works section and focuses its heading even on reselection", () => {
    render(<ProjectShowcase />);
    const works = screen.getByRole("region", { name: "Works." });
    const worksTitle = screen.getByRole("heading", { name: "Works." });
    fireEvent.click(projectButton(projectNames[1]));
    expect(screen.getByRole("heading", { name: projectNames[1] })).toBeVisible();
    expect(worksTitle).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
    expect(scrollIntoView.mock.contexts[0]).toBe(works);
    projectButton(projectNames[1]).focus();
    fireEvent.click(projectButton(projectNames[1]));
    expect(worksTitle).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it("shows a selected check and describes each project before its preview", () => {
    const { container } = render(<ProjectShowcase />);
    expect(projectButton(projectNames[0]).querySelector(".card-arrow")).toHaveTextContent("✓");
    expect(projectButton(projectNames[1]).querySelector(".card-arrow")).not.toHaveTextContent("✓");
    expect(container.querySelector(".work-figure")?.firstElementChild).toHaveClass("work-lead");
    expect(container.querySelector(".work-lead")).toHaveTextContent(projectNames[0]);
    fireEvent.click(projectButton(projectNames[1]));
    expect(projectButton(projectNames[1]).querySelector(".card-arrow")).toHaveTextContent("✓");
    expect(container.querySelector(".work-lead")).toHaveTextContent(projectNames[1]);
  });

  it("opens, refreshes, and closes design notes without breaking selection", () => {
    render(<ProjectShowcase />);
    const notes = screen.getByRole("button", { name: /設計のポイント/ });
    expect(notes).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(notes);
    expect(notes).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("制約と操作性")).toBeVisible();

    fireEvent.click(projectButton(projectNames[1]));
    expect(notes).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("生成結果の品質管理")).toBeVisible();
    expect(screen.queryByText("制約と操作性")).not.toBeInTheDocument();
    fireEvent.click(notes);
    expect(notes).toHaveAttribute("aria-expanded", "false");
    const content = screen.queryByText("生成結果の品質管理");
    if (content) expect(content).not.toBeVisible();
  });
});

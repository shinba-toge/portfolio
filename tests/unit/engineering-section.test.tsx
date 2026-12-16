import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EngineeringSection } from "@/components/engineering-section";

describe("EngineeringSection", () => {
  it("starts at design and updates every pipeline step with exclusive selection", () => {
    render(<EngineeringSection />);
    expect(screen.getByRole("heading", { name: "Engineering." })).toBeVisible();
    const steps = /Design|Build|Verify|Review/;
    const buttons = screen.getAllByRole("button", { name: steps });
    expect(buttons).toHaveLength(4);
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("実装前の認識を合わせる。")).toBeVisible();
    const titles = [
      "設計とルールに沿って実装。",
      "自動検証で品質を守る。",
      "重要度に応じてレビュー。",
    ];
    titles.forEach((title, index) => {
      fireEvent.click(buttons[index + 1]);
      expect(screen.getByText(title)).toBeVisible();
      buttons.forEach((button, j) => {
        expect(button).toHaveAttribute("aria-pressed", String(j === index + 1));
      });
    });
    fireEvent.click(buttons[0]);
    expect(screen.getByText("実装前の認識を合わせる。")).toBeVisible();
  });

  it("does not restart the selected stage when it is selected again", () => {
    render(<EngineeringSection />);
    const design = screen.getByRole("button", { name: /Design/ });
    const firstTitle = screen.getByText("実装前の認識を合わせる。");
    fireEvent.click(design);
    expect(screen.getByText("実装前の認識を合わせる。")).toBe(firstTitle);

    const verify = screen.getByRole("button", { name: /Verify/ });
    fireEvent.click(verify);
    const changedTitle = screen.getByText("自動検証で品質を守る。");
    expect(changedTitle).toBeVisible();
    fireEvent.click(verify);
    expect(screen.getByText("自動検証で品質を守る。")).toBe(changedTitle);
    expect(verify).toHaveAttribute("aria-pressed", "true");
  });

  it("uses a non-color selected marker excluded from the accessible name", () => {
    render(<EngineeringSection />);
    const design = screen.getByRole("button", { name: /Design/ });
    const build = screen.getByRole("button", { name: /Build/ });
    expect(within(design).getByText("✓")).toHaveAttribute("aria-hidden", "true");
    expect(within(build).getByText("→")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(build);
    expect(within(build).getByText("✓")).toHaveAttribute("aria-hidden", "true");
    expect(within(design).getByText("→")).toHaveAttribute("aria-hidden", "true");
    expect(build).not.toHaveAccessibleName(/✓|→/);
  });
});

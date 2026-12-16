import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("public links", () => {
  it("opens each published demo from its Works card", () => {
    render(<Home />);
    for (const [name, worker] of [
      ["Resource Scheduler", "resource-scheduler"],
      ["AI Workflow Studio", "ai-workflow-studio"],
      ["Operations Desk", "operations-desk"],
    ]) {
      const card = screen.getByRole("article", { name });
      expect(
        within(card).getByRole("link", { name: `デモを開く: ${name}` }),
      ).toHaveAttribute("href", `https://${worker}.togeworks.workers.dev`);
      expect(within(card).getByText("デモを開く")).toBeVisible();
    }
  });

  it("offers a mail link and a readable address", () => {
    render(<Home />);
    const contact = screen.getByRole("region", {
      name: /まずは、\s*話すところから。/,
    });
    expect(
      within(contact).getByRole("link", { name: "メールを送る" }),
    ).toHaveAttribute("href", "mailto:togeworks@gmail.com");
    expect(within(contact).getByText("togeworks@gmail.com")).toBeVisible();
    expect(within(contact).queryByRole("form")).not.toBeInTheDocument();
  });
});

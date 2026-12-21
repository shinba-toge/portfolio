import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { SectionNav } from "@/components/editorial/section-nav";

vi.mock("@/data/portfolio", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/data/portfolio")>()),
  shortVideos: [],
}));

describe("with no shorts listed", () => {
  it("renders no shorts section, menu link or video", () => {
    const { container } = render(<><Home /><SectionNav /></>);
    expect(container.querySelector("#shorts")).toBeNull();
    expect(container.querySelector('a[href="#shorts"]')).toBeNull();
    expect(screen.queryByRole("link", { name: "Shorts" })).not.toBeInTheDocument();
    expect(container.querySelector("video")).toBeNull();
  });
});

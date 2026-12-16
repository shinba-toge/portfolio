import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const scene = vi.hoisted(() => ({ gpu: false, loaded: false }));
vi.mock("@/components/has-gpu", () => ({ hasGpu: () => scene.gpu }));
vi.mock("@/components/crown/crown-canvas", () => {
  scene.loaded = true;
  return {
    CrownCanvas: () => {
      throw new Error("WebGL is unavailable");
    },
  };
});

describe("still crystal", () => {
  beforeEach(() => {
    vi.resetModules();
    scene.loaded = false;
  });

  it("stays without loading the scene on a CPU renderer", async () => {
    scene.gpu = false;
    const { PortfolioHero } = await import("@/components/crown/portfolio-hero");
    render(<PortfolioHero />);
    await screen.findByText("静止画表示");
    expect(screen.getByTestId("crown-poster")).toBeVisible();
    expect(scene.loaded).toBe(false);
  });

  it("returns when the scene fails to start on a GPU", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    scene.gpu = true;
    const { PortfolioHero } = await import("@/components/crown/portfolio-hero");
    render(<PortfolioHero />);
    await screen.findByText("静止画表示");
    expect(screen.getByTestId("crown-poster")).toBeVisible();
    expect(scene.loaded).toBe(true);
  });
});

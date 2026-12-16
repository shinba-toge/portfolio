import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useEffect, type RefObject } from "react";
import type { CrystalOrientation } from "@/components/crown/orbit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setMatches, REDUCED_MOTION } from "./media";

const canvas = vi.hoisted(() => ({
  unavailable: false,
  onUnavailable: null as (() => void) | null,
  orientation: null as RefObject<CrystalOrientation> | null,
}));
vi.mock("next/dynamic", () => ({
  default: () =>
    function MockCrownCanvas({
      onReady,
      onUnavailable,
      active,
      orientation,
    }: {
      onReady: () => void;
      onUnavailable: () => void;
      active: boolean;
      orientation: RefObject<CrystalOrientation>;
    }) {
      useEffect(() => {
        canvas.onUnavailable = onUnavailable;
        canvas.orientation = orientation;
        if (canvas.unavailable) onUnavailable();
        else onReady();
      }, [onReady, onUnavailable, orientation]);
      return <div data-testid="canvas" data-active={String(active)} />;
    },
}));

import { PortfolioHero } from "@/components/crown/portfolio-hero";

afterEach(() => {
  canvas.unavailable = false;
  canvas.onUnavailable = null;
  canvas.orientation = null;
});

describe("production Crown hero", () => {
  it("uses approved navigation and finite user-directed orbit; reset stops ambient motion", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const region = screen.getByRole("region", { name: "ポートフォリオのHero" });
    expect(
      within(region).getByText("Web・モバイル / AI駆動開発"),
    ).toBeVisible();
    for (const [name, target] of [
      ["Resource Scheduler", "#scheduler"],
      ["AI Workflow Studio", "#workflow"],
      ["Operations Desk", "#desk"],
    ]) {
      expect(
        within(region).getByRole("link", { name: new RegExp(name) }),
      ).toHaveAttribute("href", target);
    }
    const orbit = within(region).getByRole("button", {
      name: /クリスタルを回転/,
    });
    expect(orbit).toHaveAttribute("data-orbit-active", "false");
    fireEvent.keyDown(orbit, { key: "Enter" });
    expect(orbit).toHaveAttribute("data-orbit-active", "true");
    expect(screen.getByTestId("canvas")).toHaveAttribute("data-active", "true");
    fireEvent.click(screen.getByRole("button", { name: "正面へ" }));
    expect(orbit).toHaveAttribute("data-orbit-active", "false");
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "再生" }));
    expect(screen.getByTestId("canvas")).toHaveAttribute("data-active", "true");
    fireEvent.click(screen.getByRole("button", { name: "停止" }));
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
  });

  it("keeps the contextual controls open while focus moves between the orbit surface and its buttons", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const orbit = screen.getByRole("button", { name: /クリスタルを回転/ });
    const panel = orbit.closest("[data-crown-panel]")!;
    expect(panel).toHaveAttribute("data-controls-focused", "false");
    act(() => orbit.focus());
    expect(panel).toHaveAttribute("data-controls-focused", "true");
    for (const name of ["上に回転", "下に回転", "正面へ", "停止"]) {
      const button = screen.getByRole("button", { name });
      act(() => button.focus());
      expect(button).toHaveFocus();
      expect(panel).toHaveAttribute("data-controls-focused", "true");
    }
    act(() => screen.getByRole("link", { name: /Resource Scheduler/ }).focus());
    expect(panel).toHaveAttribute("data-controls-focused", "false");
  });

  it("provides an independent compact pause/play affordance without revealing the auxiliary group", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const pause = screen.getByRole("button", { name: "停止" });
    const group = screen.getByRole("group", { name: "クリスタル操作" });
    expect(group).not.toContainElement(pause);
    expect(pause).toHaveAttribute("data-crystal-playback", "true");
    expect(pause.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(pause.textContent).toBe("");
    fireEvent.click(pause);
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
    fireEvent.click(screen.getByRole("button", { name: "再生" }));
    expect(screen.getByTestId("canvas")).toHaveAttribute("data-active", "true");
  });

  it("provides touch-sized rotation controls and points visitors to planned work", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    expect(
      screen.getByRole("link", { name: "制作したデモを見る" }),
    ).toHaveAttribute("href", "#works");
    expect(screen.getByText("制作したデモ")).toBeVisible();
    const group = screen.getByRole("group", { name: "クリスタル操作" });
    expect(group.closest("[data-crown-panel]")).toContainElement(
      screen.getByRole("button", { name: /クリスタルを回転/ }),
    );
    const upper = within(group).getByRole("button", { name: "上に回転" });
    const lower = within(group).getByRole("button", { name: "下に回転" });
    fireEvent.click(upper);
    expect(canvas.orientation?.current.pitch).toBeLessThan(0);
    fireEvent.click(lower);
    expect(canvas.orientation?.current.pitch).toBeCloseTo(0);
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
  });

  it("keeps auxiliary controls contextual for touch without opening on vertical page scrolls", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const orbit = screen.getByRole("button", { name: /クリスタルを回転/ });
    const panel = orbit.closest("[data-crown-panel]")!;
    const pointer = {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
    };
    expect(panel).toHaveAttribute("data-controls-open", "false");
    expect(
      screen.queryByText(/ドラッグ・タップで回転/),
    ).not.toBeInTheDocument();

    fireEvent.pointerDown(orbit, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(orbit, { ...pointer, clientX: 103, clientY: 180 });
    fireEvent.pointerUp(orbit, { ...pointer, clientX: 103, clientY: 180 });
    expect(panel).toHaveAttribute("data-controls-open", "false");

    fireEvent.pointerDown(orbit, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerCancel(orbit, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(orbit, { ...pointer, clientX: 100, clientY: 100 });
    expect(panel).toHaveAttribute("data-controls-open", "false");

    fireEvent.pointerDown(orbit, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(orbit, { ...pointer, clientX: 102, clientY: 101 });
    expect(panel).toHaveAttribute("data-controls-open", "true");
    expect(orbit).toHaveAttribute("data-orbit-active", "true");

    const reset = screen.getByRole("button", { name: "正面へ" });
    fireEvent.pointerDown(reset, pointer);
    expect(panel).toHaveAttribute("data-controls-open", "true");
    fireEvent.click(reset);
    act(() => reset.focus());
    expect(reset).toHaveFocus();

    fireEvent.pointerDown(
      screen.getByRole("link", { name: "制作したデモを見る" }),
      pointer,
    );
    expect(panel).toHaveAttribute("data-controls-open", "false");
    expect(reset).not.toHaveFocus();
  });

  it("observes the sculpture rather than the section, and stops GPU motion offscreen", async () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let notify: IntersectionObserverCallback | undefined;
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = callback;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const { unmount, container } = render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const art = container.querySelector(".hero-art")!;
    expect(observe).toHaveBeenCalledWith(art);
    expect(art).toHaveAttribute("data-crown-active", "true");
    act(() =>
      notify?.(
        [{ isIntersecting: false } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    );
    expect(art).toHaveAttribute("data-crown-active", "false");
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
    act(() =>
      notify?.(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        {} as IntersectionObserver,
      ),
    );
    expect(art).toHaveAttribute("data-crown-active", "true");
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("keeps complete static content when WebGL is not available", async () => {
    canvas.unavailable = true;
    render(<PortfolioHero />);
    await screen.findByText("静止画表示");
    expect(screen.getByTestId("crown-poster")).toHaveAttribute(
      "src",
      "/art/crown-composition.png",
    );
    expect(
      screen.queryByRole("button", { name: /クリスタルを回転/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "正面へ" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "再生" })).toBeDisabled();
  });

  it("respects motion preferences initially and stops inertial animation on a live preference change", async () => {
    setMatches(REDUCED_MOTION, true);
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    const orbit = screen.getByRole("button", { name: /タップで90度/ });
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
    expect(screen.getByRole("button", { name: "再生" })).toBeDisabled();
    fireEvent.keyDown(orbit, { key: "Enter" });
    expect(orbit).toHaveAttribute("data-orbit-active", "false");

    act(() => setMatches(REDUCED_MOTION, false));
    fireEvent.keyDown(
      screen.getByRole("button", { name: /クリスタルを回転/ }),
      { key: "Enter" },
    );
    expect(orbit).toHaveAttribute("data-orbit-active", "true");
    act(() => setMatches(REDUCED_MOTION, true));
    await waitFor(() =>
      expect(orbit).toHaveAttribute("data-orbit-active", "false"),
    );
    expect(screen.getByTestId("canvas")).toHaveAttribute(
      "data-active",
      "false",
    );
  });

  it("falls back if the canvas loses its context after rendering", async () => {
    render(<PortfolioHero />);
    await screen.findByText("Interactive 3D");
    act(() => canvas.onUnavailable?.());
    await screen.findByText("静止画表示");
    expect(screen.queryByTestId("canvas")).not.toBeInTheDocument();
    expect(screen.getByTestId("crown-poster")).toBeVisible();
  });
});

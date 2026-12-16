import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MascotFigure } from "@/components/assistant/mascot-figure";
import type { MascotCanvasProps } from "@/components/assistant/mascot-canvas";

const canvas = vi.hoisted(() => ({ props: undefined as unknown, broken: false }));
vi.mock("@/components/assistant/mascot-canvas", () => ({
  MascotCanvas: (props: MascotCanvasProps) => {
    canvas.props = props;
    if (canvas.broken) throw new Error("WebGL is unavailable");
    return <i data-testid="canvas" />;
  },
}));

function stubRenderer(name: string) {
  const context = { RENDERER: 1, getExtension: () => null, getParameter: () => name };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
}

const figure = (container: HTMLElement) => container.querySelector("[data-mascot]");
const cue = { mood: "idle" } as const;

describe("mascot figure", () => {
  beforeEach(() => stubRenderer("ANGLE (Apple, ANGLE Metal Renderer: Apple M3)"));

  it("shows the still picture until the live figure has drawn, and again if WebGL is lost", async () => {
    const { container } = render(<MascotFigure cue={cue} still={false} />);
    expect(figure(container)).toHaveAttribute("data-mascot", "still");
    expect(screen.queryByTestId("canvas")).not.toBeInTheDocument();
    await screen.findByTestId("canvas", undefined, { timeout: 3000 });
    const props = canvas.props as MascotCanvasProps;
    act(() => props.onReady());
    expect(figure(container)).toHaveAttribute("data-mascot", "live");
    act(() => props.onUnavailable());
    expect(figure(container)).toHaveAttribute("data-mascot", "still");
    expect(screen.queryByTestId("canvas")).not.toBeInTheDocument();
  });

  it("keeps the still picture when the figure cannot start", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    canvas.broken = true;
    canvas.props = undefined;
    const { container } = render(<MascotFigure cue={cue} still={false} />);
    await waitFor(() => expect(canvas.props).toBeDefined(), { timeout: 3000 });
    expect(figure(container)).toHaveAttribute("data-mascot", "still");
    canvas.broken = false;
  });

  it("never loads the live figure when motion is reduced", async () => {
    render(<MascotFigure cue={cue} still />);
    await new Promise((resolve) => setTimeout(resolve, 1400));
    expect(screen.queryByTestId("canvas")).not.toBeInTheDocument();
  });

  it("never loads the live figure on a CPU renderer", async () => {
    stubRenderer("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))");
    const { container } = render(<MascotFigure cue={cue} still={false} />);
    await new Promise((resolve) => setTimeout(resolve, 1400));
    expect(screen.queryByTestId("canvas")).not.toBeInTheDocument();
    expect(figure(container)).toHaveAttribute("data-mascot", "still");
  });
});

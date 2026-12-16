import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

// Fiber's Canvas places fallback markup inside <canvas> on all browsers.
// The mere mounting of this markup must not disable a working renderer.
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ fallback }: { fallback: ReactNode }) => <canvas data-testid="fiber-canvas">{fallback}</canvas>,
  useFrame: vi.fn(),
  useThree: vi.fn(),
}));

import { CrownCanvas } from "@/components/crown/crown-canvas";

describe("CROWN renderer fallback markup", () => {
  it("does not report a failure merely because the native canvas fallback child mounts", () => {
    const onUnavailable = vi.fn();
    render(<CrownCanvas
      active={false} revision={0}
      motionRef={{ current: { phase: 0, pointerX: 0, pointerY: 0 } }}
      orientation={{ current: { yaw: 0, pitch: 0 } }}
      onReady={() => {}} onUnavailable={onUnavailable}
    />);
    expect(screen.getByTestId("fiber-canvas")).toBeInTheDocument();
    expect(onUnavailable).not.toHaveBeenCalled();
  });
});

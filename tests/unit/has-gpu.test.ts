import { beforeEach, describe, expect, it, vi } from "vitest";

function stubContext(name: string | null) {
  const context = name && { RENDERER: 1, getExtension: () => null, getParameter: () => name };
  return vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
}

describe("GPU check", () => {
  beforeEach(() => vi.resetModules());

  it.each([
    ["ANGLE (Apple, ANGLE Metal Renderer: Apple M3)", true],
    ["Adreno (TM) 740", true],
    ["ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)))", false],
    ["ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)", false],
    ["llvmpipe (LLVM 15.0.7, 256 bits)", false],
    [null, false],
  ])("reads %s as %s", async (name, expected) => {
    stubContext(name);
    const { hasGpu } = await import("@/components/has-gpu");
    expect(hasGpu()).toBe(expected);
  });

  it("asks the browser only once", async () => {
    const getContext = stubContext("Apple GPU");
    const { hasGpu } = await import("@/components/has-gpu");
    hasGpu();
    hasGpu();
    expect(getContext).toHaveBeenCalledTimes(1);
  });
});

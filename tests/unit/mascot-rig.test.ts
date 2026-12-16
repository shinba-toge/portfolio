import { describe, expect, it } from "vitest";
import { createMascot, type Mascot } from "@/components/assistant/mascot-rig";

const FRAME = 1 / 60;

/** Seconds of drawing until the mascot asks for no more frames. */
function secondsUntilRest(mascot: Mascot, limit = 30) {
  let seconds = 0;
  while (mascot.update(FRAME)) {
    seconds += FRAME;
    if (seconds > limit) return Infinity;
  }
  return seconds;
}

describe("mascot movement", () => {
  it("rests after a few seconds and wakes when the visitor moves or scrolls", () => {
    const mascot = createMascot(50);
    expect(secondsUntilRest(mascot)).toBeLessThan(8);
    expect(mascot.update(FRAME)).toBe(false);
    mascot.lookAt(5, -5);
    expect(mascot.update(FRAME)).toBe(true);
    expect(secondsUntilRest(mascot)).toBeLessThan(8);
    mascot.wake();
    expect(mascot.update(FRAME)).toBe(true);
  });

  it("only blinks briefly while resting", () => {
    const mascot = createMascot(50);
    secondsUntilRest(mascot);
    mascot.blink();
    expect(mascot.update(FRAME)).toBe(true);
    expect(secondsUntilRest(mascot)).toBeLessThan(0.3);
  });

  it("keeps thinking until the answer arrives, then celebrates and rests", () => {
    const mascot = createMascot(50);
    mascot.setMood("think");
    expect(secondsUntilRest(mascot)).toBe(Infinity);
    mascot.setMood("happy");
    const rest = secondsUntilRest(mascot);
    expect(rest).toBeGreaterThan(2);
    expect(rest).toBeLessThan(10);
  });

  it("releases its geometry", () => {
    const mascot = createMascot(50);
    let released = 0;
    mascot.root.traverse((object) => {
      if ("geometry" in object) {
        (object.geometry as { addEventListener: (type: string, listener: () => void) => void }).addEventListener("dispose", () => {
          released += 1;
        });
      }
    });
    mascot.dispose();
    expect(released).toBeGreaterThan(10);
  });
});

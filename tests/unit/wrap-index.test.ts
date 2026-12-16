import { describe, expect, it } from "vitest";
import { wrapIndex } from "@/lib/wrap-index";

describe("wrapIndex", () => {
  it.each([
    [0, 3, 0],
    [1, 3, 1],
    [2, 3, 2],
    [3, 3, 0],
    [-1, 3, 2],
    [-4, 3, 2],
    [8, 3, 2],
    [5, 1, 0],
  ])("wraps %i within %i items to %i", (index, count, expected) => {
    expect(wrapIndex(index, count)).toBe(expected);
  });

  it.each([0, -1, 1.5, Infinity, NaN])("rejects an invalid project count %s", (count) => {
    expect(() => wrapIndex(0, count)).toThrow(RangeError);
  });

  it.each([0.5, Infinity, NaN])("rejects a non-integer index %s", (index) => {
    expect(() => wrapIndex(index, 3)).toThrow(RangeError);
  });
});

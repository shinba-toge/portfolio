/** Wrap an integer selection into a non-empty collection. */
export function wrapIndex(index: number, count: number): number {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError("Project count must be a positive integer");
  }

  if (!Number.isInteger(index)) {
    throw new RangeError("Project index must be an integer");
  }

  return ((index % count) + count) % count;
}

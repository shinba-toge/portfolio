import { vi } from "vitest";

type Listener = (event: MediaQueryListEvent) => void;
type Entry = { matches: boolean; listeners: Set<Listener> };
const queries = new Map<string, Entry>();
export const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function getEntry(query: string): Entry {
  const existing = queries.get(query);
  if (existing) return existing;
  const entry = { matches: false, listeners: new Set<Listener>() };
  queries.set(query, entry);
  return entry;
}

export function setMatches(query: string, matches: boolean) {
  const entry = getEntry(query);
  if (entry.matches === matches) return;
  entry.matches = matches;
  const event = { matches, media: query } as MediaQueryListEvent;
  entry.listeners.forEach((listener) => listener(event));
}

export function listenerCount(query: string) {
  return getEntry(query).listeners.size;
}

export function resetMedia() {
  queries.clear();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string): MediaQueryList => {
      const entry = getEntry(query);
      return {
        get matches() { return entry.matches; },
        media: query,
        onchange: null,
        addListener: (listener: Listener) => entry.listeners.add(listener),
        removeListener: (listener: Listener) => entry.listeners.delete(listener),
        addEventListener: (_type: string, listener: Listener) => entry.listeners.add(listener),
        removeEventListener: (_type: string, listener: Listener) => entry.listeners.delete(listener),
        dispatchEvent: () => true,
      } as MediaQueryList;
    }),
  });
}

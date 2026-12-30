/** A local display preference, shared by the room and fights. Render loops
 * read the cached value, never local storage on every frame. */
export type GraphicsMode = "auto" | "performance" | "quality";
const key = "scene-graphics";
let current: GraphicsMode | undefined;
const listeners = new Set<() => void>();

export function graphicsMode(): GraphicsMode {
  if (current) return current;
  if (typeof window === "undefined") return "auto";
  try {
    const saved = localStorage.getItem(key);
    if (saved === "performance" || saved === "quality") return (current = saved);
  } catch {
    // Storage is optional, including in a private browser.
  }
  return (current = "auto");
}

export function setGraphicsMode(mode: GraphicsMode) {
  current = mode;
  try {
    localStorage.setItem(key, mode);
  } catch {
    // Keep the choice for this visit.
  }
  for (const listener of listeners) listener();
}

export function watchGraphics(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** A landscape phone still has the same graphics budget after rotation. */
export function smallScreen({ width, height }: { width: number; height: number }) {
  return width < 768 || (height < 768 && width <= 1024);
}

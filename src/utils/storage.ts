/**
 * The page's `localStorage` or `sessionStorage`, or `null` where it is
 * unavailable. Safari's private mode throws on *reaching* it, not only on
 * writing to it, and the node tests have no `window`, so even the lookup is
 * guarded.
 */
export function webStorage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

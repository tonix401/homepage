/**
 * The desktop's global keys, like a tiling compositor's: Ctrl+Enter opens a
 * terminal, Ctrl+Q closes the focused window, Ctrl+Space toggles the
 * launcher. Alt does the same for each, for a browser or input method that
 * keeps the Ctrl one. Pure, so the rule can be tested without a browser.
 */

export type Shortcut = "kitty" | "close" | "launcher";

/** The parts of a `KeyboardEvent` the rule reads. */
export interface KeyInput {
  key: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  repeat: boolean;
  isComposing: boolean;
}

const KEYS = new Map<string, Shortcut>([
  ["Enter", "kitty"],
  ["q", "close"],
  [" ", "launcher"],
]);

/**
 * What a key press asks of the desktop, or `null`. Ctrl or Alt, one of the
 * two and nothing else: with Shift or Meta, or both, it belongs to the
 * browser or an app. A held key does not fire
 * again, so Ctrl+Q cannot close every window in a row, and an IME's
 * composition keeps its own Ctrl+Space.
 */
export function shortcutFor(event: KeyInput): Shortcut | null {
  if (event.ctrlKey === event.altKey || event.shiftKey || event.metaKey) return null;
  if (event.repeat || event.isComposing) return null;
  return KEYS.get(event.key.length === 1 ? event.key.toLowerCase() : event.key) ?? null;
}

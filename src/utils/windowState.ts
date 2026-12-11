/**
 * State that belongs to a window rather than to the component showing it.
 *
 * A window's component is thrown away whenever its workspace goes off screen
 * (`ArchStage` keys the strip by workspace), so anything it keeps in
 * `useState` is gone when you come back. `useWindowState` is `useState` whose
 * value lives here instead, under the window's id: the next mount finds it
 * where it was left. It lasts until the window closes, and no longer than the
 * tab: nothing is stored, so a reload starts every window over.
 *
 * The setters outlive the component. A command still running when its window
 * leaves the screen goes on writing its result here, and it is there when the
 * window returns. Work that must not outlive the window itself registers with
 * `onWindowClosed`.
 *
 * `App` calls `forgetWindowsExcept` whenever the set of windows changes, which
 * is how a closed window's state, however it was closed, is dropped.
 */

import { useCallback, useSyncExternalStore } from "react";

export type Setter<T> = (value: T | ((previous: T) => T)) => void;

export interface Slot<T> {
  value: T;
  set: Setter<T>;
  listeners: Set<() => void>;
}

const windows = new Map<string, Map<string, Slot<unknown>>>();
const closers = new Map<string, Set<() => void>>();

/**
 * The window's slot for `key`, made on first use with what `init` returns:
 * the core the hooks below wrap, and what a test can use without React.
 */
export function windowSlot<T>(windowId: string, key: string, init: () => T): Slot<T> {
  let slots = windows.get(windowId);
  if (!slots) windows.set(windowId, (slots = new Map()));
  const found = slots.get(key);
  if (found) return found as Slot<T>;
  const slot: Slot<T> = {
    value: init(),
    listeners: new Set(),
    set: (next) => {
      const value = typeof next === "function" ? (next as (previous: T) => T)(slot.value) : next;
      if (Object.is(value, slot.value)) return;
      slot.value = value;
      for (const listener of slot.listeners) listener();
    },
  };
  slots.set(key, slot as unknown as Slot<unknown>);
  return slot;
}

/** Runs `fn` when the window closes, unless the returned function is called first. */
export function onWindowClosed(windowId: string, fn: () => void): () => void {
  let set = closers.get(windowId);
  if (!set) closers.set(windowId, (set = new Set()));
  set.add(fn);
  return () => {
    set.delete(fn);
    if (set.size === 0 && closers.get(windowId) === set) closers.delete(windowId);
  };
}

/**
 * Drops the state of every window not in `live`, after running what it
 * registered with `onWindowClosed`. A setter a closed window's command still
 * holds writes to a slot nobody reads any more, so nothing comes back.
 */
export function forgetWindowsExcept(live: Iterable<string>): void {
  const keep = new Set(live);
  for (const id of [...windows.keys(), ...closers.keys()]) {
    if (keep.has(id)) continue;
    const pending = closers.get(id);
    closers.delete(id);
    windows.delete(id);
    for (const fn of pending ?? []) fn();
  }
}

/**
 * `useState` for a window's own state. `init` runs once per window, not per
 * mount, so it is where a first-time greeting belongs.
 */
export function useWindowState<T>(windowId: string, key: string, init: () => T): [T, Setter<T>] {
  const slot = windowSlot(windowId, key, init);
  const subscribe = useCallback(
    (listener: () => void) => {
      slot.listeners.add(listener);
      return () => void slot.listeners.delete(listener);
    },
    [slot],
  );
  const value = useSyncExternalStore(subscribe, () => slot.value);
  return [value, slot.set];
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./App.css";
import { ArchDesktop } from "./components/ArchDesktop";
import { ArchStage } from "./components/ArchStage";
import { APPS } from "./apps/registry";
import { windowIcon } from "./apps/icons";
import { DEFAULT_APP, type AppId } from "./apps/ids";
import { type WindowHandle } from "./apps/types";
import {
  closeWindow,
  defaultDesktop,
  focusWindow,
  focusedWindow,
  openWindow,
  setArg,
  setFullscreen,
  setLanguage,
  switchWorkspace,
  windowsOf,
  type Desktop,
  type WindowId,
  type WindowRecord,
  type WorkspaceLanguage,
} from "./utils/desktop";
import { loadDesktop, saveDesktop } from "./utils/session";
import { shortcutFor } from "./utils/shortcuts";
import { forgetWindowsExcept } from "./utils/windowState";
import { decodeDesktop, encodeDesktop, historyMode } from "./utils/urlState";
import { genieInto, snapshotWindow, type WindowSnapshot } from "./utils/genie";
import {
  animateThemeChanges,
  applyTheme,
  loadTheme,
  registerThemeProperties,
  resolveDefaultTheme,
  saveTheme,
} from "./themes/theme";
import { loadSubject, saveSubject } from "./themes/subjects";
import { defaultFile, defaultTheme } from "virtual:open-folder-config";
import { awardsPage, see, unlock } from "./utils/awardStore";
import { isNight, shownPages } from "./utils/awards";
import { parseArg } from "./utils/shell";
import { getTree, subscribe as subscribeTree } from "./utils/fileStore";
import { flattenFiles } from "./utils/search";

// Before the first render, so the first theme is applied to registered colours.
registerThemeProperties();

/**
 * Runs every restored payload past its app. `session.ts` deliberately knows
 * nothing about the file tree, so this is where a window pointing at a file
 * that has left it degrades to that app's default instead of coming back blank.
 */
function normalize(desktop: Desktop): Desktop {
  const windows: Record<WindowId, WindowRecord> = {};
  for (const [id, window] of Object.entries(desktop.windows)) {
    const arg = APPS[window.app].normalizeArg(window.arg);
    windows[id] = arg === window.arg ? window : { ...window, arg };
  }
  return { ...desktop, windows };
}

/**
 * What the desktop on screen earns: its pages, apps and kitty programs, and
 * Too many windows when a window opened and pushed another out — `openWindow`
 * is the only change that adds a window and drops one in the same step.
 */
function earnFromDesktop(before: Desktop, after: Desktop) {
  const windows = Object.values(after.windows);
  see("pages", ...shownPages(windows, defaultFile));
  see("apps", ...windows.map((w) => w.app));
  see(
    "commands",
    ...windows.flatMap((w) => (w.app === "kitty" ? (parseArg(w.arg)?.program ?? []) : [])),
  );
  const added = windows.some((w) => !before.windows[w.id]);
  const dropped = Object.keys(before.windows).some((id) => !after.windows[id]);
  if (added && dropped) unlock("window-cap");
}

/**
 * The desktop a link names, else this tab's as it was left, else a fresh one
 * on a first visit.
 */
function initialDesktop(): Desktop {
  const stored = decodeDesktop(window.location.hash) ?? loadDesktop();
  return stored ? normalize(stored) : defaultDesktop();
}

function App() {
  const [desktop, setDesktop] = useState(initialDesktop);
  const [theme, setTheme] = useState(() => loadTheme(undefined, resolveDefaultTheme(defaultTheme)));
  const [subject, setSubject] = useState(loadSubject);

  // A layout effect, so the first paint is already in the stored theme rather
  // than flashing the default one first.
  useLayoutEffect(() => {
    applyTheme(theme);
    saveTheme(theme);
    see("themes", theme);
  }, [theme]);

  useEffect(() => {
    saveSubject(subject);
    see("wallpapers", subject);
  }, [subject]);

  useEffect(() => see("languages", desktop.language), [desktop.language]);

  useEffect(() => {
    if (isNight(new Date())) unlock("night-owl");
  }, []);

  // Gift: a file of the visitor's own, from curl or a drop, in any app.
  useEffect(() => {
    const check = () => {
      if (flattenFiles(getTree()).some((f) => f.added)) unlock("upload");
    };
    check();
    return subscribeTree(check);
  }, []);

  // Only once the first theme is on screen: turned on any earlier, the page
  // would fade in from the registered defaults on every load. Two frames, so
  // the first one has certainly been styled and painted in the stored theme.
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => animateThemeChanges());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const windows = useMemo(() => windowsOf(desktop), [desktop]);
  /** For the strip `ArchStage` keeps on screen while it slides away. */
  const windowsOfWorkspace = useCallback(
    (workspace: number) => windowsOf(desktop, workspace),
    [desktop],
  );
  const focused = focusedWindow(desktop);

  // The desktop is mirrored on every change, to `sessionStorage` for a reload
  // and to the URL's hash for a link and for Back. A few hundred bytes,
  // nothing to debounce. Layout changes and a window showing something else
  // add a history entry; moving focus only rewrites the current one
  // (`historyMode`), and so does a desktop the popstate handler just restored.
  const shown = useRef(desktop);
  const fromHistory = useRef(false);
  useEffect(() => {
    saveDesktop(desktop);
    const hash = `#${encodeDesktop(desktop)}`;
    const mode = fromHistory.current ? "replace" : historyMode(shown.current, desktop);
    if (!fromHistory.current) earnFromDesktop(shown.current, desktop);
    fromHistory.current = false;
    shown.current = desktop;
    if (window.location.hash === hash) return;
    const url = window.location.pathname + window.location.search + hash;
    if (mode === "push") window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }, [desktop]);

  // Back and Forward: the entry's hash is a desktop. Any other hash (an
  // in-page anchor) names none and is left alone.
  useEffect(() => {
    const onPopState = () => {
      const restored = decodeDesktop(window.location.hash);
      if (!restored) return;
      const next = normalize(restored);
      if (encodeDesktop(next) === encodeDesktop(shown.current)) return;
      fromHistory.current = true;
      setDesktop(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleWorkspaceChange = useCallback((workspace: number) => {
    setDesktop((current) => switchWorkspace(current, workspace));
  }, []);

  const handleLanguageChange = useCallback((language: WorkspaceLanguage) => {
    setDesktop((current) => setLanguage(current, language));
  }, []);

  const handleLaunch = useCallback((app: AppId, arg: string | null) => {
    setDesktop((current) => openWindow(current, { app, arg }));
  }, []);

  /**
   * The bar's Arch mark: Codium, maximized, on its default page.
   *
   * The one place that opens maximized. `openWindow` deliberately leaves the
   * strip tiled, so the flag is set after it rather than by it — the rule
   * stands, this is the single exception, and the editor carries its own
   * restore button so the bar is one click away again.
   */
  const handleHome = useCallback(() => {
    setDesktop((current) => {
      const window = focusedWindow(current);
      // Reuse a focused editor rather than stacking up windows. `setArg`
      // returns the same object when the payload already matches, so a second
      // press changes nothing but the fullscreen flag.
      const next =
        window?.app === DEFAULT_APP
          ? setArg(current, window.id, null)
          : openWindow(current, { app: DEFAULT_APP, arg: null });
      return setFullscreen(next, true);
    });
  }, []);

  /** An award toast: the Awards page, in the focused editor or a new one. */
  const handleOpenAwards = useCallback(() => {
    const page = awardsPage();
    if (!page) return;
    setDesktop((current) => {
      const window = focusedWindow(current);
      return window?.app === DEFAULT_APP
        ? setArg(current, window.id, page)
        : openWindow(current, { app: DEFAULT_APP, arg: page });
    });
  }, []);

  /**
   * The window a close has just removed, for the genie into the launcher.
   * Taken before the close, while it is still laid out, and flown once the
   * commit has detached it — in a layout effect, so no frame goes by without it.
   */
  const closing = useRef<WindowSnapshot | null>(null);
  useLayoutEffect(() => {
    const snapshot = closing.current;
    if (!snapshot) return;
    closing.current = null;
    genieInto(snapshot, document.querySelector("[data-launcher]"));
  });

  const handleFocus = useCallback((id: WindowId) => {
    setDesktop((current) => focusWindow(current, id));
  }, []);

  /**
   * One handle per window, rebuilt only when the desktop changes, so an app
   * can keep it in a dependency list without re-running on every render. Each
   * closes over its own id, so a button always acts on the window it is in —
   * never on whichever one happens to have focus.
   *
   * Every window the desktop holds, not just the ones on screen: during a
   * workspace switch `ArchStage` keeps the outgoing workspace rendered while it
   * slides away, and without a handle each of those would go as an empty box.
   */
  const handles = useMemo(
    () =>
      new Map(
        Object.values(desktop.windows).map((window): [WindowId, WindowHandle] => [
          window.id,
          {
            id: window.id,
            setArg: (arg) =>
              setDesktop((current) => setArg(focusWindow(current, window.id), window.id, arg)),
            close: () => {
              const node = document.querySelector<HTMLElement>(
                `[data-window-id="${window.id}"]`,
              );
              closing.current = node ? snapshotWindow(node) : null;
              see("closed", window.app);
              setDesktop((current) => closeWindow(current, window.id));
            },
            toggleFullscreen: () =>
              setDesktop((current) =>
                setFullscreen(focusWindow(current, window.id), !current.fullscreen),
              ),
            focus: () => handleFocus(window.id),
            open: (app, arg = null) => setDesktop((current) => openWindow(current, { app, arg })),
          },
        ]),
      ),
    [desktop.windows, handleFocus],
  );

  // A window's own state (`utils/windowState.ts`) goes with the window, however
  // it was closed: the button, a shortcut, `exit`, or Back to an earlier desktop.
  useEffect(() => forgetWindowsExcept(Object.keys(desktop.windows)), [desktop.windows]);

  // Ctrl+Enter opens kitty and Ctrl+Q closes the focused window; Ctrl+Space
  // belongs to the launcher, which `ArchDesktop` owns.
  const focusedId = focused?.id ?? null;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const shortcut = shortcutFor(event);
      if (shortcut === "kitty") handleLaunch("kitty", null);
      else if (shortcut === "close" && focusedId) handles.get(focusedId)?.close();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleLaunch, handles, focusedId]);

  const renderWindow = useCallback(
    (window: WindowRecord) => {
      const handle = handles.get(window.id);
      if (!handle) return null;
      return APPS[window.app].render({
        arg: window.arg,
        focused: window.id === focused?.id,
        maximized: desktop.fullscreen,
        handle,
        desktop,
      });
    },
    [handles, focused?.id, desktop],
  );

  /** What each workspace holds, as the icons in its Waybar pill. */
  const workspaceIcons = useMemo(
    () =>
      new Map(
        Object.entries(desktop.workspaces).map(([workspace, record]) => [
          Number(workspace),
          record.windows
            .map((id) => desktop.windows[id])
            .filter((window) => window !== undefined)
            .map((window) => windowIcon(window.app, window.arg)),
        ]),
      ),
    [desktop],
  );

  // A maximized window covers the bar, which is why every app has to carry a
  // restore button of its own. It is the same tree as the tiled desktop, with
  // the focused column stretched over the viewport by CSS, so toggling it does
  // not remount the window (an iframe would reload).
  return (
    <ArchDesktop
      workspace={desktop.workspace}
      language={desktop.language}
      theme={theme}
      onThemeChange={setTheme}
      subject={subject}
      onSubjectChange={setSubject}
      workspaceIcons={workspaceIcons}
      onWorkspaceChange={handleWorkspaceChange}
      onLanguageChange={handleLanguageChange}
      onLaunch={handleLaunch}
      onHome={handleHome}
      onOpenAwards={handleOpenAwards}
      focusedIcon={focused ? windowIcon(focused.app, focused.arg) : null}
      focusedTitle={focused ? APPS[focused.app].title(focused.arg) : null}
      empty={windows.length === 0}
      fullscreen={desktop.fullscreen && !!focused}
    >
      <ArchStage
        workspace={desktop.workspace}
        windows={windows}
        focusedId={focused?.id ?? null}
        onFocus={handleFocus}
        renderWindow={renderWindow}
        windowsOfWorkspace={windowsOfWorkspace}
      />
    </ArchDesktop>
  );
}

export default App;

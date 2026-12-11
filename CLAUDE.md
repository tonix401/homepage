# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

Every dependency in `package.json` is pinned to an exact version, and
`.npmrc` sets `save-exact`, so `npm install <pkg>` pins new ones too. Upgrade
deliberately, one package at a time, rather than widening a range.

```bash
npm run dev        # start Vite dev server
npm run build      # tsc type-check + Vite production build
npm run lint       # ESLint
npm run preview    # serve the production build locally
npm run tree       # print the open folder as the app receives it; -- --json for the exact JSON
npm run links      # links per page: internal and not found by default; -- -a all, -e external, -c color, -h help
                   # flags go after `--` (npm takes `--color`, `-a`, `-h` for itself), or run ./scripts/show-links.ts -c directly
                   # on a simple terminal (TERM=dumb, no UTF-8, a pipe) the scripts print plain ASCII, no links or colour: scripts/terminal.ts
npm run check:links # every link: internal ones as the build checks them, external ones fetched (404/410 fail); -- -i internal only
npm test           # Vitest (single run); npm run test:watch to watch
npm run test:smoke # the built site in headless Chromium: every launcher app opens, nothing throws (~15 s; CI runs it before deploying)
npm run coverage   # line coverage of every src/ and scripts/ file, tested or not; per file in coverage/index.html
npm run test:mutation # Stryker: mutates src/**/*.ts and reruns the tests (~4 min); report in reports/mutation/index.html
                   # one file while writing its tests: npm run test:mutation -- --mutate src/utils/files.ts
```

Mutation testing shows what the tests miss: each surviving mutant is a change to
the code no test notices. Many survivors are equivalent (a guard that a later
step such as `repairDesktop` also covers), so read them rather than chase a
score. `vitest.stryker.config.ts` leaves out `seo.integration.test.ts`: it
builds with Vite's own copy of the modules, which the mutants never reach, so
`seo.ts` and `rss.ts` score lower there than they are actually tested.

The unit tests run in Node with no DOM, so components are only exercised by
`scripts/smoke.test.ts`. It builds the site, serves it with `vite preview` and
drives Chromium through `scripts/chromium.ts` (the same DevTools-protocol helper
`generate-og-image.ts` uses; `CHROMIUM` picks the binary, and CI uses the
runner's Google Chrome with `--no-sandbox`). It fails on any uncaught exception,
`console.error` or failed load. `npm test` leaves it out for speed, so run it
after touching a component. `fileStore.ts` is tested against `fake-indexeddb`;
each test re-imports the module for a fresh store, as a page load would.

## Architecture

This is a React + Vite app that renders a read-only VSCode-like file viewer in the browser.

### Data pipeline

Files placed in `open_folder/` (`folderPath` in `vscode_website.config.ts`; the plugin's default is `src/open_folder/`) are read **at build/dev-server time** by a custom Vite plugin (`src/services/FilesConverterService.ts`) and exposed as the virtual module `virtual:open-folder-files`. The module exports a `TreeNode[]` — a recursive tree of `FileNode` (leaf with content) and `FolderNode` (directory with children). Subdirectories are supported and rendered as collapsible folders.

The virtual module type is declared in `src/vite-env.d.ts`. The canonical types live in `src/services/types.ts`.

**No app imports the virtual module.** They read the tree from `src/utils/fileStore.ts` — `useTree()` in a component, `getTree()` in `normalizeArg`, `title` or a shell command — which is the built tree plus what a visitor added in this tab: files from kitty's `curl` or dropped on kitty or jīzǐ, folders from `mkdir`, and what `cp` and `mv` made of them (`mergeTree` in `fileManager.ts` puts added folders, then added files, after each folder's own entries). So an addition shows up in every app at once.
- **What may be added** is decided by its bytes (`src/utils/fileFilter.ts`): an image by its magic number (PNG, JPEG, GIF, WebP, AVIF, or SVG markup), or UTF-8 text without a NUL, typed by its extension. HTML is refused, so a stranger's page never renders as one of the site's; added markdown renders without raw HTML (`FileNode.added`). Ten MB a file, fifty a tab.
- **Where:** into a folder that exists, over nothing or over another added file (`writeError` in `fileManager.ts`). The site's own files and folders are root's, and its folders sticky (`drwxrwxrwt`, as `/tmp` is), so `ls` shows them that way: anything may be added into them, `cp` may copy them (as added text files), but `mv` and `rm` work only on added ones. The errors are Linux's: `Operation not permitted` for removing or renaming root's entry (the sticky bit), `Permission denied` for writing over root's file or removing `~`. Real Linux would let Tom remove root's files sitting directly in `~` (his own folder); here they are refused like the rest.
- **How long:** as long as the desktop. The bytes go to IndexedDB under a tab id kept in `sessionStorage`, so a reload keeps them and a new tab starts without them; tabs unseen for a week are pruned. `main.tsx` waits for `loadAddedFiles` (a second at most) before the first render, so `normalizeArg` sees them.
- **Images** are `FileType` `"image"`, with `content` empty and the picture at `src`: a blob URL, or, for a hotlinked image, the remote URL. `FileView` shows one in every app; they are drawn with `referrerPolicy="no-referrer"`.
- **A dropped file nobody takes** would make the browser open it in place of the site; `guardFileDrops` (`src/utils/drop.ts`) refuses those. It skips a drag a window already took (`defaultPrevented`): it runs after React's handlers, and its `dropEffect = "none"` over theirs stops the `drop` event firing at all. Test drops with CDP's `Input.dispatchDragEvent`; a synthetic `drop` event skips that check.

### Component layout

```
App
├── ArchDesktop            — wallpaper + desktop chrome
│   ├── Waybar             — the bar: modules, workspace pills, launcher button
│   ├── ArchStrip          — the scrolling row of windows
│   │   └── .arch-column   — one window: APPS[app].render(…)
│   └── Launcher           — the app launcher, a context menu in a <dialog>
│       └── PickerMenu     — its Themes / Wallpapers submenus, each choice with an icon
└── (maximized)            — the same tree: `ArchDesktop` gets `fullscreen`, and CSS lifts the focused column over the viewport (no remount, so an iframe does not reload)

EditorApp                  — the VSCode window, one instance per column
├── Header                 — title bar (menu, quick open, window buttons)
├── ActivityBar
├── Sidebar
│   ├── Explorer           — recursive file tree with collapsible folders
│   ├── SearchPanel        — VSCode's Search view: find in every file's contents
│   ├── SourceControl      — every commit of the site's own repo, as VSCode's graph
│   ├── RunAndDebug        — starts Eruda, a DevTools docked on the right of the page
│   └── CustomPanel        — any other activity's markdown
├── Content                — tab bar + breadcrumb + FileView
└── Footer                 — status bar (file type, line count, encoding)

BrowserApp                 — the browser window, one instance per column
├── tab strip / toolbar
├── BookmarkBar            — the open folder as folders, plus `menuItems`
└── FileView               — the same body renderer the editor uses

KittyApp                   — kitty: a shell over the open folder; `help` lists its commands
├── top line               — no title: the window buttons, and `>_` while a program runs
├── scrollback + prompt    — each command with its output, then a real <input>
│   ├── Fastfetch          — fastfetch: the visitor's own browser, Tom's layout, as text
│   └── Donut              — donut: a spinning ASCII torus that turns while on screen
└── a full-screen program  — in place of the scrollback, until `q`:
    ├── JiziScreen         — jīzǐ, a yazi-style file manager: parent | current | preview
    └── BtopScreen         — btop: the desktop's window model as a process tree

ImvApp                     — imv: one image on black, the others in its folder a key away

NotesApp                   — Obsidian: the open folder as a vault
├── ribbon                 — files and graph view toggles
├── file tree              — notes without `.md`, folders with indent guides
└── reading view / GraphView — the note, or every note and folder linked

KdenliveApp                — Kdenlive: the open folder as a video project you read
├── ProjectBin             — folders and clips, each with its reading time
├── Project Monitor        — the file under the playhead, in a 16:9 frame
└── Timeline               — a track per folder, the clips end to end, the playhead
```

`App.tsx` owns one `Desktop` object and nothing else: it is the window
manager. **Everything about one window lives in that window's app component** — the active panel, the explorer's open folders,
the quick-open query, the browser's back/forward trail — so two editors side by
side are genuinely two editors. Everything is passed down as props; there is no
context, router library or global store.

`src/components/FileView.tsx` renders a file's body (highlighted source,
markdown, or the sandboxed HTML preview) with no editor chrome around it, which
is what lets the browser show the same page the editor does. `Content.tsx` is
the chrome — tab bar, preview/code toggle, breadcrumb — wrapped around it.

The sidebar collapses the way VSCode's does: clicking the active panel's
icon, Ctrl+B in the focused window, or the layout button in `Header` beside
the window buttons. `sidebarOpen` is the editor window's own state, and a
collapsed `Sidebar` is `hidden` rather than unmounted, so the explorer keeps
its expanded folders.

An activity in the config either shows markdown (`text`/`textFile`) or names
one of the app's own panels with `panel`. There are three.

`"search"` is `SearchPanel`, VSCode's Search view (see Search below).

`"run-and-debug"` is `RunAndDebug`, whose button starts Eruda — a DevTools the
page draws itself, since nothing a page can call opens the browser's own.
`src/utils/debugger.ts` imports it on the first click, so its half a megabyte
is a chunk of its own and never in the main bundle. There is one per page (it
hooks the page's console and network), so its status lives in that module and
every editor's panel reads it with `useSyncExternalStore`.

Eruda only docks at the bottom, so it runs in its `inline` mode inside a dock
of our own down the right edge, created outside React under `<body>`. It opens
on the Elements tab. The dock narrows `#root` by `--debugger-width` (a third of
the screen, then whatever its left edge is dragged to) rather than covering the
page, like docked DevTools; below 700px it covers the page instead. Three
things inline mode does that are easy to trip over:

- It sets `all: initial` on the container it is given, so Eruda gets a bare
  element inside `.debugger-dock-body`, never a styled one.
- It has no close button or resizer, so the dock brings its own.
- `eruda.hide()` is a no-op, so hiding the dock hides the Elements tool by
  hand, or a highlight it drew stays over the page.

Eruda itself highlights the *selected* element whenever the Elements detail
pane shows, which in a dock 680px or wider is always — and the selection
starts on `<body>`, so the whole page sat under a blue overlay.
`highlightOnHoverOnly` swaps the pane's private `_highlight` (and the box
model's listener, which holds the same function) so only hovering a part of
the box-model diagram highlights, as in Chrome. Those are Eruda 3.4 internals,
guarded: if they move, Eruda simply keeps its own behaviour. That is why `eruda`
is pinned exactly — check the overlay by hand before bumping it.

The dock's close button stops the debugger, exactly as Stop Debugging does:
`destroy`, and the dock removed. Only the panel's Hide Debugger puts it away
and keeps it running, console history and all.

`"source-control"` is `SourceControl`, which lists every commit from
`virtual:git-log`, which `gitLogPlugin` (`src/services/gitLog.ts`) reads with
`git log` at build time. Each row links to its commit on GitHub, in a new
tab; the address comes from the `origin` remote (`repoWebUrl`), so a fork
links to its own repository and a checkout with no GitHub remote gets plain
rows. The message, hash, author and age are in each row's tooltip, and the
first carries the branch. The dev server polls the
reflog, since Vite does not watch `.git`, and reloads on a commit. Import only
*types* from `gitLog.ts` in components, with `import type`: it imports
`node:child_process`, and under `verbatimModuleSyntax` a plain
`import { type … }` still loads the module in the browser bundle.

`"public-folder"` is `PublicFolder`, a tree of `public/` (folders closed,
folders first) from `virtual:public-folder`, which `publicFolderPlugin`
(`src/services/publicFolder.ts`) reads at build time. Each file links to its
URL in a new tab. The dev server reloads when `public/` gains or loses a file.

`FileView` keys a markdown note's content by the file's path, so switching
files rebuilds it. A reused `<video>` would take the next note's poster but
keep playing the last note's source, since media elements only read their
`<source>` children when they are created.

`Explorer` manages its own `openFolders: Set<string>` state (folder paths as keys). Clicking a folder toggles it; clicking a file calls `onSelect`.

Which folders start expanded is decided at build time and carried on each
`FolderNode` as `defaultOpen`. Folders are open by default; the
`collapsedFolders` option lists paths (as the explorer shows them, so without
sort prefixes — `"work experience"`, `"projects/demos"`) that start closed
instead. A `co#`/`ex#` prefix on the folder name is more specific and overrides
the option. Selecting a file still expands its ancestors.

`reversedFolders` takes the same kind of paths and lists those folders'
entries in reverse, highest sort prefix first (`"blog"` and `"projects"`
here), so a new post takes the next number and still comes out on top. Only
that folder's own entries flip; its subfolders keep the normal order.

Which file a window opens on when it has none is the `defaultFile` option,
exported from `virtual:open-folder-config` (`"README.md"` here). It picks the
page, not the order: the README sorts last in the tree with `99#` and still
opens first. Unset, or naming a file that isn't there (the build warns), it
is the first file in the tree. `findDefaultFile` in `src/utils/files.ts` takes
the path as an argument, so it and `pageName` stay pure.

**Broken links fail the build.** The plugin checks every path the config names
(`defaultFile`, a menu item's `file`, `collapsedFolders`, `reversedFolders`) and every link inside
the pages, and a miss is an error, not a warning. `findBrokenLinks`
(`src/services/linkCheck.ts`, pure) resolves each `href` in `.md` and `.html`
files and each markdown `[text](path)` link exactly as the viewer does on click
(`resolvePath` against the file it is in, then an exact match), so a link it
reports is one that would show the not-found page. A link is relative to its own
file: from `skills/software.md` the projects are `../projects/…`. Another site,
`mailto:`, `#` anchors, absolute paths, images and anything in code are not
checked. Plugin code imports with `.ts` extensions (Vite's native config
loader), including the shared `utils/files.ts` it pulls in.

**External links are checked by `npm run check:links`** (`scripts/check-links.ts`),
not by the build: it fetches every http(s) link in the pages and the homelab
diagram's `repo:` links. A 404 or 410, confirmed by a second try, fails it; a
timeout, 403, 429 or 5xx only warns, since that is usually the site having a bad
day. The Links workflow (`.github/workflows/links.yml`) runs it on every push and
pull request and every Monday, because other sites break without a commit here.
The deploy workflow runs lint, the tests and then this check before it builds,
so a lint error, a failing test or a dead link stops the deploy.
When a repo goes private or away, drop the link and keep the name rather than
pointing at a fork that isn't the one meant.

### Desktop state

**The desktop is in the URL's hash.** `/#<base64url>` carries the desktop as a
positional array (`src/utils/urlState.ts`: `encodeDesktop`, `decodeDesktop`,
`historyMode`): `[1, language, fullscreen, workspace, [[n, focusIndex,
[[id, app, arg], …]], …]]`, a third of the stored JSON. The first element is the
format's version, bumped when the array changes; the window ids stay, so Back
keeps unchanged windows the same windows. A link opens the layout it was copied from
and Back and Forward walk through the layout. The whole desktop is one object in
`src/utils/desktop.ts`, mirrored to `sessionStorage` by `src/utils/session.ts`
and to the hash by `App`; on load the hash wins, then `sessionStorage`, then
`defaultDesktop()`. Nothing else is in it (the colour theme is a preference
rather than layout and lives in `localStorage` — see Themes; a kitty window's
folder and scrollback, and files the visitor added, are not either):

```ts
interface Desktop {
  workspace: number;                          // the one on screen, 1-based
  language: WorkspaceLanguage;                // which numerals the bar shows
  fullscreen: boolean;                        // is the focused window maximized
  workspaces: Record<number, WorkspaceRecord>; // { windows: WindowId[], focus }
  windows: Record<WindowId, WindowRecord>;     // { id, app, arg }
}
```

Windows are stored once, in `windows`, and each workspace holds an ordered list
of their ids. That is what makes identity primary: a window is created when it
opens and lives until it closes, rather than being rebuilt whenever something
about its container changes.

`focus` is a property of the **workspace**, not of the desktop. There is one
focused window at a time — `focusedId(desktop)` derives it — but storing it
globally would leave it naming an off-screen window the moment you switch
workspaces, and switching back would have to guess. `fullscreen` *is* global,
so maximizing follows you across workspaces; rendering guards on
`fullscreen && focusedWindow`, so an empty workspace falls back to the desktop.

A `WindowId` is `editor-a3f9c1`: the app's own id, then six random hex digits.
**The prefix is decoration for a human reading storage and nothing parses it**
— `app` is a field of its own, so the two can never disagree, and renaming an
app does not invalidate every stored window. It is random rather than a counter
because ids now outlive the page: a counter would restart at 1 on reload and
hand a fresh window the id of a restored one.

Splitting windows out of their workspace makes three things breakable that a
plain array made unrepresentable:

- every id in a workspace's list has a record in `windows`
- every record in `windows` is listed by exactly one workspace
- `focus` is `null`, or an id in that workspace's own list

The reducers maintain all three by construction, so `repairDesktop` runs at the
one place they can arrive broken: a stored session, which may be hand-edited,
half-written, or left by an older build. It repairs rather than rejects — one
dangling id should cost you that window, not your whole desktop.

`session.ts` validates *shapes* (is this JSON a desktop at all) and hands the
result to `repairDesktop` for consistency. It stays `sessionStorage` on
purpose: per tab, so two tabs are two independent desktops that cannot clobber
each other's writes, and a layout does not outlive the visit that built it. A
first visit, or a session from an older shape, gets `defaultDesktop()` — one
editor on the default file, tiled on workspace 1. Bump `SESSION_KEY` when the shape changes.

**History.** `App`'s effect on `desktop` pushes an entry when `historyMode`
says so — a window opened, closed or moved, a workspace, language or fullscreen
change, or a window showing something else (a file opened) — and replaces the
current one otherwise, so moving focus does not make Back retrace every click.
The `popstate` handler decodes the entry's hash, runs it through `normalize` and
sets the desktop; it ignores a hash that names no desktop (an in-page anchor), and
the effect then rewrites rather than pushes. A link with another `VERSION`, or a
broken one, decodes to `null` and falls back to `sessionStorage`. A link names
files by path, so one naming a file the viewer's tab lacks (an added one)
degrades through `normalizeArg`.

Stale payloads are not `session.ts`'s problem: it must not import the file
tree, so `App` maps every restored window through `AppDefinition.normalizeArg`,
and a file that has left the tree degrades rather than leaving a blank window.

Workspaces are 1-based, matching the numbers the Waybar shows
(`WORKSPACE_COUNT` there and the glyph sets in `Waybar.tsx` must agree).
`language` picks which numerals those are — `WORKSPACE_LANGUAGES` in
`desktop.ts` names them and `WS_LANGUAGES` in `Waybar.tsx` supplies a glyph set
per name, so adding one means touching both. It is a property of the bar rather
than of a workspace, so the segment that cycles it changes nothing else.

Keeping the document at `/` is load-bearing for content: files in
`open_folder/` write their asset URLs relative to the site root
(`jobs/eschbach/logo.jpg` → `public/jobs/eschbach/logo.jpg`), which only holds while the
document URL is the root — and now it always is. `index.html` still sets
`<base href="%BASE_URL%">` and `vite.config.ts` still copies `index.html` to
`dist/404.html`; neither is needed to reach a route, both keep a mistyped or
stale deep path (`/resume`) rendering the app rather than the GitHub Pages
error page.

Configured `menuItems` are **not links**. A `file` item is a button that calls
`setArg` on the window its menu belongs to, so it changes that window and loads
no page; only a `url` item is a real anchor, and it opens a tab. Links *between*
files in `open_folder/` are relative to the linking file (`projects/Arch
Desktop.md` from the root README) and are followed the same way.

Each workspace holds a strip of windows, so switching away and back restores
what was there; closing the last window on a workspace leaves the bare desktop.
There is no minimize: nothing on this desktop holds a minimized window, so a
button for it would only be a second close.

### Waybar

Most of the bar's modules are decoration with a fixed value. The cpu and
memory ones are real measurements, taken by `src/utils/systemStats.ts`.

Three segments do something. The NixOS mark opens Codium — maximized, on its
default page, reusing the focused window when that is already an editor rather
than stacking up more; the window-title segment reports the focused window
(`AppDefinition.title`) and opens the launcher just below it. Every app's title names the
file it shows, as in `Homelab.md — Codium`: a window with no file set names
the default file, because that's what it shows (`findDefaultFile` and
`pageName` in `src/utils/files.ts`), and kitty names the program in its foreground — jīzǐ the entry under its cursor; the keyboard segment cycles the
numerals (`WORKSPACE_LANGUAGES` lives in `src/utils/desktop.ts`).
Right-clicking the background opens the launcher too, at the pointer,
anywhere the wallpaper shows: `ArchDesktop` takes any `contextmenu` that did
not land on a window, the bar or the launcher. A right-click off the open
launcher closes it, like a click does, rather than showing the browser's menu.
On an empty workspace the title segment reads "App Launcher" and pulses: its label and
icon glow towards the primary. The background can't pulse, because the
powerline arrow tips are separate pieces in its fill colour. Every
`SNAKE_EVERY` (5s) a line in the primary also runs once round the segment
(`snakeAround` in `src/utils/snake.ts`), only here, to lead a visitor with
nothing open to it; closing a window does not run one. The segment's shape takes in the separators either side, the notch the
previous arrow cuts into it and the arrow it points out with, so the line is
an SVG laid over all three, not markup in the bar. A `ResizeObserver` refits
it whenever the segment or its cluster changes size, before that frame is
painted: opening an app mid-lap retitles the segment and widens it, and the
dash, measured in hundredths of the outline, keeps its place along the new one.
Its lap starts mid-way along the top edge, so it fades in and out there and
passes the tail and tip at full strength. A hidden tab skips its turn. The
pulse, the snake (a lap under way included) and the held outline below all stop
while the launcher menu is open, and start again when it closes. Under
`prefers-reduced-motion` there is no snake: `holdOutline` draws the whole
outline and holds it for as long as the workspace stays empty, refitted the
same way, and follows the preference being changed mid-visit. These
are the only nudges an empty desktop gives; there is no hint card.

**Nothing in the bar has a `title`.** Every label is an `aria-label`, so the bar
carries no native tooltips at all; the three that are not on a button — the cpu
and memory modules and the clock — need a `role="img"` beside the label, or a
bare `span` takes no accessible name. The window chrome inside the apps still
uses tooltips; this is the bar's rule, not the site's.

Each workspace pill carries its numeral and one app icon per open window, up to
`WS_MAX_ICONS` (3). A strip may hold more (`MAX_WINDOWS`), and past three the
pill stops naming them: showing the first three of five would claim the
workspace holds three, so a single "several windows" glyph stands in and the
pill's aria-label gives the count — which, under the `cn` or `roman` numerals,
is also the only place the workspace's number exists at all. A button's `width: auto` cannot be transitioned, so
`.wb-ws-apps` is given an explicit width derived from how many icons there are
and animates *that*; the pill's own width follows. The spin that swaps the
numerals is scoped to `.wb-ws-spinning .wb-ws-glyph` on purpose — the numerals
turn, the app icons beside them do not.

`.wb-center` is centred absolutely rather than by the bar's `space-between`:
the pill's width now changes whenever a window opens or closes, and under
`space-between` that would drag it back and forth along the bar on every
change. It can then overlap the side clusters instead of pushing them, which
is why the breakpoints matter.

At 1600px the **decoration gives way, not the pill**: the grey and pink groups
(`.wb-on-secondary`, `.wb-on-tertiary` — cpu/memory and music on the left,
bluetooth/wifi and volume/brightness on the right) collapse to `width: 0`, and
their powerline separators close up into a run of bare tails and arrow tips.
`min-width: 0` goes with the `width: 0`, or a flex item's automatic minimum
size keeps each segment as wide as its text. That buys about 500px, and only
below 1150px does `.wb-center` hide outright — the window title is capped at
260px, which puts the left cluster at 438px at its widest, so the pill's half
plus the gutter stops fitting around there.

At 640px — the phone layout's switch, see below — the bar keeps only what
does something: the NixOS mark loses the host name (`.wb-host`), the bell and
the numerals go and take the right cluster's chevrons with them, leaving the
clock led in by its own arrow tip (`.wb-clock-tip`), and the launcher segment
ellipsizes the window title (`.wb-title`) into whatever is left.

`.wb-center` sits above both side clusters (`z-index: 1`), so a long window
title runs *under* the pill rather than into it. Once either cluster comes
within `CROWD_GAP` of the pill, a `ResizeObserver` in `Waybar.tsx` sets
`data-crowded` and the pill casts a shadow over what passes beneath; with
room to spare it casts none, since it would only be a halo on the wallpaper.
It is a data attribute rather than a class because the numeral spin edits the
pill's class list by hand, and a `className` change would drop the spin.

Both are the *tab's* numbers, not the machine's, because nothing a page can
call reports what other processes are doing. The modules' labels say so.

`cpu` is main-thread busyness: the event loop is checked in on ten times a
second and the lag it accumulates over a window is the share of that second
it spent running something else. It reads a few percent idle and climbs when
the page actually works. Do not try to infer the machine's load by timing a
fixed arithmetic probe against its fastest-ever run — that was the first
attempt here and it measures CPU frequency scaling, since an idle core clocks
down and runs the probe *slower*; it sat at ~57% on a machine idling at 4%.

Memory is `performance.memory.usedJSHeapSize`, so it reads in the tens of MB
rather than anything like the system figure a real bar shows; there is no
browser API for system RAM usage, and `navigator.deviceMemory` (the fallback)
is device *total*, rounded to a power of two and capped at 8. Both APIs are
Chromium-only, and the module hides itself when neither answers.

Samples taken while the tab is hidden, and the first one after it comes back,
are discarded — a throttled timer's lag is the browser's, not the machine's,
and would otherwise read as 100%.

The readings change every second, so `.wb-stat-value` in `Waybar.css`
reserves the width of the widest value; without it every segment to the right
shifts along the bar on each sample.

### Window manager

The desktop lays windows out the way niri does: one horizontal strip per
workspace, scrolled rather than tiled to fit. `columnFraction` in
`src/utils/desktop.ts` is the whole rule — one window fills the viewport,
two or more take half of it each — so opening a third pushes the first off the
left edge and `.arch-strip` scrolls.

`.arch-strip` is a real `overflow-x: scroll` container, not a translated row.
That buys trackpad, shift-wheel, touch and keyboard scrolling for none of the
wheel and drag code a transform would need. Its scrollbar is hidden
(`scrollbar-width: none` plus the `::-webkit-scrollbar` rule — a compositor
draws no bar under its windows, and `index.css` puts one on everything), so no
gutter is ever reserved and the columns keep their height however many windows
the strip holds, which is what `scroll` rather than `auto` used to be for. Only
the bar goes: every way of scrolling still works, including the `scrollTo` a
focus change makes; dragging a thumb is the one thing lost.

**Closing a column does not snap the survivors across the gap.** A plain
flex-basis transition would: `--strip-fraction` lives on the strip, so when two
windows become one the survivor is child #0 — pinned to the left gutter — from
the first frame, while its width is still growing from a half. `ArchStrip`
FLIPs instead, putting each survivor back where it was with a `translateX` and
letting that animate to zero. The transform takes *exactly* `flex-basis`'s
duration and easing, from `--column-move` and `--column-ease` on
`.arch-column`: the two interpolating in step is what holds the widening
column's right edge still, so it grows leftward into the space instead of
jumping there. The transform is a Web Animation, not a transition: setting a
transition's start value takes `transition: none`, which cancels the
flex-basis transition already running, and the survivor snapped to full width.
Both wait `CLOSE_DELAY` (90ms) so the closed window's genie visibly leaves
before anything fills its place. Only a close animates — an opening column
has its own `arch-column-in` keyframe, whose transform would fight it — and
`prefers-reduced-motion` skips it entirely.

Where a focus change scrolls to is `scrollShiftFor` — the minimal shift that
brings a column fully inside the strip's gutter, or none if it is already
there. `scrollIntoView({ inline: "nearest" })` would be the one-line version,
but it picks the alignment itself and cannot be tested; the arithmetic can.
The column's position is `columnSpan`, where it will be once the layout
settles, never a measured rect: opening a second window starts the first's
width transition from full to half, a column measured then looks off-screen,
and scrolling to it jerked the first window left and back.
The first run after mount is instant, because arriving on a route is not a
journey worth animating, and so is every run under `prefers-reduced-motion`.

**Focus follows the mouse**, and a deliberate focus change scrolls the view —
but focus that merely followed the pointer does not, or brushing past a
half-visible column on the way somewhere else would haul the whole strip along.
`ArchStrip` uses `mousemove` rather than `mouseenter`, because a column sliding
under a still cursor (which happens every time the strip scrolls) has not been
pointed at and must not steal focus from the window just opened. A press
focuses too, for touch, on the capture phase and without preventing anything,
so the control underneath still gets its click.

**A window's component does not outlive its workspace.** `ArchStage` keys the
strip by workspace, so every window of a workspace is unmounted when you leave
it and mounted fresh when you return. State that must survive that lives in
`src/utils/windowState.ts`, not in `useState`: `useWindowState(handle.id, key,
init)` is `useState` backed by a store keyed by window id, and `init` runs once
per window. Its setters outlive the component, so a command still running when
its workspace leaves the screen (kitty's `curl`) finishes and writes its result
there. Work that must stop with the window registers `onWindowClosed`, and
`App` calls `forgetWindowsExcept` whenever `desktop.windows` changes, which
drops the state of a closed window however it was closed. Nothing is stored:
a reload starts every window over. Kitty keeps its folder, scrollback, history,
prompt and running command this way; the ↑ walk position, the drag highlight
and the scroll position are local and start over. An app with state worth
keeping (the browser's trail, say) can do the same.

**Keyboard shortcuts** are global, like a compositor's: Ctrl+Enter opens kitty,
Ctrl+Q closes the focused window (through its handle, so the genie runs), and
Ctrl+Space opens the launcher in the middle of the screen, or closes it. Alt
does the same with each key, for a browser or input method that keeps the Ctrl
one (Firefox quits on Ctrl+Q). Which
key means what is `shortcutFor` in `src/utils/shortcuts.ts`; `App` acts on the
first two and `ArchDesktop` on the third, and any of them closes an open
launcher. Inside the launcher Tab and Shift+Tab walk the rows like the arrows.
Ctrl or Alt, one of them: with Shift or Meta, or both, the key stays the browser's or an app's.

**Closing a window pours it into the launcher**, the bar's window-title
segment (`data-launcher`), like macOS's genie into the Dock. The desktop still
closes the window at once and the survivors FLIP on the same frame; what flies
is the closed window's own DOM. React detaches only a deleted subtree's top
node, so the window's `close` handle snapshots its root (`data-window-id`, on
`.arch-column`, which a maximized window keeps) — rect and every
scroll offset, since detaching resets them — and a layout effect in `App` hands
it to `genieInto` (`src/utils/genie.ts`) once the commit has removed it. That
re-attaches it under `<body>` as an inert ghost, at `z-index: 0` so it passes
behind the bar (`z-index: 1`) and into the launcher from underneath.
`genieOutline` shapes it with a funnel: the mouth is the launcher itself, and
an S-curve runs from each side of it down to the window's bottom corners. The
window bends into the funnel at once (ease-out, so the click answers on the
first frame), then every row travels up to its place in the launcher, as wide
as the funnel is where it has got to. Nothing moves the window sideways as a
whole, so one beside the launcher bends straight into it rather than shrinking
first and floating over.

The window is **squeezed, not clipped**, so its border stays on show all the
way in. A transform cannot bend sides into a curve, so the ghost is cut into
`BANDS` horizontal slices: the window itself is the top one and a
`cloneNode` copy each of the others, each shifted up inside a band-sized
`overflow: hidden` box. Each box's `matrix3d` maps its rectangle exactly onto
its slice of the outline. The top and bottom edges stay horizontal, which
makes the map affine along every row, so neighbouring bands agree point for
point on their shared edge. The frames are held with `step-end` rather than
blended, because CSS interpolates a `matrix3d` by decomposing it, and that
tore the seams apart between keyframes. At 120 frames they are finer than any
refresh rate. Now and then a band's damage, reported through its perspective
transform, came out short, and the screen kept showing a stripe of the window
where it had been until something else repainted there (moving the pointer to
another window and back). So the ghost covers its whole path, the window's box
and the launcher's, with a 1% black background: a layer that paints is
repainted whole as it fades and when it is removed, stale stripes included. The window keeps its focused border because
`--arch-window-border` is declared on `:root`: scoped to `.arch-desktop`, it
resolved to nothing under `<body>`. Iframes reload when re-attached (and load
once per band), so an HTML preview redraws inside the ghost. As it lands, the
launcher's icon nudges. A timer backs up `finished`, which
settles only on a rendering step and so never in a hidden tab. Reduced motion
skips it.

**Switching workspaces travels rather than cuts.** `ArchStage` sits between
`App` and `ArchStrip` for this one reason: going to a higher-numbered workspace
carries the strip you were on off to the left and brings the new one in from
the right, and going back reverses both — so for a third of a second two strips
are mounted at once. `--slide-dir` is `-1` for leftward and `+1` for rightward,
which is what lets one pair of keyframes cover every direction.

The slide is **translation and nothing else**. The two strips are exactly
adjacent at every moment of it, so neither has anything to fade behind, and
`arch-column-in` is scoped to `.arch-column--new` — a column that opens into a
strip already on screen, which `ArchStrip` tells apart by the window ids it
mounted with. Suppressing that animation with a class on the arriving strip
instead is a trap: taking `animation: none` back off an element is what *starts*
an animation, so the columns fell into their rise the moment the slide ended.

The departing strip renders a workspace that is no longer current, so `App`
builds a `WindowHandle` for **every** window the desktop holds rather than only
the visible ones — without that each would slide off as an empty box. It is
`inert` while it goes, so nothing can tab into or hover a window that has
already left. `ArchStage` asks for its windows by workspace number instead of
keeping a copy: the records live in `desktop.windows` and outlive the switch,
so the only thing worth remembering is which workspace was on screen.

A strip stops sliding when its animation's `finished` promise settles, **not**
on `animationend`. An animation that runs out while the tab is in the
background completes without ever dispatching to a listener that comes back
afterwards, and a strip waiting for that event keeps a whole app subtree
mounted off-screen until the next switch replaces it. `getAnimations()` reports
the animation whatever the tab was doing, and `finished` resolves straight away
for one that is already done.

**The view never sets focus.** Nothing listens to `scroll`, so reading along
the strip by hand leaves focus where it was. That is the point of a scrolling
layout and the first thing a later change is tempted to "fix". The one
exception is a phone (see Phone layout below), where a swipe that comes to
rest focuses the window it rests on.

**Any window can be maximized at any time**, however many share its workspace;
`fullscreen` is simply whether the focused one fills the viewport. A maximized
window covers the bar (the focused `.arch-column` goes `position: fixed` over the viewport, in the same tree, so toggling it remounts nothing and a preview's iframe keeps its page), so **every app must put a restore button
in its own title bar** — that is the only way back to the strip, and an app
without one strands the workspace. Every current app has one (`Header`'s
maximize button, `.brw-winbtn` in the browser's tab strip, and
`src/components/WindowButtons.tsx` in the title bars of kitty and Obsidian,
and in Kdenlive's menu bar), and
the next app needs one too. Any app can reuse `WindowButtons` rather than
drawing its own. They're in the theme's colours unless the app sets
`--win-btn-fg`, `--win-btn-hover-fg` and `--win-btn-hover-bg`, as Obsidian
does to use its own greys.

Maximizing takes focus with it: the button belongs to a particular window, so
pressing it on an unfocused one must maximize *that* window rather than
whichever happened to have focus.

`openWindow` always leaves the strip tiled. Opening onto an empty workspace
must not go fullscreen or the bar the launcher lives on disappears with the
desktop, and opening beside an existing window should show you what you opened
and where it landed. Maximizing it again is one click away. A strip already
holding `MAX_WINDOWS` (8) closes its leftmost window to make room, rather than
refusing the new one; that window just goes, without the genie, since it is
the one furthest off-screen.

The bar's NixOS mark is the one exception, and it is one because it composes
rather than because the rule bends: `App`'s `handleHome` calls `setFullscreen`
*after* `openWindow`, at that single call site. Anything else that wants to open
maximized should do the same — the reducer keeps its rule.

`closeWindow` is the mirror of that rule: closing the window that filled the
viewport leaves the strip rather than handing its fullscreen to whichever
window inherits focus — nothing asked for *that* one to be maximized, and the
bar would stay hidden. Closing anything else leaves the flag alone, so a column
closing on another workspace cannot restore a maximized window you cannot see.

Every reducer returns the *same object* when nothing changed — `focusWindow` on
the focused window, `setArg` with the payload it already has — so a pointer
crossing a column it has already focused re-renders nothing.

Window identity (`WindowRecord.id`) is the React key, and a window keeps it for
as long as it is open: `setArg` replaces the payload in place, and no part of
the desktop is ever re-derived from a serialized form while the page is up.
Nothing reconciles anything, because nothing is reparsed.

One thing still remounts a window: toggling fullscreen. `App` returns the
maximized window bare and the tiled one inside `ArchDesktop`, so the root
element type changes and React tears the subtree down, losing that window's
active panel, expanded folders and browser trail. Rendering one tree with a
modifier class would fix it for every app at once.

### Phone layout

Below 640px the desktop is fitted to a phone rather than replaced: the same
bar, strip and apps. `src/utils/phone.ts` holds the one switch — `PHONE`,
`isPhone()` and `watchPhone()` — and every stylesheet uses the same width in
`@media (max-width: 640px)`, so the two halves cannot disagree. JS reads it
only for what CSS cannot do; everything else is a media query beside the rule
it changes. btop and Kdenlive, which size themselves by container already,
take a `@container (max-width: 480px)` step instead. Landscape phones are
wider than the switch and keep the desktop layout.

- **One window per screen.** `columnFraction(count, phone)` is always 1, and
  `.arch-strip` snaps (`scroll-snap-type: x mandatory`, `scroll-snap-stop:
  always`), so a swipe moves exactly one window. `ArchStrip` reads the switch
  itself with `useSyncExternalStore`.
- **Focus follows the swipe.** The exception to "the view never sets focus":
  with one window on screen, focus left on one swiped away would have the bar
  name it, the genie pour from it and Ctrl+B fold its sidebar. On `scrollend`
  (a 120ms settle on `scroll` where it is missing) the column `columnAt` names
  takes focus, flagged as followed so the focus effect does not scroll again.
- **Page dots.** With two or more windows the strip leaves 22px underneath for
  `.arch-strip-dots`, one button per window; a strip on its way out of a
  workspace switch does not draw them.
- **Drawers, not side panes.** The editor's sidebar and Obsidian's file tree
  slide over the content from their activity bar or ribbon, with a scrim that
  closes them. Both start closed on a phone and close when a file is picked.
  The editor's stays `hidden` rather than unmounted, as everywhere.
- **The editor's header** folds `menuItems` behind a ☰ (`PhoneMenu` in
  `Header.tsx`; both forms are rendered and CSS shows one), shrinks quick open
  to its magnifier — the input is laid over it, at 16px so iOS does not zoom
  — which covers the whole header while focused, and drops the layout toggle.
- **Each app** narrows the rest by CSS alone: jīzǐ keeps all three panes but
  narrows the parent (it is the only way up without an `h` key), btop goes to
  one box per row and drops the threads and user columns, fastfetch puts the
  info under the logo (a container query on the scrollback), Kdenlive's track headers shrink to 96px (with
  `min-width: 0`, or the corner's text holds them wide), the browser's
  bookmarks scroll sideways, and markdown images scale to the column.
- **kitty** shows a `>_` button beside the window buttons while btop or jīzǐ
  runs: it is `q` for a finger, since no keyboard comes up without the prompt.
- **Heights are `100dvh`**, after a `100vh` fallback, on every app root, so a
  maximized window's status bar is not under the browser's toolbars.
- **Touch targets.** Launcher rows are at least 40px under `pointer: coarse`,
  and `index.css` turns off the tap highlight.

### Apps

An app is an `AppDefinition` in `src/apps/registry.tsx`: an id, a name, how it
titles itself, how it cleans up a payload that came back out of storage, and
how it renders into a column. A window is `{ app, arg }` and nothing more;
`arg` is app-defined. The editor, browser and Obsidian read it as a file
path; kitty reads it as the command line of the program in its foreground.

Everything an app may do to its own window arrives as a `WindowHandle`
(`setArg`, `close`, `toggleFullscreen`, `focus`, `open`), so no app ever
*changes* the desktop, or any window but its own. Apps can *read* it:
`AppRenderProps.desktop` is the live `Desktop`, frozen by convention, which
btop draws as its process tree. The window manager stays its only writer. Each handle closes over its own id, so
a button always acts on the window it is in, never on whichever one happens to
have focus. `render` must return an element of a *stable* component type — an
inline closure would be a new type on every render, and React would remount the
window and lose its state.

`src/apps/ids.ts` is deliberately a leaf with no imports: `session.ts` has to
validate an app id without pulling in the registry, and with it React and the
whole app tree. `icons.ts` is a leaf for the same reason —
the Waybar and the launcher draw app icons without importing app components.

The browser's back and forward are its own, kept out of `window.history` on
purpose — nothing on this desktop writes history at all. Its buttons replay the
window's own trail through `setArg`.

Its bookmarks bar has two halves, both derived by `src/utils/bookmarks.ts`: the
open folder itself — root files as bookmarks, folders as dropdowns, nested as
deeply as the folder is — and then the configured `menuItems`. `FolderNode`
carries no path, so `bookmarksFromTree` threads the prefix down exactly as
`Explorer` does.

**The dropdowns are portalled to `document.body`.** Rendering them in place
would clip them to a 30px strip, because `.brw-bookmarks` is `overflow: hidden`
so a bar wider than the window truncates rather than wrapping; and
`position: fixed` alone would not save them either, since `.arch-column`'s open
animation uses a `transform`, which makes the column a containing block for
fixed children while it runs. The consequence to remember is that a portalled
menu is rendered *outside* `.brw-layout`, so the `--brw-*` palette is declared
on `:root` — scoped to the layout it would resolve to nothing and the menus
would come out transparent.

kitty (`src/apps/kitty/`, app id `kitty`) is a terminal running a shell over
the open folder, which plays the home directory (`~`, or `/home/tom`).
- **Commands** are the `PROGRAMS` list in `src/apps/kitty/programs/index.tsx`,
  each a `Program` (`programs/types.ts`). `help` and Tab completion read that
  list, so a command is added there and, for `man`, in `programs/manuals.ts`
  (a test fails for a command without a page). Each names its
  `section` (`SECTIONS` in `shellCommands.ts`: Files, Viewing, System, Shell), and
  `help` lists the sections in that order, sorted by name. A program either
  **prints** — `run` returns `Line`s, or an element that keeps drawing in the
  scrollback — or **takes the window over** with a `Screen` until it calls
  `exit`, like a real terminal's alternate screen. The tokenizer, path
  resolution and completion are pure and tested in `src/utils/shell.ts`; the
  built-ins' output in `shellCommands.ts`, and `git`'s in `shellGit.ts`. A printing program that is still working — `curl` —
  hands the shell a promise with `ShellContext.wait`: the prompt is unmounted
  until it settles, and Ctrl+C aborts `ShellContext.signal`, prints `^C` and
  leaves the status failed. Start such work in `run`, never in an effect, so
  a re-render cannot start it twice.
  The scrollback keeps the last 2000 lines (`SCROLLBACK` in `KittyApp.tsx`,
  kitty's default): each command counts its prompt (2) and the lines it
  returned, an element output counts 16 (`ELEMENT_ROWS`), and
  `trimScrollback` drops the oldest commands whole, never the newest.
  Wrapped long lines are not counted.
- **The payload is the foreground program's command line** (`parseArg` /
  `formatArg`): `null` is the prompt, `btop` is btop, `jizi projects/Homelab.md`
  is jīzǐ with its cursor there. So a reload comes back to the program, and
  the launcher's jīzǐ and btop rows are kitty opened on theirs (`LAUNCHABLE`
  holds `{ app, arg }` rows, not apps). The working folder, scrollback and
  history are the window's own state and a reload starts them over.
  `normalizeArg` drops a program that only prints and runs a screen's
  `normalizeArgs`.
- **The prompt is Tom's starship config** (`~/.config/starship.toml`) in the
  theme's fills: user on primary, folder on secondary (`promptPath`, the last
  three parts after `…/`), `zsh` on the highest surface, the time, then the
  dot and play mark, or a red cross and play mark after a command that failed
  (`ShellContext.fail`). Those three, and `ls`'s icons, are the real Nerd Font
  glyphs, from `public/fonts/kitty-prompt.woff2`, a subset of Tom's
  JetBrainsMono Nerd Font limited by `unicode-range`. The command to
  regenerate it and the list of glyphs are beside its `@font-face` in
  `Kitty.css`; a new icon in `shellCommands.ts` needs both, and a bump of the
  font URL's `?v=`, or a page holding the old subset draws it as nothing. An image is eza's
  magenta picture (an SVG its own mark), a `.txt` its text icon. The OS glyph and the
  git, nix-shell and toolchain modules are cut. The arrows are CSS, as the Waybar's are — kitty
  draws its powerline separators itself rather than from the font, too.
- **A new shell runs `help`** and leaves a prompt under it. A window opened
  on btop or jīzǐ greets you when you quit, not underneath.
- **The prompt is a real `<input>`**, focused (`preventScroll`) while the
  window has focus and blurred when another takes it. It is unmounted while a
  screen runs: screens listen on the window, as the other apps do, and ignore
  keys aimed at a text field. `q` or Esc quits one, and so does the `>_` button
  in the top line, which a phone needs.
- **The command word is coloured** as Tom's zsh-syntax-highlighting does:
  blue when it names a command, red while it doesn't (`highlight` in
  `shell.ts`), in the scrollback too. A text field can't colour part of its
  text, so the field's own is transparent over a coloured copy
  (`.kitty-mirror`), which its `onScroll` keeps scrolled with it.
- **A grey suggestion follows the cursor**, as Tom's zsh-autosuggestions
  makes it (`suggest` in `shell.ts`, strategy `history completion`): the
  newest history line that continues the input, else the first completion.
  Tab, → or End at the end of the line take it whole; with none, Tab
  completes as before. It is drawn at the end of the coloured copy.
- **Keys at the prompt:** Enter, ↑/↓ through the history, Tab, Ctrl+C (only
  when nothing is selected, so copying still works), Ctrl+L, Ctrl+D on an
  empty line.
- **`ls` is Tom's alias**, `eza --long --header --icons
  --group-directories-first`, in eza's colours and with its icons. Sizes are
  the content's bytes. Dates are each file's last commit (`commitDates` in
  `FilesConverterService.ts`, read at build time into `FileNode.modified`),
  or its mtime before its first commit. A folder's date is its newest file's.
  There is no git column, because the open folder is not presented as a
  repository.
- **`git` is the site's own repository**, the history Source Control lists
  (`virtual:git-log`), not the open folder's. `git log` prints every commit
  as git does (no email: the module has none, and the site shouldn't ship
  one); `git status` is always clean; `git help`, `--help` and `-h` list the
  three. Anything else is git's "not a git command", with the suggestions git
  would make (`gitDistance` is its weighted `levenshtein.c`), from those
  three only.
- **`curl`** (`programs/download.ts`, arguments and the meter in
  `src/utils/curl.ts`) is cut down to adding a file, and takes no options:
  `curl <url>` saves to the working folder under the URL's own name
  (`curl_response` when it has none, as curl 8's `-O`); `curl <url> <name>`
  or `<folder>/<name>` under that name; `curl <url> <folder>/` (or a folder
  that exists, slash or not) into it under the URL's name. Where it lands is
  checked before anything is fetched (`curlTarget`), and again on writing.
  Its progress meter and error lines are Tom's curl 8.23's, measured. GitHub
  Pages has no proxy, so only servers that allow CORS can be downloaded from;
  when one refuses and the URL loads as an `<img>`, curl keeps a link to it
  instead (`addLink`, size `-` in `ls`) and says so. Text from such a server
  fails.
- **`mkdir`, `cp`, `mv` and `rm`** work on the visitor's additions through
  `makeFolder`, `copyEntry`, `moveEntry` and `removeEntry` in `fileStore.ts`,
  with coreutils' messages. A folder needs no `-r` for any of them. `cp` and
  `mv` read their operands as coreutils does (`transfers` in `shellCommands.ts`,
  tested): the last is the destination, a folder there (or a trailing `/`)
  takes the source under its own name, several sources need a folder; each
  source is checked before anything happens. `mkdir` makes any missing
  folders above and takes no options (`-p` is an invalid option); `rm -f` quiets a missing operand; `rm .` is
  refused.
- **`file`** names a file's kind by its extension alone (`fileKind` in
  `shellCommands.ts`), in libmagic's words where file 5.48 has one (`PNG image data`,
  `JSON text data`, `HTML document, …`), `ASCII text` for other text, `data`
  for an extension it does not know, plus `directory` and `empty`. Names are
  lined up as `file` lines them up; `-b` drops them; a missing one is a row,
  not a failure, as in the real one.
- **`icat`** (kitty's `kitten icat`, shortened) draws an image into the
  scrollback; **`imv`** and `open`
  on an image open imv. `open`, jīzǐ's `l` and the rest send each file to the
  app for its type with `appFor` in `shell.ts`: HTML to the browser, an image
  to imv, the rest to the editor.
- **Dropping files on the prompt** runs `curl <blob url> <name>` for each, in
  turn, as if typed (the blob URL is the browser's name for a dropped file,
  so it is in the history and works again until a reload); what is being
  typed stays. Ctrl+C stops the rest. On jīzǐ, they go to the folder it
  lists, with the cursor on the first and a red line for what was refused,
  through the same filter (`addFile`). jīzǐ previews an image as the
  picture, as yazi does in kitty.
- **The Waybar shows the foreground program's icon** (`windowIcon` in
  `icons.ts`, which reads the payload's first word so the bar still imports
  nothing but that leaf), and the title is the program's `title`.

A tiled kitty is translucent, so the wallpaper shows through. `.arch-column`
paints the editor's grey behind every window, so `Kitty.css` clears it with
`.arch-column:has(> .kitty--windowed)`. A maximized window has no wallpaper
behind it and keeps a solid background.

jīzǐ (`programs/jizi.tsx`, run as `jizi`, `yazi` or `ranger`) is a
ranger-style file manager, and its logic is pure and tested in
`src/utils/fileManager.ts`. Its one argument is the path under its cursor. The
directory it lists is not stored anywhere: it is the parent of the cursor's
path, so `j`/`k` (and `h`/`l`, `g`/`G`, the arrows) are all `setArgs`. The row
it last sat on in each directory is kept in a ref, so `h` then `l` comes back
to the same row. `l`/`Enter` on a file opens it with `open`: HTML in the
browser, everything else in the editor, the way a file manager picks the
program for a file's type — and the shell's `open` uses the same rule.
`jizi <folder>` starts inside that folder, relative to the working folder.

Obsidian (`src/apps/notes/`, app id `notes`) treats the open folder as a vault.
- **Kept per window:** its payload is the open note. Which view is showing,
  the sidebar and the expanded folders are the window's own state. A window
  **opens on the graph view**, and picking a node or a file switches to the
  note.
- **Reading view:** notes render through the shared `FileView` with
  Codium's markdown styles. `Notes.css` restyles only the colour of links and
  inline code, which are Obsidian's purple rather than the theme's, so a note
  otherwise looks the same in both apps. The breadcrumb above it is
  Obsidian's. The file tree also uses Codium's 14px, so the two
  trees read at the same scale.
- **Graph:** `src/utils/graph.ts` builds the graph and lays it out, pure and
  tested. `linksOf` finds a file's relative markdown links and HTML `href`s
  that land on another file in the tree. There are only three such links today,
  all from the README, so `buildGraph` also makes every folder a node tied to
  what it holds, and the folder tree shows as clusters.
- **Layout:** `layoutGraph` is a deterministic Fruchterman–Reingold layout
  (nodes start round a circle, not at random), fitted into [-1, 1], so the
  graph looks the same on every visit. `GraphView` draws it in a viewBox of
  those units, so it scales to any window without being laid out again.

btop (`programs/btop.tsx`, run as `btop`, `top` or `htop`) runs in the
theme's colours, like jīzǐ, and takes no arguments.
- **proc:** `buildProcessTree` in `src/utils/processTree.ts` (pure, tested)
  turns the `Desktop` into `systemd (init)` → `Hyprland` → every workspace
  that holds a window (plus the one on screen) → its windows in strip order.
  `flattenTree` draws btop's `├─`/`└─`/`[-]` guides and hides folded nodes.
- **Pids:** a window's pid comes from the hex digits of its id (`pidFor`), so
  it's stable for as long as the window is open.
- **kitty:** every kitty window is a `kitty` process with its foreground
  program as its child, one pid along (`WindowProcess.host`) — `btop`, `jizi`
  with the cursor's path, or `zsh` at the prompt. fastfetch prints and exits,
  so it never shows. The child keeps the window's id as its key, and the focus
  mark.
- **Command lines:** each window's is built from its record, e.g.
  `codium README.md`.
- **Keys:** `j`/`k` and the arrows select, `←`/`→` fold, climbing to the
  parent on a folded node, Space toggles, and `q` quits. Only the focused
  window listens, as in jīzǐ.
- **cpu, mem and net show only what a page can measure about itself,** and say
  so:
  - cpu is the tab's main-thread load, the same `useSystemStats` the bar uses.
  - mem is `performance.memory`, via `readHeap`.
  - net is the bytes resource timing has seen downloaded.
  - There is no per-core load, and no upload figure.
- **Decoration:** the per-process threads, memory and cpu in the proc columns
  are made up, like the bar's volume module. btop's own row is the exception:
  it shows the real tab cpu.
- **Graphs:** `brailleGraph` in `src/utils/brailleGraph.ts` draws them, two
  readings per character across and four dots down, newest on the right.
  Every reading lights at least the floor dot, so an idle graph is a line, as
  btop's is. `Graph` measures its box with a `ResizeObserver` and asks for
  exactly as many cells as fit.
- **Sampling:** once a second, skipping hidden tabs, which also freezes the
  graphs while the tab is in the background.

fastfetch (`programs/fastfetch.tsx`, run as `fastfetch`, `neofetch` or `ff`, and
first in every new kitty) prints into the scrollback, in the layout of your own
fastfetch config (`~/.config/matugen/templates/colors-fastfetch.jsonc`):
- **Layout:** everything is text. The logo is the NixOS logo as a slowly turning
  solid (`programs/logo3d.ts`): the logo is rasterised once from its path
  (`NIXOS_PATH` in `subjects.ts`), extruded into a point cloud with walls and
  bevelled rims, and drawn with the donut's z-buffer and `.,-~:;=!*#$@` shading,
  in the theme's primary. It turns only while on screen, and without a canvas
  the box stays empty.
  Beside it, two groups of keys between `╭──╮` / `╰──╯` rules, keys in the
  terminal's ANSI colours, values in the theme's primary, and the colour
  circles. Your config's Nerd Font icons are left out, as fastfetch leaves
  them out with no Nerd Font. A narrow window cuts the rules and ellipsizes
  the values, as a terminal would; under 64ch the info goes below the logo.
- **What it reports:** the *visitor's* browser, from what any page is told
  without a permission prompt:
  - User-Agent Client Hints and the user-agent string
  - `hardwareConcurrency`
  - the WebGL renderer
  - `deviceMemory` and the JS heap
  - `screen`, and a refresh rate measured from animation frames
  - locale and time zone
  - Resource Timing
  - the Battery API
  Nothing is sent anywhere. OS Age has no browser equivalent, so Locale takes
  its place.
- **Parsing:** in `src/utils/browserInfo.ts`, pure and tested: user agent to
  OS and engine, ANGLE and OpenGL renderer strings to a GPU name,
  refresh-rate snapping, and uptime wording.
- **Timing:** like the real command it's a snapshot taken when it runs.
  Uptime counts from this tab's session start, not the page load:
  `src/utils/sessionStart.ts` writes `homepage.started` to `sessionStorage` on
  the first load (from `main.tsx`) and never overwrites it, so a reload keeps
  counting and a new tab starts its own. btop's `up` reads the same value. The awaited fields (client hints, battery, refresh rate) fill in as
  they arrive; a hidden tab gets no animation frames, so there the refresh
  rate waits.

Kdenlive (`src/apps/video/`, app id `video`) shows the open folder as a
video project, in Breeze Dark. Its payload is the file under the playhead.
- **Timeline:** `src/utils/timeline.ts` (pure, tested). Each file is a clip
  as long as it takes to read: words at `WPM` (230), HTML without its markup,
  never under `MIN_CLIP`. Each folder that holds files is a track, the root's
  files one named after the root folder. The clips run end to end in the
  Explorer's order, across the tracks, so the timeline is a Gantt chart of
  reading the whole folder.
- **The playhead follows the monitor's scroll.** Scrolling a file moves the
  red line through its clip, and pressing or dragging on the timeline, the
  monitor's ruler or a bin clip opens that file scrolled that far down.
  `FileView` takes two optional props for this: `onScrollFraction` reports the
  body's scroll as 0–1, and `seekRef` receives a function that scrolls it. An
  HTML file's frame has a null origin, so `HTML_NAV_SCRIPT` posts `{scroll}`
  out and takes `{seek}` from its parent, and a seek made before the frame
  loads waits for `onLoad`.
- **Play** advances the playhead frame by frame, which scrolls the file at
  reading speed and rolls into the next clip. ◀◀ and ▶▶ are Kdenlive's
  shuttle, not skips: each press plays that way at double the speed, up to
  `MAX_RATE`, and a speed other than 1× shows beside the timecode. While it plays, the monitor's
  scroll events are ignored: they are playback's own seeks coming back a
  frame late, rounded to whole pixels, and would stall it. A wheel or a press
  on the monitor pauses it instead.
- **The monitor is memoized** (`MonitorView`) and gets only stable callbacks.
  Playback re-renders the app every frame, and a markdown body is far too
  expensive to rebuild at that rate.
- **Keys:** Space plays, J / K / L rewind, pause and play forwards (as ◀◀,
  ⏸ and ▶▶), Home and End go to either end, and ↑ and ↓ step between clips. Only the focused window listens.
- **Decoration:** the menus, the layout tabs, the toolbar and the dock tabs.
  The bin's search, the transport and the timeline's zoom all work.

imv (`src/apps/imv/`, app id `imv`) shows the image its payload names, on
black and scaled to fit, as imv's defaults are (`scaling_mode full`,
`background 000000`), and steps through the other images in its folder with
`setArg` (`imagesBeside` in `src/utils/imv.ts`). Its keys are imv's default
binds from its `/etc/imv_config`: ←/→ and `[`/`]`, `gg`/`G`, `hjkl` pan,
`i`/`+`/↑ and `o`/`-`/↓ zoom, `a` actual size, `r` reset, `c` centre,
`s`/`S` scaling and upscaling, Ctrl+R rotate, `d` the overlay, `f`
fullscreen, `x` close the image, `q` quit. The wheel zooms at the pointer and
dragging pans. The overlay is imv's default text,
`[1/3] [800x600] [100%] name [scale to fit]`; the title is the same after
`imv - ` without the size and zoom, which are window state `title` cannot
see. It has no launcher row: started with no image, imv only shows black.

**Adding an app:** an id in `src/apps/ids.ts`, an icon and name in
`src/apps/icons.ts`, a definition folder under `src/apps/`, and an entry in
`APPS`/`LAUNCHABLE`. A terminal program is not an app: it is a `Program` in
kitty's `PROGRAMS`, and a launcher row of its own only if it takes the window
over (`LAUNCHABLE`, with its icon in `PROGRAM_ICONS`). Nothing in the desktop model, the strip or the bar changes. The
one thing the window manager cannot supply is a restore button — give the app
its own, or a maximized window of it has no way back to the strip.

### Search

The header search bar is a quick-open (`src/components/QuickOpen.tsx`) over
`src/utils/search.ts`: a pure linear scan of file paths (fuzzy subsequence,
scored like VSCode's quick open) and file contents (case-insensitive
substring). The corpus is a handful of files already in memory, so there is no
index, worker or debounce.

The Search activity (`src/components/SearchPanel.tsx`) is the other half:
contents only, grouped by file, over `findInFiles` in the same module. Its
Match Case, Whole Word and Regex toggles (Alt+C/W/R) always compile to a
`u`-flag `RegExp`, so case folding and word boundaries work on "Lörrach"; an
invalid pattern is shown under the box, not thrown. There is no replace.
- The query and toggles are the editor window's state, not the panel's, so
  they survive switching panels; which files are collapsed is the panel's own.
- They are updated with functional `setState`: a toggle and a keystroke in
  the same tick would otherwise each write back a stale copy of the other.
- Ctrl/Cmd+Shift+F opens the view in the focused window and focuses the box.
- A match opens its file; nothing scrolls to the line.

### Themes

The desktop has five colour themes. Each is a Material-You palette that
matugen generates from one source colour: blue `#0027a3` (the site's original
look), teal (the default), rose, amber and green. Everything in
`src/themes/` belongs to them:

- `palettes.ts` is **generated**. Run `npm run generate:themes`
  (`scripts/generate-themes.ts`) and commit the output, because CI has no
  matugen. The script calls matugen with `--dry-run`, and that flag is not
  optional: without it matugen also renders your real templates and fires
  their post-hooks, re-theming the machine the script runs on.
- `theme.ts` puts the chosen palette on `<html>` as `--theme-*` custom
  properties (`--theme-primary`, `--theme-surface-lowest`, …). Putting them on
  the root is what lets them reach the bar, the launcher in the top layer, the
  browser's portalled menus, and a maximized window, which renders outside the
  desktop. The palette used to be scoped to `.waybar` and copied by value
  wherever else it was needed.
- `subjects.ts` defines what the wallpaper shows. The subject is picked
  separately from the theme, so any subject works in any theme. There are two
  styles, because the artwork comes in two:
  - **Logos:** the NixOS logo, Tux and the Hyprland logo. They're filled
    with the theme's logo colour and outlined in white. Tux and Hyprland are
    single-path 24×24 icons from Simple Icons (16.32.0, CC0-1.0); the NixOS
    logo is the official artwork (nixos-artwork, CC-BY), its six lambdas
    rebuilt as one outline (`NIXOS_PATH`).
  - **Drawings:** your cat, from `~/.config/matugen/templates/cat.svg`, which
    is the **default** subject (`DEFAULT_SUBJECT`) that a first visit sees. It's
    line art, stroked in the theme's primary exactly as the template strokes
    it, with the eyes filled. Its elements were copied from the template
    unchanged.
  - **Placement:** every subject is fitted into a 100×69 box centred where the
    Arch logo sat in the original wallpaper (x 184, y 98), and drawn at
    `SUBJECT_SIZE` (90%) of it. Each one's outline, stroke and glow blur are divided by its own scale, so
    only the shape changes size. A drawing brings its own glow filter.
  - **A logo's glow is stacked strokes, not a filter** (`strokeGlow`): the
    outline stroked 64 times, each wider and fainter, with opacities that make
    the light fall off like the old blur (tinted 18% towards white, as the
    blurred white outline tinted it). Chrome rasterised the large blur filter
    in tiles at a fractional display scale (Hyprland at 1.333), and a hard,
    straight step of light ran beside the logo's flat edges; strokes are plain
    geometry and look the same at any scale. The cat's glow is still a filter.
  - **Glow region (the cat's filter):** the region is 50% of the subject's size
    on every side. The Inkscape margin of about 14% cut the glow of a wide,
    flat drawing off in a hard-edged box.
  - **Adding a subject:** an icon in `ICONS` or a drawing in `DRAWINGS`, plus
    an entry in `SUBJECTS`.
- `wallpaper.ts` builds the wallpaper SVG for a theme and subject and hands it
  to an `<img>` as a data URL. It isn't inline SVG: the glow is a large blur
  filter that an image rasterizes once, and the submenu's inline subject icons
  would resolve each other's `url(#…)` ids. `backgroundSvg` / `backgroundUrl`
  are the same wallpaper with no subject, for the animated cat.
- **The cat moves.** On the cat wallpaper, `Wallpaper` shows `backgroundUrl`
  and draws the cat live over it (`src/components/WallpaperCat.tsx`), idling as
  the cats on Tom's kitty windows do: blinks, ear twitches, head tilts,
  breathing. With reduced motion it is the still drawing, like every other
  subject. `ArchDesktop` follows the preference live (`useSyncExternalStore`
  on the media query), so turning it on stops the cat without a reload; and
  since a reduced-motion swap has no reveal to end and drop the old layer, an
  old layer never keeps its cat running underneath.
  - **Engine and rig:** `src/cat/catEngine.js` and `src/cat/rig.json` are
    verbatim copies of `~/.config/cat/engine.js` and `rig.json`, made by
    `npm run sync:cat` (`scripts/sync-cat.ts`) and committed, because CI has
    no `~/.config`. Never edit them by hand; edit the rig there, run its
    `build.py`, then sync. The script only appends an `export` line, since the
    engine is a plain script (no `?.` or `??`, so Qt can run it too).
    `catEngine.d.ts` types the part of it the site uses.
  - **The pose:** `src/cat/wallpaperCat.ts` adds one expression, `wallpaper`,
    to the rig: round eyes and a smile, the pose of the original drawing
    (`exports.cat` in `poses.json`), not the kitty cats' `neutral`. The rig's
    slim body was redrawn on its right side after the template was drawn, so
    the live cat differs from the still one there by a hair.
  - **Placement:** `catPlacement()` in `subjects.ts` is the drawing's own
    placement, and `catLayout` maps it through `object-fit: cover`
    (`coverFit`), so the live cat lands exactly on the still one; a test
    checks the two against each other.
  - **Glow:** the SVG filter's blurred copy, mixed half and half with the lines
    and laid over the blur again, is the blur at 1.5 times its strength away
    from the lines. The canvas paints the blurred cat, half of it again, then
    the crisp cat. Safari has no `ctx.filter`, so a shadow of the same width
    stands in there.
  - **Looking at the launcher:** every 10–25 s (`LOOK_EVERY`, the first look
    sooner) the cat looks up at the bar's window-title segment, the
    `[data-launcher]` button that opens the launcher, for 1.4–2.2 s
    (`LOOK_HOLD`): head turned and leaning, eyes following, ears perked. It
    turns there and back over `LOOK_EASE` (0.7 s, smoothstep, `lookAmount`):
    the engine fades a tracked face in within a quarter of a second, too quick
    for a glance, so the site feeds it the pose scaled up and down each frame
    (`scalePose`) and lets go only once it is back at rest. It
    goes through the engine's face tracking (`CatEngine.track`, made for Kitty
    Cam), so the engine copy stays verbatim. `lookPose` turns the direction
    from the cat's eyes (`catEyes`) into a pose and ignores the distance. The
    state keeps `restMouth` and turns off `trackBlink`, so the smile and the
    idle blinks carry on through a look. Every pose field must be given: the
    engine reads them all and a missing one becomes NaN.
  - **Cost:** the canvas covers only the cat and its glow, not the screen. One
    engine runs for every layer (`watchCat`), so the old and new layers of a
    reveal show the same frame, and it stops when no layer is watching: a
    maximized window unmounts the desktop, and a hidden tab gets no frames.
- **Default theme:** `DEFAULT_THEME` (teal) is what a first visit sees. The
  `defaultTheme` option, exported from `virtual:open-folder-config`, overrides
  it; `resolveDefaultTheme` ignores a value that isn't a theme id, and `App`
  passes the result to `loadTheme` as its fallback, so `theme.ts` stays free of
  the virtual module. A theme the visitor picked is in `localStorage` and wins.
- `preferences.ts` reads and writes both choices in `localStorage`,
  `homepage.theme.v1` and `homepage.wallpaper.v1`. It falls back to the
  default when storage is missing, blocked or full.

Components keep their own variable names (`--wb-primary`, `--term-fg`,
`--arch-window-border`, `--launcher-accent`) but define them from
`var(--theme-*)`. Translucent tints are
`color-mix(in srgb, var(--theme-primary) N%, transparent)`. A new colour
belongs in a theme token, not in a literal.

The generator makes a few deliberate choices, each commented in the script:
- The bar's secondary is tone 90, not matugen's 80, which sits too close to
  primary where the two segments meet.
- Every derived logo is primary tone 25, the depth the original blue sits at.
  The raw sources differ fivefold in brightness.
- Blue keeps its hand-drawn logo and gradient exactly.

**Codium, Chromium, Obsidian and Kdenlive are not themed.** They keep the
VSCode, Chrome, Obsidian and Breeze Dark palettes in `App.css`, `Browser.css`,
`Notes.css` and `Kdenlive.css`, like real apps that ignore your GTK theme. The desktop chrome and kitty follow the
theme. The one exception is markdown in Codium and Chromium: links take the
theme's primary and inline code its tertiary (`.vscode-md-area` in
`Content.css`). Obsidian overrides both with its own purple, `--obs-accent`.
Code blocks keep the plain text colour everywhere.

The **launcher is a context menu**. A right-click on the background opens it
at the pointer, and the bar's launcher segment opens it just under itself
(`LAUNCHER_DROP`); `ArchDesktop` holds where, as a `Point`, or `null` when it
is closed.

- **The dialog:** a modal `<dialog>` still, for Escape, the focus trap and the
  inert desktop, but transparent and covering the whole screen with no veil.
  The menus are placed on it, so a click or right-click off them lands on the
  dialog itself and closes it. A resize closes it too.
- **On screen:** `placeMenu` (`src/utils/menuPlacement.ts`, pure, tested)
  hangs the menu down and right of its point and moves it back inside by
  exactly what would overlap an edge. `placeSubmenu` opens a submenu to the
  right of the menu, or to the left when the right has no room, with its first
  choice level with the row that opened it. Both measure in a layout effect,
  so nothing paints off screen.
- **Keys:** there is no search box. ↑/↓ (wrapping), Home and End move,
  Enter or Space runs an app, a letter jumps to the next row starting with it
  (accents folded, so "j" finds jīzǐ), and Esc closes.

The theme and the wallpaper are both picked in the **launcher**, not by an app.

- **The rows:** the last rows of the menu, **Themes ›** and **Wallpapers ›**,
  sit below a hairline.
- **Opening one:** hovering the row opens its `PickerMenu` beside it without
  taking the keys; Enter, Space, → or a click opens it and moves the keys in.
  Hovering an app row closes it again.
- **Each choice shows itself** at the end of its row, through `PickerMenu`'s
  `aside`, as a small icon (`subjectIconUrl` in `wallpaper.ts`): a theme is
  the current subject in that theme's colour, a wallpaper its subject in the
  current theme's. The icon is the subject's own markup cropped to
  `SUBJECT_FRAME`, filled and lined in the primary: the logo colour reads on
  the wallpaper only by its white outline and glow, which are too thin at icon
  size.
- **Browsing:** moving the highlight changes nothing on the desktop; there is
  no preview.
- **Picking:** Enter or a click applies the choice and closes the launcher.
- **Going back:** Esc or ← closes the submenu and gives the keys back to the
  menu rather than closing it. That's why the list's Esc handler prevents the
  default, which would otherwise cancel the dialog.
- **Where they go:** apps never see either choice. Both go from `App` through
  `ArchDesktop` to the launcher and the wallpaper, and everything else reads
  the theme from CSS.

The circle reveal runs on any wallpaper change, whether theme or subject:
`Wallpaper` is keyed by the image URL, which `wallpaperUrl` and
`backgroundUrl` memoize. The reveal clips the whole layer, the image and the
cat's canvas together, and the old layer keeps its cat in the old colour.

**A theme change animates** over `THEME_TRANSITION` (0.8s).
- **Colours:** `registerThemeProperties` registers every `--theme-*` token
  with `CSS.registerProperty` as a `<color>`. An ordinary custom property is a
  string and can only switch. A registered one interpolates, so a single
  transition on `<html>` fades every border, pill and glyph that reads the
  palette through `var()`, with no transition rule of their own.
- **When the fade switches on:** `animateThemeChanges` sets that transition
  two animation frames after mount, so a page load never fades in from the
  registered defaults. A tab opened in the background doesn't get it until it
  is shown. Reduced motion skips it.
- **Wallpaper:** being an image, it can't interpolate, and it deliberately
  doesn't fade. `ArchDesktop`'s `Wallpaper` keeps the old image underneath and
  reveals the new one, once it has loaded, with a `clip-path` circle growing
  from the centre of the screen. The circle ends at 72%: a percentage radius
  is taken of the diagonal over √2, so reaching the corners takes 70.7%. The
  old image is dropped on `animationend`. Keep the keyframe's duration in step
  with `THEME_TRANSITION`.

The choice is kept in **`localStorage`** (`homepage.theme.v1`), not the
session. The window layout deliberately ends with the visit, but a theme is a
preference, so a new visit comes back to it. `App` applies it in a layout
effect, so the first paint is already in the stored theme.

### SEO

The site is one URL whose content only exists once React runs, so the build
gives crawlers what they need without it. None of it is written by hand:

- **The site's address** is `public/CNAME`, the file GitHub Pages already
  needs for the custom domain. `seoPlugin` (`src/services/seo.ts`) reads it,
  and fails the build if it is missing, rather than keeping a second copy.
- **`<head>`:** `seoPlugin` injects the description, canonical URL, Open Graph
  and Twitter tags, and schema.org `WebSite` + `Person` JSON-LD. What they say
  lives in the `seo` export of `vscode_website.config.ts`, so a new job or
  account is an edit there, not in `index.html`. It also sets `theme-color`
  and an `apple-touch-icon` (`public/apple-touch-icon.png`, since iOS skips
  SVG favicons).
- **Title:** `pageTitle` (50–60 characters, what a search result shows uncut)
  is the `<title>`, `og:title`, `twitter:title` and the prerender's `<h1>`,
  with the description (about 125 characters) as a `<p>` under it.
  `websiteTitle` stays the short name in the search bar: the open-folder
  plugin writes it into `<title>` and the `<h1>`, and `seoPlugin`'s
  `transformIndexHtml` runs `order: "post"` to replace both (`applyTitle`).
- **`robots.txt` and `sitemap.xml`** are emitted by the same plugin at build
  time; neither is in `public/`. The sitemap's `lastmod` is the date of the
  last commit to touch the open folder, which is why the deploy workflow checks
  out with `fetch-depth: 0` — a shallow clone would date it by whatever commit
  happened to be HEAD, or not at all.
- **`public/og-image.png`** is committed. The current one is a hand-taken
  screenshot of kitty, stretched to 1200×630, so re-running the generator
  replaces it with the old view. The generator:
  `npm run generate:og` (`scripts/generate-og-image.ts`) starts its own Vite
  server on a spare port, lays out the desktop (teal over the cat, Codium on
  the README with its sidebar collapsed, alone and tiled) and captures
  1200×630 with headless Chromium over the DevTools protocol. Re-run it when
  the desktop's look changes.
- **The open folder, prerendered:** `src/services/prerender.ts` renders every
  markdown file into `#root` as plain HTML, from the open-folder plugin's
  `transformIndexHtml`. React replaces it on mount, and until then `.prerender`
  (in `index.html`'s own `<style>`) hides it the way screen-reader text is
  hidden. Anything that would fetch while the page loads is dropped: images
  become their alt text, and videos, styles and scripts go. Links between files
  are unlinked, since a file has no URL a crawler could follow.
- **Tested on the real build:** `src/services/seo.integration.test.ts` builds
  the site (about a second) into a temp folder and checks `dist` the way a
  crawler reads it: one title of 30–60 characters, one description of
  70–160, one canonical URL that `og:url` and `404.html` agree with, every
  image and feed a tag names emitted at its declared size, and the robots
  file, sitemap, feed and prerender consistent with them. A config change
  that breaks one of those rules fails `npm test`, and so the deploy.

### RSS feed

`rssPlugin` (`src/services/rss.ts`) emits `rss.xml` from the `blog` folder
(`rss` in `vscode_website.config.ts`). A post has no frontmatter: its title is
the first `# heading`, its date the last commit, and its description what it
says in a comment of its own, anywhere in the post:

```html
<!-- description: Why I learn languages, and how far I got with each. -->
```

The page doesn't show the comment (the viewer and the prerender both drop
it). A post without one has no `<description>` in the feed; the text is not
guessed, because posts here often open with a `<style>` block.

### Homelab diagram (`src/components/infra-diagram.ts`)

`<infra-diagram>` is a custom element (registered in `main.tsx`) that draws the
homelab as a three.js scene: things on a grid, Docker and tailnet plates,
arrows, and scripted scenes of little 3D packets; under it a legend of the
containers. three is imported on first use, so it stays out of the main
bundle. Its models share `tv-model.ts` with `<tv-card>`. Changing the layout
is editing the tables at the top of the file (`GRID`, `THINGS` with `repo` and
`about`, `LOGOS`, `ZONES`, `LINKS`, `SCENES`); logos live in `public/projects/infra/`.
It renders at 30 fps only while on screen and not paused, hit-tests the
pointer only when it moves, and holds still under reduced motion. The legend's
pictures are the container models rendered once into images. How it works,
how to reuse it elsewhere and what bit while building it: the skill
`skills/software-development/3d-infra-diagram/SKILL.md` in the pufferfish
knowledge base, with the code. Test it in a real browser, and after an edit
`location.reload()`: navigating to the same hash URL keeps the old scene
running.

### Awards (`src/utils/awards.ts`, `awardStore.ts`)

Trophies for exploring, shown on `Awards.md` (beside the README) and announced by a
toast. `awards.ts` is pure: the `AWARDS` table and the reducers (`unlock`,
`see`). A progress award names a set (`apps`, `closed`, `commands`, `themes`,
`wallpapers`, `languages`) and is earned when the set holds its whole goal.
`pages` is counted too, with no award of its own: Fine print reads it.
A secret one shows its name and its `hint` until earned. `completionist` comes
with the last of the others.

`awardStore.ts` keeps the visitor's state in `localStorage`
(`homepage.awards.v1`), so awards outlast the visit. Readers subscribe as they
do to the debugger. The goals are built from the real lists (`PROGRAMS`,
`APP_IDS`, `THEME_IDS`, the built tree), so a new command or page raises the
count by itself. They are built on first use, not at import, because the kitty
programs import the store and the cycle would otherwise hit `PROGRAMS` before
it exists.

Adding an award is a row in `AWARDS` plus one `unlock("id")` where it happens.
Pages, apps and kitty programs on screen are counted in `App`'s desktop
effect (`earnFromDesktop`), not in each app. Kdenlive's arg moves while it
plays, so it does not count as reading a page. Explorer's `closed` is counted in
the window handle's `close`, so a window pushed out by a new one does not count.

Two secrets are hidden commands rather than hooks in an app:

- **Typo** is `sl` (`programs/sl.tsx`, Toyoda Masashi's train, his notice kept
  as its licence asks). `hidden` keeps it out of `help`, Tab and the Nerd goal.
- **Inspector 2** is `award()` in the browser's own console, which
  `consoleAward.ts` announces at startup. A page cannot detect DevTools opening
  reliably, so it rewards using the console instead.

- **The page is markdown, not HTML.** An `.html` page runs in a null-origin
  sandboxed iframe and cannot read `localStorage`. `<award-list>`
  (`src/components/award-list.ts`) is a custom element like `<url-state>`, so it
  reads the store directly. It ignores the copy inside `.prerender`, or
  every first load would earn Trophy cabinet.
- **The toast** (`AwardToasts.tsx`) is a manual popover, so it paints over a
  maximized window and the launcher's modal dialog. It is shown again for each
  card, which puts it back on top. Clicking it opens the Awards page in the
  focused editor or a new one. The chime is the bell's (`src/utils/chime.ts`),
  and stays quiet before the visitor's first click or key, since a context
  started then would be suspended for good.

### Build output

`vite.config.ts` splits the bundle so that no chunk passes Vite's 500 kB
warning and the libraries stay cached across deploys:

- **`react`** and **`vendor`** (`build.rolldownOptions.output.codeSplitting`):
  React, then every other package the first screen needs (the markdown
  pipeline, mostly). The site's own code is the `index` chunk.
- **Lazy packages stay out of `vendor`:** `LAZY_PACKAGES` lists the packages
  only ever imported dynamically, Shiki (and its regex engine) and eruda. A
  group captures a module however it is imported, so a lazy package missing
  from that list would be pulled into `vendor` and load with the page. Add any
  new dynamically imported package there.
- **Shiki is dynamic:** `highlighter.ts` imports `shiki/core` and its engine
  with `import()`, so they are chunks of their own. `highlighterReady` still
  starts loading with the page, and `FileView` awaited it already.
- **eruda's `eval`:** its console evaluates what is typed into it, so the
  build's direct-`eval` warning for `node_modules/eruda` is filtered in
  `onLog`. Any other `eval` still warns.
- **Config imports carry `.ts`:** `vite.config.ts` and everything it imports
  name their imports with the extension, which Vite's upcoming native config
  loader requires.

### Static assets

VSCode icons are in `public/images/` and referenced as `/images/<name>`. The project uses dark-variant SVGs (`*-dark.svg`) for folder and document icons, and `forward-tb.png` (rotated via CSS) as the expand/collapse caret.

### Styling

All component styles are in `src/App.css` using CSS custom properties defined at `:root` (colours, font, line height). `src/index.css` contains only the global box-sizing reset and `html/body/root` height rules. There is no CSS module or styled-components setup — class names are prefixed `vscode-` by convention.

## Keeping documentation in sync

When changing any of the following, update **all** listed locations together:

### Known placeholders (`$open_file`, `$root_folder_name`, etc.)
- `src/utils/pluginHelpers.ts` — `KNOWN_PLACEHOLDERS` array
- `src/utils/pluginHelpers.ts` — `resolveConfigSearchBarText()` (add/remove build-time replacement)
- `src/utils/searchBarText.ts` — `resolveSearchBarText()` (add/remove runtime replacement)
- `src/services/FilesConverterService.ts` — the unknown-placeholders warning text in `buildStart()`
- `documentation/CONFIGURATION.md` — the placeholders table under `searchBarText`

### Plugin options (`folderPath`, `searchBarText`, `faviconPath`, etc.)
- `src/services/FilesConverterService.ts` — `OpenFolderPluginOptions` interface
- `src/services/FilesConverterService.ts` — destructuring defaults in `openFolderPlugin()`
- `src/services/FilesConverterService.ts` — validation warnings/errors in `buildStart()`
- `src/services/types.ts` — the `MenuItem` / `CustomActivity` shapes an option carries
- `src/vite-env.d.ts` — the `virtual:open-folder-config` declaration
- `documentation/CONFIGURATION.md` — the Options section (add/remove/update the option's entry)

Note: `documentation/CONFIGURATION.md` does not exist in this fork; skip it.

### The desktop shape (`Desktop`, `WorkspaceRecord`, `WindowRecord`)
- `src/utils/desktop.ts` — the types, the reducers, `repairDesktop`, `WORKSPACE_COUNT`, `WORKSPACE_LANGUAGES`, `MAX_WINDOWS`
- `src/utils/session.ts` — the shape validation, and `SESSION_KEY` (bump it whenever the stored shape changes)
- `src/utils/urlState.ts`, `src/utils/urlState.test.ts` — the hash encoding and the push-or-replace rule
- `src/utils/desktop.test.ts` — the reducer and invariant cases
- `src/utils/session.test.ts` — the round-trip and rejection cases
- `CLAUDE.md` — the Desktop state section above

### The themes (`blue`, `teal`, …, the `--theme-*` tokens)
- `scripts/generate-themes.ts` — `SOURCES`, and the token list in `tokensFor()`
- `src/themes/palettes.ts` — regenerate with `npm run generate:themes`, never edit
- `src/themes/theme.test.ts` — the theme ids, and blue's pinned values and the default
- `src/themes/subjects.ts` / `subjects.test.ts` — the wallpaper subjects and their ids
- Every stylesheet that reads a token, when one is renamed or removed
- `CLAUDE.md` — the Themes section above

### The cat (`src/cat`)
- `scripts/sync-cat.ts` — the files it copies, and the `export` it appends
- `src/cat/catEngine.js`, `src/cat/rig.json` — re-run `npm run sync:cat`, never edit
- `src/cat/catEngine.d.ts` — when the site uses more of the engine, or its frame shape changes
- `src/cat/wallpaperCat.ts` — the `wallpaper` pose, when the rig renames a part or variant; `lookPose`, when the engine's tracked-pose fields change
- `src/components/Waybar.tsx` — keep `data-launcher` on the segment the cat looks at
- `src/themes/subjects.ts` — `catPlacement`, when the drawing in `DRAWINGS` moves
- `CLAUDE.md` — "The cat moves" in the Themes section above

### The phone switch (640px)
- `src/utils/phone.ts` — `PHONE`
- Every `@media (max-width: 640px)` — `grep -rn "max-width: 640px" src`; the
  container steps at 480px in `Btop.css` and `Kdenlive.css` follow the window instead
- A new app — its own phone rules, and a drawer if it has a side pane
- `CLAUDE.md` — the Phone layout section above

### The app registry (`editor`, `browser`, …)
- `src/apps/ids.ts` — `APP_IDS`, `DEFAULT_APP`
- `src/apps/icons.ts` — `APP_ICONS`, `APP_NAMES`
- `src/apps/registry.tsx` — `APPS` and the launcher's `LAUNCHABLE` rows
- `src/apps/icons.ts` — `PROGRAM_ICONS`, for a kitty program with a launcher row
- `src/apps/kitty/programs/index.tsx` — `PROGRAMS`, kitty's commands
- `src/apps/kitty/programs/manuals.ts` — `MANUALS`, one short page per command for `man`
- `src/apps/kitty/programs/btop.tsx` — `PROCESSES`, each app as btop lists it
- `src/apps/types.ts` — the `AppDefinition` / `WindowHandle` contract
- `src/utils/session.ts` — bump `SESSION_KEY` when an app id is renamed or dropped
- `src/utils/desktop.test.ts`, `src/utils/session.test.ts` — cases naming an app id
- `CLAUDE.md` — the Apps section above

### Supported file types (`.py`, `.rs`, `.vue`, etc.)
- `src/services/types.ts` — `FileType` union type (`image` only for added files)
- `src/utils/fileFilter.ts` — what a visitor may add, and as which type
- `src/services/fileIcon.ts` and `src/utils/shellCommands.ts` — the explorer's and `ls`'s icons
- `src/services/FilesConverterService.ts` — `getFileType()` switch statement
- `src/services/FilesConverterService.ts` — `fileTypeToShikiLang` map

### Demo videos (`public/projects/arch/`, `public/projects/nixos/`)

Each is a `demo.mp4` plus a `thumbnail.webp`, embedded in its project page as
`<video … poster="projects/nixos/thumbnail.webp"><source src="projects/nixos/demo.mp4">`. The NixOS one is the live
desktop recorded on a virtual 1920×1080 output (72 s, 60 fps, 12.6 MB), so none of the author's own windows
are filmed; the bar's streamer mode masks the network name and user@host in it. How to re-record it, and
what it changes on the author's session, is in the knowledge vault: `reference/Recording the Desktop on a
Virtual Output.md` and the skill `skills/software-development/record-desktop-demo/`. Check the frames for
anything private before committing a new video: the launcher menu shows shell history and was left out.

### Badges (`public/ui/badges/`)

The badges are SVGs generated by shields.io and saved here: `curl -o public/ui/badges/<name>.svg
"https://img.shields.io/badge/<Text>-<hex colour>?logo=<simple-icons slug>&logoColor=white"`, then
`![<Text>](ui/badges/<name>.svg)` in a page. Use `curl`: shields.io answers Python's default `urllib` user
agent with 403. A tool without a simple-icons slug (Quickshell has none) takes its own logo as a data URI,
`logo=` + the percent-encoded `data:image/svg+xml;base64,…` of an all-white SVG, as `quickshell.svg` does
(the logo from quickshell.org/favicon.svg without its green frame, on its own green, `359757`).

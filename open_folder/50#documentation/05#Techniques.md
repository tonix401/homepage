## Techniques

### Build

#### Folder as a module

A Vite plugin reads `open_folder/` at build time and serves it as a virtual module. The same plugin fails the build on a broken internal link and writes the Markdown as static HTML into `#root` for crawlers. [FilesConverterService.ts](https://github.com/tonix401/homepage/blob/main/src/services/FilesConverterService.ts) · [prerender.ts](https://github.com/tonix401/homepage/blob/main/src/services/prerender.ts)

<img class="tk-img tk-small" src="techniques/open_folder.webp" alt="open folder in real vscode">


```ts
{
  name: "open-folder",
  resolveId: (id) => (id === "virtual:open-folder-files" ? "\0" + id : undefined),
  load: (id) => (id === "\0virtual:open-folder-files" ? `export default ${JSON.stringify(tree)}` : undefined),
}
```

---

#### SPA on GitHub Pages

GitHub Pages serves `404.html` for any path it does not have. A copy of `index.html` under that name turns a stale URL into the app. [vite.config.ts](https://github.com/tonix401/homepage/blob/main/vite.config.ts)

```ts
closeBundle() { copyFileSync(resolve(outDir, "index.html"), resolve(outDir, "404.html")); }
```

---

### In the browser

#### Files in the page

Visitors get a small file system: `curl`, drag and drop, `mkdir`, `cp`, `mv` and `rm`. The built tree and their additions merge into one store, and every app reads it the same way. So a new file appears in the explorer, in `ls` and in jīzǐ at once. [fileStore.ts](https://github.com/tonix401/homepage/blob/main/src/utils/fileStore.ts) · [fileManager.ts](https://github.com/tonix401/homepage/blob/main/src/utils/fileManager.ts)

<img class="tk-img" style="max-width:517px" src="techniques/files.webp" alt="ls in kitty: the site's folders are root's and sticky, drwxrwxrwt">

```ts
export const useTree = () => useSyncExternalStore(subscribe, getTree, getTree);
```

- **Linux rules.** The site's files belong to root, and its folders are sticky like `/tmp`: anyone may add, only the owner may remove. Errors read like Linux's: `Permission denied`, `Operation not permitted`.
- **Storage.** Bytes go to IndexedDB under `[tab, path]`, with the tab's id in `sessionStorage`. A reload keeps them, and a new tab starts clean. Each tab gets 50 MB.

```ts
req.onupgradeneeded = () => req.result.createObjectStore("files", { keyPath: ["tab", "path"] });
```

---

#### Scrolling window strip

Windows sit in one row that is wider than the screen, like the niri compositor. One window fills it, two or more take half each, and a new one pushes the strip left. [ArchStrip.tsx](https://github.com/tonix401/homepage/blob/main/src/components/ArchStrip.tsx)

- It is a real `overflow-x` scroll container, not a translated row. So trackpad, Shift + wheel, touch and keys scroll it for free.
- Focusing a window scrolls only if it is cut off, and only as far as needed. The target is computed from where the column will end up, because widths may still be animating.
- Focus follows the mouse on `mousemove`, not `mouseenter`. A window that slides under a still cursor was never pointed at, so it must not steal focus.

```css
.arch-column {
  /* --strip-fraction: 1 for one window, 0.5 for more */
  flex: 0 0 calc(var(--strip-fraction) * (100% + var(--strip-gap)) - var(--strip-gap));
}
```

---

#### State in the URL

The whole desktop lives in the hash. So a link shares the layout, Back and Forward step through it, and a reload keeps it. The hash never reaches a server, which suits a static site with no paths to answer. [desktopHash.ts](https://github.com/tonix401/homepage/blob/main/src/utils/desktopHash.ts) · [urlState.ts](https://github.com/tonix401/homepage/blob/main/src/utils/urlState.ts)

Your address bar right now, decoded. It updates as you open windows or switch workspaces:

<url-state></url-state>

| Item | Meaning |
| --- | --- |
| `1` | format version: a link of another version names no desktop |
| `"en"`, `0`, `1` | numerals, fullscreen, workspace on screen |
| `[n, focus, windows]` | per workspace: number, focused index (`-1`: none), windows left to right |
| `[id, app, arg]` | per window: a stable id for Back, the app, and its file or program |

---

#### Sandboxed previews

HTML files render in a `srcdoc` iframe without `allow-same-origin`, so scripts run with a `null` origin. A script put in front of the page turns link clicks into messages. [FileView.tsx](https://github.com/tonix401/homepage/blob/main/src/components/FileView.tsx)

```js
// <iframe sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcdoc="…">
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a) return;
  e.preventDefault();
  parent.postMessage({ navigate: a.getAttribute("href") }, "*");
});
```

- **Works:** scripts, canvas, WebGL, audio, `fetch` to CORS servers, popups, `postMessage`.
- **Blocked:** storage and cookies (they throw), the site's DOM, `alert`, forms, camera and clipboard.
- Linked stylesheets are inlined first, because a `null`-origin frame cannot fetch them.
- Files visitors add are stricter: HTML is refused, and their Markdown gets no raw HTML.

---

#### JavaScript in Markdown

A `<script>` that React creates never runs. A custom element does, so Markdown with `rehype-raw` only needs the tag. [tv-card.ts](https://github.com/tonix401/homepage/blob/main/src/components/tv-card.ts)

```ts
class TvCard extends HTMLElement {
  connectedCallback() { /* import("three") and draw into this */ }
}
if (!customElements.get("tv-card")) customElements.define("tv-card", TvCard);
```

Used for the 3D TVs and homelab diagram, and the live URL block above. Inline `onclick="…"` is just a string to React, so it never runs either.

---

#### File type detection

An added file is judged by its first bytes, not its name, so a renamed `.html` cannot pass as a picture. HTML is refused outright. [fileFilter.ts](https://github.com/tonix401/homepage/blob/main/src/utils/fileFilter.ts)

```ts
const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
```

---

#### Load from lag

<img class="tk-img tk-small" src="techniques/cpu.webp" alt="CPU load in the bar">

A page cannot read the machine's CPU. It can measure how late its own timer fires, which is how busy its main thread is. [systemStats.ts](https://github.com/tonix401/homepage/blob/main/src/utils/systemStats.ts)

```ts
let last = performance.now();
setInterval(() => {
  const now = performance.now();
  lags.push(Math.max(0, now - last - 100)); // ms the event loop owed us
  last = now;
}, 100); // load = sum of the last second's lags / 1000
```

Drop the samples while `document.hidden`, because background tabs throttle timers. Timing a fixed workload instead measures CPU frequency scaling, not load.

---

### Drawing

#### Genie close

React detaches a deleted subtree's top node but leaves it intact. So the closed window's own DOM is put back under `<body>` as an `inert` ghost, cut into 10 bands, and each band is warped with `matrix3d`. [genie.ts](https://github.com/tonix401/homepage/blob/main/src/utils/genie.ts)

- Sample 120 keyframes with `easing: "step-end"`. Blending two `matrix3d`s tears the bands apart at their seams.
- Scroll offsets reset when a node leaves the document, so record them before the close.

---

#### Material You themes

Each theme is one source colour, expanded by matugen into a full palette. The tokens become CSS variables on `:root`, and every app reads those. [generate-themes.ts](https://github.com/tonix401/homepage/blob/main/scripts/generate-themes.ts)

<img class="tk-img" src="techniques/themes.webp" alt="The same desktop in all five themes, one slice each">

```sh
matugen color hex "#0027a3" --dry-run -m dark -j hex
```

Keep `--dry-run`. Without it matugen also runs your own templates and re-themes the machine it runs on.

---

#### One cat, two engines

The wallpaper cat's animation engine is plain ES2017, without `?.` or `??`. So the same file runs in the browser and in Quickshell's QML JavaScript engine on my real desktop. [catEngine.js](https://github.com/tonix401/homepage/blob/main/src/cat/catEngine.js)

<img class="tk-img tk-small" src="techniques/cat.webp" alt="The wallpaper cat">

```js
var st = CatEngine.create(rig, "neutral");
var frame = CatEngine.step(st, dt); // part matrices, paths and opacities
```

<style>
  .tk-img { display: block; max-width: min(100%, 680px); height: auto; border: 1px solid #3c3c3c; border-radius: 8px; margin: 12px 0; }
  .tk-small { max-width: min(100%, 360px); }
  .vscode-md-area:has(.tk-img) h4 { font-size: 1.35em; margin-top: 1em; }
  .vscode-md-area:has(.tk-img) h3 { font-size: 1.9em; }
</style>

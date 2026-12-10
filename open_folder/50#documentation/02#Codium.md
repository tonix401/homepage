## Codium

Codium is a read-only VSCode. It is the window the site opens on, and the one the NixOS logo in the bar brings back.

---

#### Title bar

- **Menu:** Github, Projects, Imprint and Privacy Policy. On a phone they fold behind ☰.
- **Quick Open:** the search box in the middle. It finds files by name (fuzzy, like VSCode) and by content. Focus it with **Ctrl+P**.
- **Toggle Primary Side Bar:** shows or hides the sidebar, like **Ctrl+B**.
- **Maximize / Restore** and **Close.**

#### Activity bar

The icons down the left side. Clicking the active icon again hides the sidebar.

- **Explorer:** the file tree. Click a folder to open or close it, and a file to open it.
- **Search:** finds text in every file, grouped by file. **Ctrl+Shift+F** opens it.
  - **Alt+C** Match Case, **Alt+W** Whole Word, **Alt+R** Regular Expression.
  - Click a match to open its file.
- **Source Control:** every commit of this site's own repository, drawn as VSCode's graph. Each row links to the commit on GitHub.
- **Run and Debug:** starts [Eruda](https://github.com/liriliri/eruda), a DevTools that the page draws itself. It docks on the right with Elements, Console, Network and more.
  - **Hide Debugger** puts it away and keeps it running.
  - **Stop Debugging** or its close button stops it.
- **Public:** every file the site serves from `public/`, each linking to its URL.
- **Extensions:** a small surprise.

#### Editor

- **Tabs and breadcrumb** above the file, like VSCode.
- **Syntax highlighting** by [Shiki](https://shiki.style), in VSCode's colours, for many languages.
- **Preview / Code:** Markdown and HTML files open as a preview. The button in the tab bar switches to the source and back.
- **Links between files** open the other file in the same window.
- **Images and videos** in Markdown pages are shown inline.
- **Status bar:** the file type, the line count and the encoding.

#### Keys

Only the focused window answers them:

| Key | Action |
| --- | --- |
| Ctrl+P | Quick Open |
| Ctrl+B | toggle the sidebar |
| Ctrl+Shift+F | Search |
| Alt+C / Alt+W / Alt+R | Search toggles |

---

Codium keeps the VSCode dark colours whatever theme you pick, like a real app that ignores your desktop theme. Only links and inline code in Markdown take the theme's colours.

Each Codium window is its own editor: two side by side keep their own sidebar, folders and search.

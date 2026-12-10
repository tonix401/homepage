## Codium

A read-only VSCode, and the window the site opens on. The NixOS logo in the bar brings it back.

<div class="cd-shots">
<figure><img src="docs/hello.webp" alt="Search for hello, one result in README.md"><figcaption><b>Search</b> · Ctrl+Shift+F</figcaption></figure>
<figure><img src="docs/git.webp" alt="The commit graph of this site's repository"><figcaption><b>Source Control</b> · this repo's commits</figcaption></figure>
<figure><img src="docs/debug.webp" alt="Run and Debug: there are no bugs on this website"><figcaption><b>Run and Debug</b> · DevTools in the page</figcaption></figure>
</div>

---

- **Explorer, Search, Source Control:** the files, full-text search (Alt+C / W / R for case, word, regex) and the repo's commit graph, each row linking to GitHub.
- **Run and Debug:** starts [Eruda](https://github.com/liriliri/eruda), DevTools that the page draws itself.
- **Public:** every file in `public/`, linked. **Extensions:** a surprise.
- **Editor:** tabs, breadcrumb and [Shiki](https://shiki.style) highlighting. Markdown and HTML open as a preview, and the tab bar button switches to the source.

| Key | Action |
| --- | --- |
| Ctrl+P | Quick Open, by name or content |
| Ctrl+B | toggle the sidebar |
| Ctrl+Shift+F | Search |

Each Codium window keeps its own sidebar and search. It stays in VSCode's dark colours, whatever theme you pick.

<style>
.cd-shots { display: flex; flex-wrap: wrap; gap: 12px; margin: 12px 0; }
.cd-shots figure { margin: 0; }
.cd-shots img { display: block; width: 220px; max-width: 100%; height: auto; border: 1px solid #3c3c3c; border-radius: 8px; }
.cd-shots figcaption { font-size: 0.85em; opacity: 0.8; margin-top: 4px; }
</style>

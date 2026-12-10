## <a href="https://github.com/tonix401/homepage" target="_blank" rel="noopener noreferrer">tomweise.dev</a>

![React](ui/badges/react.svg)
![TypeScript](ui/badges/typescript.svg)
![Vite](ui/badges/vite.svg)
![NixOS](ui/badges/nixos.svg)
![Claude](ui/badges/claude.svg)

<video width="100%" controls loop muted preload="none" poster="projects/this_website/thumbnail.webp">
  <source src="projects/this_website/demo.mp4" type="video/mp4">
  Your browser does not support the video tag.
</video>

---

This website: my NixOS desktop, rebuilt in the browser. Six apps, one folder of files, and no server.

- a `Waybar`-style bar with workspaces, a launcher, colour themes and wallpapers
- windows in a scrolling strip, like my `Hyprland` setup
- `Codium`, `kitty`, `Chromium`, `Obsidian`, `Kdenlive` and `imv`, each showing the same files
- a real shell in `kitty`, with `fastfetch`, `btop` and a yazi-style file manager
- the whole desktop in the URL, so a link opens exactly what you see

It grew out of my [VSCode Website](<VSCode Website.md>). A Vite plugin reads the files at build time, so the site is fully static.

---

<a href="../documentation/Overview.md" class="learnmore">Read the documentation</a>
<a href="https://github.com/tonix401/homepage" target="_blank" rel="noopener noreferrer" class="learnmore">Check it out on GitHub</a>

<style>
  .learnmore {
    display:inline-block;
    margin-right:0.5rem;
    padding:0.4rem 1.6rem 0.4rem 1.2rem;
    background:#343434;
    color:#fff;
    border-radius:4px 1em 1em 4px / 4px 50% 50% 4px;
    corner-shape:round bevel bevel round;
    text-decoration:none;
    font-weight:600;
  }
  .learnmore:hover{
    background: #434343;
  }
</style>

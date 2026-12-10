<style>
  .cards {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-around;
    gap: 24px;
  }
  .learnmore {
    display: flex;
    flex: 0 1 30%;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    color: #fff;
    text-decoration: none;
    font-weight: 600;
    font-size: 1.15em;
    text-align: center;
  }
  tv-card {
    aspect-ratio: 1;
    transition: transform 0.2s;
  }
  .learnmore:hover tv-card {
    transform: translateY(-4px);
  }
  .md-image {
    max-width: 680px
  }
  #also-try {
    display: inline-block;
    position: absolute;
    right: -250px;
    top: 50px;
    font-family: "Press Start 2P", "Minecraftia", monospace;
    font-size: 16px;
    font-weight: 400;
    color: #ffff55;
    text-shadow: 2px 2px 0 #3f3f15;
    white-space: nowrap;
    transform: rotate(-20deg);
  }
  .contact {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px 44px;
  }
  .contact a {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--theme-primary, #4fc1ff);
    text-decoration: none;
    font-weight: 600;
    font-size: 1.15em;
  }
  .contact a:hover {
    text-decoration: underline;
  }
  .contact svg {
    flex: none;
    width: 18px;
    height: 18px;
  }
  #tom-title-text {
    position: relative;
    display: inline-block;
    max-width: 100%;
  }
</style>

<h1 id="tom-title">
  <span id="tom-title-text">
    <a href="https://github.com/tonix401" target="_blank" rel="noopener noreferrer">
      Hello there, I'm Tom
    </a>
    <a id="also-try" href="https://julianthaesler.com">also try julianthaesler.com!</a>
  </span>
</h1>

Behold! my stuff ...

![Github](ui/badges/github.svg)
![GitHub Copilot](ui/badges/copilot.svg)
![React](ui/badges/react.svg)
![Zustand](ui/badges/zustand.svg)
![Claude](ui/badges/claude.svg)
![Git](ui/badges/git.svg)
![Vite](ui/badges/vite.svg)
![Visual Studio](ui/badges/visual-studio.svg)
![Entity Framework](ui/badges/entity-framework.svg)
![TypeScript](ui/badges/typescript.svg)
![VS Code](ui/badges/vscode.svg)
![Docker](ui/badges/docker.svg)
![Arch](ui/badges/arch-linux.svg)
![C#](ui/badges/csharp.svg)

I am mostly messing around with **TypeScript**, **React** and **Vite** (optionally with **React Router** and **Zustand**) in the frontend, <br> but I am also working on getting better with **C#**, **Entity framework** and Database stuff for the backend. <br>
In my free time I am also experimenting with different Linux distros. (ricing is fun)<br>

![cat](general/cat.gif)

---

<div class="cards">
  <a href="projects/Lidar.md" class="learnmore"><tv-card tilt="-14" color="#5b5e65" video="ui/tv/lidar.mp4"></tv-card>LiDAR</a>
  <a href="projects/NixOS Configs.md" class="learnmore"><tv-card tilt="12" color="#6e7076" video="ui/tv/nixos.mp4"></tv-card>Nix Configs</a>
  <a href="projects/Homelab.md" class="learnmore"><tv-card tilt="-10" color="#4c5058" video="ui/tv/homelab.mp4"></tv-card>Homelab</a>
  <a href="projects/Monster Counterr.md" class="learnmore"><tv-card tilt="15" color="#666462" video="ui/tv/monster-counterr.mp4"></tv-card>Monster Counterr</a>
  <a href="projects/DnD CLI.md" class="learnmore"><tv-card tilt="-12" color="#5f6168" video="ui/tv/dndcli.mp4"></tv-card>DnD CLI</a>
  <a href="projects/Wake PC.md" class="learnmore"><tv-card tilt="10" color="#52555c" image="projects/tinynator/tinynator.webp"></tv-card>Wake PC</a>
</div>

<br>

---

<br>

<div class="contact">
<a href="/rss.xml" target="_blank" rel="noopener noreferrer"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="19" r="2.5"/><path d="M2.5 9.5v3.2a8.8 8.8 0 0 1 8.8 8.8h3.2A12 12 0 0 0 2.5 9.5Zm0-6.5v3.2a15.3 15.3 0 0 1 15.3 15.3H21A18.5 18.5 0 0 0 2.5 3Z"/></svg>RSS Feed</a>
<a href="mailto:mail@tomweise.dev"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18v14H3z"/><path d="m3 5 9 8 9-8"/></svg>EMail</a>
<a href="Awards.md"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.2 13.9 7 23l5-3 5 3-1.2-9.1"/></svg>Awards</a>
</div>

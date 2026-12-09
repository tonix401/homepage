<style>
  .cards {
    display: flex;
    flex-wrap: nowrap;
    justify-content: space-around;
    gap: 24px;
  }
  .learnmore {
    display: flex;
    flex: 0 1 232px;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    color: #fff;
    text-decoration: none;
    font-weight: 600;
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

![Github](badges/github.svg)
![GitHub Copilot](badges/copilot.svg)
![React](badges/react.svg)
![Zustand](badges/zustand.svg)
![Claude](badges/claude.svg)
![Git](badges/git.svg)
![Vite](badges/vite.svg)
![Visual Studio](badges/visual-studio.svg)
![Entity Framework](badges/entity-framework.svg)
![TypeScript](badges/typescript.svg)
![VS Code](badges/vscode.svg)
![Docker](badges/docker.svg)
![Arch](badges/arch-linux.svg)
![C#](badges/csharp.svg)

I am mostly messing around with **TypeScript**, **React** and **Vite** (optionally with **React Router** and **Zustand**) in the frontend, <br> but I am also working on getting better with **C#**, **Entity framework** and Database stuff for the backend. <br>
In my free time I am also experimenting with different Linux distros. (ricing is fun)<br>

![cat](general/cat.gif)

---

<div class="cards">
  <a href="projects/Wake PC.md" class="learnmore"><tv-card tilt="-14" color="#5b5e65" video="tv/wallpapers.mp4"></tv-card>Projects</a>
  <a href="blog/Language Learning.md" class="learnmore"><tv-card tilt="12" color="#6e7076" video="tv/languages.mp4"></tv-card>Languages</a>
  <a href="blog/Software.md" class="learnmore"><tv-card tilt="-10" color="#4c5058" video="tv/software.mp4"></tv-card>Software</a>
  <a href="/rss.xml" class="learnmore" target="_blank" rel="noopener noreferrer"><tv-card tilt="15" color="#666462"></tv-card>RSS Feed</a>
</div>

---

Other peoples cool websites

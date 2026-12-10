## <a href="https://github.com/tonix401/homepage" target="_blank" rel="noopener noreferrer">tomweise.dev</a>

![React](ui/badges/react.svg)
![TypeScript](ui/badges/typescript.svg)
![Vite](ui/badges/vite.svg)
![NixOS](ui/badges/nixos.svg)
![Claude](ui/badges/claude.svg)

This website: my NixOS desktop, rebuilt in the browser. Six apps, one folder of files, and no server.

---

<h4>The desktop</h4>
<div class="tw-desk">
  <div class="tw-bar">
    <span class="tw-seg tw-p tw-r"><svg viewBox="0 0 24 24"><path d="M23.32 13.16 24.00 11.98 23.33 10.83 20.20 10.82 21.78 8.11 20.42 5.79 14.57 15.92 17.27 15.91 18.87 13.15ZM16.65 22.38 18.02 22.38 18.68 21.23 17.13 18.51 20.26 18.52 21.58 16.18 9.89 16.18 11.25 18.51 14.44 18.52ZM18.67 2.78 17.98 1.60 16.65 1.60 15.08 4.30 13.52 1.58 10.83 1.61 16.68 11.73 18.02 9.39 16.43 6.63ZM9.56 5.48 7.35 1.62 5.98 1.62 5.32 2.77 6.87 5.49 3.74 5.48 2.42 7.82 14.11 7.82 12.75 5.49ZM5.33 21.22 6.02 22.40 7.35 22.40 8.92 19.70 10.48 22.42 13.17 22.39 7.32 12.27 5.98 14.61 7.57 17.37ZM5.13 10.85 0.68 10.84 0.00 12.02 0.67 13.17 3.80 13.18 2.22 15.89 3.58 18.21 9.43 8.08 6.73 8.09Z";"/></svg></span>
    <span class="tw-seg tw-s tw-r"><svg class="tw-line" viewBox="0 0 24 24"><path d="M9 3v2M15 3v2M9 19v2M15 19v2M3 9h2M3 15h2M19 9h2M19 15h2M5 5h14v14H5zM9 9h6v6H9z"/></svg><svg class="tw-line" viewBox="0 0 24 24"><path d="M3 7h18v10H3zM7 11v2M11 11v2M15 11v2M19 11v2"/></svg></span>
    <span class="tw-seg tw-t tw-r"><svg class="tw-line" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/></svg></span>
    <span class="tw-seg tw-h tw-r"><svg class="tw-line" viewBox="0 0 24 24"><path d="M3 5h18v14H3zM3 9h18"/></svg>README.md</span>
    <span class="tw-gap"></span>
    <span class="tw-seg tw-h tw-l"><svg class="tw-line" viewBox="0 0 24 24"><path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10 20a2 2 0 0 0 4 0"/></svg><svg class="tw-line" viewBox="0 0 24 24"><path d="M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 15h8"/></svg></span>
    <span class="tw-seg tw-t tw-l"><svg class="tw-line" viewBox="0 0 24 24"><path d="M7 7l10 10-5 4V3l5 4L7 17"/></svg><svg class="tw-line" viewBox="0 0 24 24"><path d="M2 9a16 16 0 0 1 20 0M5 13a11 11 0 0 1 14 0M8.5 16.5a6 6 0 0 1 7 0M12 20h.01"/></svg></span>
    <span class="tw-seg tw-s tw-l"><svg class="tw-line" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4zM17 8.5a5 5 0 0 1 0 7"/></svg><svg class="tw-line" viewBox="0 0 24 24"><path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg></span>
    <span class="tw-seg tw-p tw-l"><svg class="tw-line" viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2"/></svg>12:00</span>
  </div>
  <svg class="tw-wall-logo" viewBox="0 0 24 24"><path d="M23.32 13.16 24.00 11.98 23.33 10.83 20.20 10.82 21.78 8.11 20.42 5.79 14.57 15.92 17.27 15.91 18.87 13.15ZM16.65 22.38 18.02 22.38 18.68 21.23 17.13 18.51 20.26 18.52 21.58 16.18 9.89 16.18 11.25 18.51 14.44 18.52ZM18.67 2.78 17.98 1.60 16.65 1.60 15.08 4.30 13.52 1.58 10.83 1.61 16.68 11.73 18.02 9.39 16.43 6.63ZM9.56 5.48 7.35 1.62 5.98 1.62 5.32 2.77 6.87 5.49 3.74 5.48 2.42 7.82 14.11 7.82 12.75 5.49ZM5.33 21.22 6.02 22.40 7.35 22.40 8.92 19.70 10.48 22.42 13.17 22.39 7.32 12.27 5.98 14.61 7.57 17.37ZM5.13 10.85 0.68 10.84 0.00 12.02 0.67 13.17 3.80 13.18 2.22 15.89 3.58 18.21 9.43 8.08 6.73 8.09Z";"/></svg>
  <div class="tw-strip">
    <div class="tw-mini tw-code tw-focus">
      <div class="tw-code-top"><i></i><i></i><i></i><span></span></div>
      <div class="tw-code-body">
        <div class="tw-code-act"><i></i><i></i><i></i><i></i></div>
        <div class="tw-code-tree"><i style="width:70%"></i><i style="width:55%;margin-left:12%"></i><i style="width:60%;margin-left:12%" class="tw-sel"></i><i style="width:50%;margin-left:12%"></i><i style="width:65%"></i></div>
        <div class="tw-code-ed"><div class="tw-code-tab"></div><p><b style="width:18%;background:#569cd6"></b><b style="width:30%;background:#9cdcfe"></b></p><p><b style="width:12%;margin-left:8%;background:#c586c0"></b><b style="width:40%;background:#ce9178"></b></p><p><b style="width:25%;margin-left:8%;background:#dcdcaa"></b><b style="width:15%;background:#4ec9b0"></b></p><p><b style="width:35%;margin-left:16%;background:#6a9955"></b></p><p><b style="width:10%;background:#569cd6"></b></p></div>
      </div>
      <div class="tw-code-status"></div>
    </div>
    <div class="tw-mini tw-kitty">
      <div class="tw-k-line"><span class="tw-k-u">tom</span><span class="tw-k-d">~/projects</span><span class="tw-k-z">zsh</span></div>
      <div class="tw-k-out"><span style="color:#89b4fa">drwx</span> blog</div>
      <div class="tw-k-out"><span style="color:#89b4fa">drwx</span> documentation</div>
      <div class="tw-k-out"><span style="color:#a6e3a1">.rw-</span> README.md</div>
      <div class="tw-k-line"><span class="tw-k-u">tom</span><span class="tw-k-d">~</span><span class="tw-k-z">zsh</span></div>
      <div class="tw-k-cmd"><span style="color:#89b4fa">btop</span><span class="tw-k-cur"></span></div>
    </div>
  </div>
</div>

<a class="tw-more" href="../documentation/Techniques.md">Techniques →</a>

---

<h4>The apps</h4>
<div class="tw-apps">
  <a class="tw-app" href="../documentation/Codium.md">
    <div class="tw-mini tw-code">
      <div class="tw-code-top"><i></i><i></i><i></i><span></span></div>
      <div class="tw-code-body">
        <div class="tw-code-act"><i></i><i></i><i></i><i></i></div>
        <div class="tw-code-tree"><i style="width:70%"></i><i style="width:55%;margin-left:12%"></i><i style="width:60%;margin-left:12%" class="tw-sel"></i><i style="width:50%;margin-left:12%"></i><i style="width:65%"></i></div>
        <div class="tw-code-ed"><div class="tw-code-tab"></div><p><b style="width:18%;background:#569cd6"></b><b style="width:30%;background:#9cdcfe"></b></p><p><b style="width:12%;margin-left:8%;background:#c586c0"></b><b style="width:40%;background:#ce9178"></b></p><p><b style="width:25%;margin-left:8%;background:#dcdcaa"></b><b style="width:15%;background:#4ec9b0"></b></p><p><b style="width:35%;margin-left:16%;background:#6a9955"></b></p><p><b style="width:10%;background:#569cd6"></b></p></div>
      </div>
      <div class="tw-code-status"></div>
    </div>
    <b>Codium</b>
  </a>
  <a class="tw-app" href="../documentation/Kitty.md">
    <div class="tw-mini tw-kitty">
      <div class="tw-k-line"><span class="tw-k-u">tom</span><span class="tw-k-d">~/projects</span><span class="tw-k-z">zsh</span></div>
      <div class="tw-k-out"><span style="color:#89b4fa">drwx</span> blog</div>
      <div class="tw-k-out"><span style="color:#89b4fa">drwx</span> documentation</div>
      <div class="tw-k-out"><span style="color:#a6e3a1">.rw-</span> README.md</div>
      <div class="tw-k-line"><span class="tw-k-u">tom</span><span class="tw-k-d">~</span><span class="tw-k-z">zsh</span></div>
      <div class="tw-k-cmd"><span style="color:#89b4fa">btop</span><span class="tw-k-cur"></span></div>
    </div>
    <b>kitty</b>
  </a>
  <div class="tw-app">
    <div class="tw-mini tw-chrome">
      <div class="tw-ch-tabs"><span class="tw-ch-tab">Homelab.md</span></div>
      <div class="tw-ch-bar"><i>‹</i><i>›</i><i>↻</i><span>explore.tomweise.dev/projects/Homelab.md</span></div>
      <div class="tw-ch-marks"><i></i><i></i><i></i><i></i></div>
      <div class="tw-ch-page"><b></b><p style="width:90%"></p><p style="width:75%"></p><div class="tw-ch-img"></div><p style="width:85%"></p></div>
    </div>
    <b>Chromium</b>
  </div>
  <div class="tw-app">
    <div class="tw-mini tw-obs">
      <div class="tw-obs-ribbon"><i></i><i class="tw-on"></i></div>
      <svg class="tw-obs-graph" viewBox="0 0 160 90">
        <g stroke="#5a5a5a" stroke-width="0.8"><line x1="80" y1="45" x2="40" y2="25"/><line x1="80" y1="45" x2="120" y2="22"/><line x1="80" y1="45" x2="118" y2="68"/><line x1="80" y1="45" x2="45" y2="70"/><line x1="40" y1="25" x2="22" y2="15"/><line x1="40" y1="25" x2="20" y2="38"/><line x1="40" y1="25" x2="35" y2="8"/><line x1="120" y1="22" x2="142" y2="12"/><line x1="120" y1="22" x2="145" y2="32"/><line x1="118" y1="68" x2="140" y2="78"/><line x1="118" y1="68" x2="142" y2="58"/><line x1="45" y1="70" x2="25" y2="80"/><line x1="45" y1="70" x2="60" y2="84"/></g>
        <g fill="#b4b4b4"><circle cx="22" cy="15" r="2"/><circle cx="20" cy="38" r="2"/><circle cx="35" cy="8" r="2"/><circle cx="142" cy="12" r="2"/><circle cx="145" cy="32" r="2"/><circle cx="140" cy="78" r="2"/><circle cx="142" cy="58" r="2"/><circle cx="25" cy="80" r="2"/><circle cx="60" cy="84" r="2"/></g>
        <g fill="#a882ff"><circle cx="80" cy="45" r="4.5"/><circle cx="40" cy="25" r="3"/><circle cx="120" cy="22" r="3"/><circle cx="118" cy="68" r="3"/><circle cx="45" cy="70" r="3"/></g>
      </svg>
    </div>
    <b>Obsidian</b>
  </div>
  <div class="tw-app">
    <div class="tw-mini tw-kden">
      <div class="tw-kd-top">
        <div class="tw-kd-bin"><i></i><i></i><i></i><i></i></div>
        <div class="tw-kd-mon"><div><p style="width:60%"></p><p style="width:80%"></p><p style="width:45%"></p></div></div>
      </div>
      <div class="tw-kd-tl">
        <div class="tw-kd-ruler"></div>
        <div class="tw-kd-track"><i style="left:0;width:22%"></i><i style="left:22%;width:14%"></i></div>
        <div class="tw-kd-track"><i style="left:36%;width:26%" class="tw-b"></i><i style="left:62%;width:12%" class="tw-b"></i></div>
        <div class="tw-kd-track"><i style="left:74%;width:20%" class="tw-g"></i></div>
        <div class="tw-kd-head"></div>
      </div>
    </div>
    <b>Kdenlive</b>
  </div>
  <div class="tw-app">
    <div class="tw-mini tw-imv">
      <svg viewBox="0 0 160 90"><rect x="30" y="10" width="100" height="70" fill="#2a4a6b"/><circle cx="108" cy="28" r="8" fill="#f5d76e"/><path d="M30 80 62 46l22 22 14-14 32 26z" fill="#3e7a4e"/></svg>
      <div class="tw-imv-ov">[2/5] [1600x1200] [42%] cat.png</div>
    </div>
    <b>imv</b>
  </div>
</div>

<style>
  .tw-desk, .tw-apps { max-width: 680px; }
  .tw-desk {
    aspect-ratio: 16 / 9;
    display: flex; flex-direction: column; gap: 6px;
    padding: 6px;
    border: 1px solid #3c3c3c;
    border-radius: 8px;
    position: relative;
    background: var(--theme-wall-outer, #001416);
    overflow: hidden;
  }
  .tw-bar { display: flex; align-items: center; height: 18px; font-size: 10px; font-weight: 600; }
  .tw-seg { display: flex; align-items: center; gap: 4px; height: 100%; padding: 0 12px 0 8px; white-space: nowrap; }
  .tw-seg svg { width: 11px; height: 11px; fill: currentColor; }
  .tw-seg svg.tw-line { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .tw-r { clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%); }
  .tw-r + .tw-r { margin-left: -5px; padding-left: 12px; clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%, 7px 50%); }
  .tw-r:first-child { border-radius: 9px 0 0 9px; }
  .tw-l { padding: 0 12px 0 14px; clip-path: polygon(7px 0, 100% 0, calc(100% - 7px) 50%, 100% 100%, 7px 100%, 0 50%); }
  .tw-l + .tw-l { margin-left: -5px; }
  .tw-l:last-child { padding-right: 8px; border-radius: 0 9px 9px 0; clip-path: polygon(7px 0, 100% 0, 100% 100%, 7px 100%, 0 50%); }
  .tw-gap { flex: 1; }
  .tw-p { background: var(--theme-primary, #80d4d6); color: var(--theme-on-primary, #003738); }
  .tw-s { background: var(--theme-secondary, #b0cccd); color: var(--theme-on-secondary, #1b3435); }
  .tw-t { background: var(--theme-tertiary, #b3c8e8); color: var(--theme-on-tertiary, #1c3149); }
  .tw-h { background: var(--theme-surface-highest, #333b3d); color: var(--theme-on-surface, #dee4e4); }
  .tw-wall-logo {
    position: absolute; left: 75%; top: 55%; width: 22%; transform: translate(-50%, -50%);
    fill: var(--theme-wall-logo, #004248); stroke: #fff; stroke-width: 0.15;
    filter: drop-shadow(0 0 6px color-mix(in srgb, var(--theme-primary, #80d4d6) 50%, transparent));
  }
  .tw-strip { position: relative; flex: 1; display: flex; gap: 6px; min-height: 0; }
  .tw-strip .tw-kitty { background: color-mix(in srgb, #0e1416 55%, transparent); }
  .tw-strip .tw-mini { flex: 1; aspect-ratio: auto; transition: none; }
  .tw-strip .tw-focus { border-color: var(--theme-primary, #80d4d6); }
  .tw-more { display: inline-block; margin-top: 4px; font-weight: 600; }
  .tw-apps { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 18px 14px; }
  .tw-app { display: flex; flex-direction: column; gap: 2px; text-align: center; text-decoration: none !important; }
  .tw-app > b { margin-top: 6px; color: #e0e0e0; }
  .tw-mini {
    position: relative; aspect-ratio: 16 / 10; overflow: hidden;
    border: 2px solid #3c3c3c; border-radius: 6px;
    display: flex; flex-direction: column;
    font-family: var(--font-mono, monospace); font-size: 8px; line-height: 1.5; text-align: left;
    transition: transform 0.2s, border-color 0.2s, box-shadow 0.2s;
  }
  a.tw-app:hover .tw-mini {
    transform: translateY(-4px);
    border-color: var(--theme-primary, #80d4d6);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.45);
  }
  .tw-mini i, .tw-mini b, .tw-mini p { display: block; margin: 0; font-style: normal; }

  /* Codium */
  .tw-code { background: #1e1e1e; }
  .tw-code-top { display: flex; gap: 4px; align-items: center; height: 12px; padding: 0 5px; background: #323233; }
  .tw-code-top i { width: 14px; height: 3px; border-radius: 2px; background: #6b6b6b; }
  .tw-code-top span { width: 30%; height: 6px; margin: 0 auto; border-radius: 2px; background: #3c3c3c; }
  .tw-code-body { flex: 1; display: flex; min-height: 0; }
  .tw-code-act { width: 12px; padding-top: 4px; background: #333; display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .tw-code-act i { width: 6px; height: 6px; border-radius: 1px; background: #858585; }
  .tw-code-act i:first-child { background: #fff; }
  .tw-code-tree { width: 28%; padding: 5px 4px; background: #252526; display: flex; flex-direction: column; gap: 4px; }
  .tw-code-tree i { height: 3px; border-radius: 2px; background: #6f6f6f; }
  .tw-code-tree .tw-sel { background: #4fc1ff; }
  .tw-code-ed { flex: 1; display: flex; flex-direction: column; gap: 5px; padding: 0 6px 6px; }
  .tw-code-tab { width: 34%; height: 8px; margin-left: -6px; background: #1e1e1e; border-top: 1px solid #4fc1ff; box-shadow: 0 0 0 100vw #2d2d2d; clip-path: inset(0 -100vw 0 0); }
  .tw-code-ed p { display: flex; gap: 3px; }
  .tw-code-ed p b { height: 3px; border-radius: 2px; }
  .tw-code-status { height: 6px; background: #007acc; }

  /* kitty */
  .tw-kitty {
    padding: 5px 6px; gap: 1px; color: #cdd6f4;
    background: linear-gradient(160deg, rgba(14, 20, 22, 0.9), rgba(27, 35, 38, 0.85));
  }
  .tw-k-line { display: flex; margin-top: 2px; }
  .tw-k-line span { padding: 0 4px; }
  .tw-k-u { background: var(--theme-primary, #80d4d6); color: var(--theme-on-primary, #003738); font-weight: 700; }
  .tw-k-d { background: var(--theme-secondary, #b0cccd); color: var(--theme-on-secondary, #1b3435); }
  .tw-k-z { background: #3a4447; color: #ddd; border-radius: 0 6px 6px 0; }
  .tw-k-out { color: #bac2de; white-space: nowrap; }
  .tw-k-cmd { display: flex; align-items: center; gap: 1px; }
  .tw-k-cmd::before { content: "❯ "; color: var(--theme-primary, #80d4d6); }
  .tw-k-cur { width: 4px; height: 8px; background: #cdd6f4; animation: tw-blink 1s steps(1) infinite; }
  @keyframes tw-blink { 50% { opacity: 0; } }

  /* Chromium */
  .tw-chrome { background: #202124; }
  .tw-ch-tabs { height: 13px; padding: 3px 0 0 6px; background: #1a1a1c; }
  .tw-ch-tab { display: inline-block; height: 10px; padding: 0 10px; border-radius: 4px 4px 0 0; background: #35363a; color: #ddd; font-family: sans-serif; font-size: 6px; line-height: 10px; }
  .tw-ch-bar { display: flex; align-items: center; gap: 5px; height: 14px; padding: 0 5px; background: #35363a; color: #aaa; }
  .tw-ch-bar span { flex: 1; overflow: hidden; white-space: nowrap; padding: 0 6px; border-radius: 6px; background: #202124; font-family: sans-serif; font-size: 6px; line-height: 9px; color: #ccc; }
  .tw-ch-marks { display: flex; gap: 6px; padding: 3px 6px; background: #35363a; border-bottom: 1px solid #4a4a4e; }
  .tw-ch-marks i { width: 22px; height: 3px; border-radius: 2px; background: #8a8a8e; }
  .tw-ch-page { flex: 1; display: flex; flex-direction: column; gap: 4px; padding: 6px 14%; background: #1e1e1e; }
  .tw-ch-page b { width: 40%; height: 6px; border-radius: 2px; background: var(--theme-primary, #80d4d6); }
  .tw-ch-page p { height: 3px; border-radius: 2px; background: #6f6f6f; }
  .tw-ch-img { height: 18px; border-radius: 2px; background: linear-gradient(120deg, #2c5364, #203a43); }

  /* Obsidian */
  .tw-obs { flex-direction: row; background: #1e1e1e; }
  .tw-obs-ribbon { width: 12px; padding-top: 5px; background: #262626; border-right: 1px solid #333; display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .tw-obs-ribbon i { width: 6px; height: 6px; border-radius: 1px; background: #777; }
  .tw-obs-ribbon .tw-on { background: #a882ff; }
  .tw-obs-graph { flex: 1; width: 100%; height: 100%; }

  /* Kdenlive */
  .tw-kden { background: #232629; gap: 2px; padding: 2px; }
  .tw-kd-top { flex: 1; display: flex; gap: 2px; min-height: 0; }
  .tw-kd-bin { width: 30%; padding: 4px; background: #2a2e32; display: flex; flex-direction: column; gap: 4px; }
  .tw-kd-bin i { height: 5px; border-radius: 1px; background: #3daee9; opacity: 0.6; }
  .tw-kd-mon { flex: 1; display: flex; align-items: center; justify-content: center; background: #1b1e20; }
  .tw-kd-mon > div { width: 70%; aspect-ratio: 16 / 9; padding: 4px; background: #1e1e1e; border: 1px solid #444; display: flex; flex-direction: column; gap: 3px; }
  .tw-kd-mon p { height: 2px; background: #777; }
  .tw-kd-tl { position: relative; height: 42%; background: #2a2e32; padding-top: 6px; display: flex; flex-direction: column; gap: 2px; }
  .tw-kd-ruler { position: absolute; inset: 0 0 auto; height: 5px; background: repeating-linear-gradient(90deg, #666 0 1px, transparent 1px 8px); }
  .tw-kd-track { position: relative; height: 7px; background: #31363b; }
  .tw-kd-track i { position: absolute; top: 0; height: 100%; border: 1px solid #1b1e20; border-radius: 1px; background: #7a5aa6; }
  .tw-kd-track .tw-b { background: #3b7bb3; }
  .tw-kd-track .tw-g { background: #4a8a5a; }
  .tw-kd-head { position: absolute; top: 0; bottom: 0; left: 44%; width: 1px; background: #ff3b3b; animation: tw-play 6s linear infinite; }
  @keyframes tw-play { from { left: 4%; } to { left: 96%; } }

  /* imv */
  .tw-imv { background: #000; }
  .tw-imv svg { width: 100%; height: 100%; }
  .tw-imv-ov { position: absolute; left: 0; right: 0; top: 0; padding: 1px 4px; background: rgba(0, 0, 0, 0.6); color: #fff; font-size: 7px; }

  @media (prefers-reduced-motion: reduce) {
    .tw-k-cur, .tw-kd-head { animation: none; }
  }
</style>

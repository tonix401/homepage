import type * as THREE from "three";
import type { mergeVertices as MergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildKeyboard, buildTv, plastic, plasticGrain, squircleBox, TV } from "./tv-model";
import { inGenie } from "../utils/genie";

/**
 * `<infra-diagram></infra-diagram>`: the homelab as a little 3D scene on a
 * grid, for the Homelab page. The machines stand on the tailnet's plate and
 * talk to mre; out of mre come its Docker services on Docker's plate, the
 * ones behind Keycloak's login fanning out from its padlock. Packets run along the
 * arrows. It has no background of its own, so it sits right on the page.
 *
 * Every thing takes exactly one cell of `GRID`; moving it means moving its
 * name there. Built like `<tv-card>`: three is imported on first use, it
 * draws only while on screen, and under `prefers-reduced-motion` it holds
 * still.
 */

/** One word per cell, back row first; "." is an empty cell. */
const GRID = [
  ".           immich    snapotter pufferfish cyberchef",
  "jellyfin    keycloak  .         .          spiderfoot",
  "glance      .         mre       .          artex",
  ".           nixbox    nixtop    phone      .",
];

type Kind = "pc" | "laptop" | "phone" | "minipc" | "lock" | "container";
/**
 * `repo` is the thing's GitHub page (an app's repo, a machine's config), opened by clicking it;
 * `about`, a few words for the legend under the scene.
 */
const THINGS: Record<string, { name: string; kind: Kind; color?: string; repo?: string; about?: string }> = {
  nixbox: { name: "nixbox", kind: "pc", repo: "https://github.com/tonix401/nix-dots/tree/main/nixos/hosts/nixbox" },
  nixtop: { name: "nixtop", kind: "laptop", repo: "https://github.com/tonix401/nix-dots/tree/main/nixos/hosts/nixtop" },
  phone: { name: "phone", kind: "phone" },
  mre: { name: "mre", kind: "minipc" },
  keycloak: { name: "Keycloak", kind: "lock", repo: "https://github.com/keycloak/keycloak", about: "One login for the apps" },
  jellyfin: { name: "Jellyfin", kind: "container", color: "#aa5cc3", repo: "https://github.com/jellyfin/jellyfin", about: "Music, podcasts and films" },
  immich: { name: "Immich", kind: "container", color: "#e8625a", repo: "https://github.com/immich-app/immich", about: "Photo backup from the phone" },
  snapotter: { name: "SnapOtter", kind: "container", color: "#e7a33e", repo: "https://github.com/snapotter-hq/SnapOtter", about: "Tools for PDFs, images and video" },
  glance: { name: "Glance", kind: "container", color: "#7c8aa0", repo: "https://github.com/glanceapp/glance", about: "A dashboard of feeds and services" },
  cyberchef: { name: "CyberChef", kind: "container", color: "#4f9d69", repo: "https://github.com/gchq/CyberChef", about: "Encode, decode and analyse data" },
  spiderfoot: { name: "SpiderFoot", kind: "container", color: "#3a7bd5", repo: "https://github.com/smicallef/spiderfoot", about: "OSINT scans" },
  pufferfish: { name: "pufferfish", kind: "container", color: "#f2c14e", repo: "https://github.com/tonix401/pufferfish", about: "Knowledge base for my agents" },
  artex: { name: "ARTEX", kind: "container", color: "#b9b9c0", about: "Offensive-security agents" },
};

/**
 * Logos, from public/projects/infra: on a container's roof, on the padlock's face.
 * The Simple Icons ones are one-colour paths, drawn white on the app's
 * colour; the others are the apps' own icons and keep their colours.
 */
const LOGOS: Record<string, { src: string; mono: boolean; tile?: boolean }> = {
  jellyfin: { src: "projects/infra/jellyfin.svg", mono: true },
  immich: { src: "projects/infra/immich.svg", mono: true },
  keycloak: { src: "projects/infra/keycloak.svg", mono: true },
  glance: { src: "projects/infra/glance.svg", mono: false },
  snapotter: { src: "projects/infra/snapotter.ico", mono: false },
  artex: { src: "projects/infra/artex.ico", mono: false },
  // Coloured logos on a clear background: drawn on a white tile.
  cyberchef: { src: "projects/infra/cyberchef.png", mono: false, tile: true },
  spiderfoot: { src: "projects/infra/spiderfoot.png", mono: false, tile: true },
};

/**
 * The zones under the grid, one letter per cell: d is Docker, t the tailnet.
 * Each zone is one plate the shape of its cells, with its logo printed on the
 * floor in its top-left cell.
 */
const ZONES = [
  "d d d d d",
  "d d d d d",
  "d t t t d",
  ". t t t .",
];
const ZONE: Record<string, { logo: string; color: string; fill: number }> = {
  d: { logo: "projects/infra/docker.svg", color: "#2496ed", fill: 0.14 },
  t: { logo: "projects/infra/tailscale.svg", color: "", fill: 0.06 },
};

const LINKS: [string, string][] = [
  ["nixbox", "mre"],
  ["nixtop", "mre"],
  ["phone", "mre"],
  ["mre", "keycloak"],
  ["mre", "pufferfish"],
  ["mre", "cyberchef"],
  ["mre", "spiderfoot"],
  ["mre", "artex"],
  ["keycloak", "jellyfin"],
  ["keycloak", "immich"],
  ["keycloak", "snapotter"],
  ["keycloak", "glance"],
];

/** A cell's side; the things are about 3 across, so the rest is room for names and arrows. */
const CELL = 5.5;
/** The height of the names printed on the floor. */
const NAME = 0.6;
const INDIGO = "#5b67d8";
const WHITE = "#eef0f4";
const PHONE = "#3b5bdb";

const DESCRIPTION =
  "Homelab diagram. On the tailnet: nixbox (desktop), nixtop (laptop) and a phone, all talking to mre, a mini PC. " +
  "mre runs Docker: pufferfish, CyberChef, SpiderFoot and ARTEX, and behind Keycloak's login Jellyfin, Immich, SnapOtter and Glance.";

const STYLE = `
infra-diagram { display: block; position: relative; container-type: inline-size; user-select: none; }
infra-diagram .stage { position: relative; }
infra-diagram canvas { display: block; width: 100%; height: 100%; }
infra-diagram .legend { list-style: none; margin: 1.2rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 0.6rem 1.5rem; }
infra-diagram .legend li { display: flex; align-items: center; gap: 0.8rem; margin: 0; }
infra-diagram .legend img { width: 72px; height: 54px; flex: none; }
infra-diagram .legend img:not([src]) { visibility: hidden; }
infra-diagram .legend b { display: block; font-family: "JetBrains Mono", monospace; }
infra-diagram .legend span { display: block; opacity: 0.7; font-size: 0.9em; line-height: 1.35; }
infra-diagram .playback { position: absolute; right: 6px; bottom: 6px; padding: 8px; border: 0; border-radius: 50%; background: transparent; color: var(--theme-on-surface, #e3e1e9); opacity: 0.55; cursor: pointer; line-height: 0; transition: background 0.15s, opacity 0.15s; }
infra-diagram .playback:hover, infra-diagram .playback:focus-visible { opacity: 1; background: rgb(255 255 255 / 0.12); }
infra-diagram .playback .codicon { font-size: 30px; }
infra-diagram .links { position: absolute; margin: 0; padding: 0; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

type Three = typeof THREE;

/** From the scene towards the (fixed, orthographic) camera. */
const VIEW = { x: 0, y: 1.35 / Math.hypot(1.35, 0.9), z: 0.9 / Math.hypot(1.35, 0.9) };

// ---- Models ----
// Each faces +z, stands on y = 0 and fits in a cell about 3 units across.

/** A Docker container, as a shipping container in the app's colour, with ribbed sides. */
function container(T: Three, mv: typeof MergeVertices, grain: THREE.Texture, color: string) {
  const g = new T.Group();
  const L = 2.8, H = 1.3, D = 1.4;
  const box = new T.Mesh(squircleBox(T, mv, L, H, D, 0.1, 4, 3, VIEW), plastic(T, color, grain));
  box.position.y = H / 2;
  g.add(box);
  const rib = new T.BoxGeometry(0.1, H - 0.28, 0.06);
  const ribMat = plastic(T, new T.Color(color).multiplyScalar(0.82), grain);
  for (let i = 0; i < 9; i++)
    for (const z of [D / 2]) {
      const r = new T.Mesh(rib, ribMat);
      r.position.set(-L / 2 + 0.35 + (i * (L - 0.7)) / 8, H / 2, z);
      g.add(r);
    }
  return g;
}

/** Keycloak: the one login, as a padlock. */
function padlock(T: Three, mv: typeof MergeVertices, grain: THREE.Texture) {
  const g = new T.Group();
  const body = new T.Mesh(squircleBox(T, mv, 1.9, 1.5, 1, 0.3, 4, 4, VIEW), plastic(T, WHITE, grain));
  body.position.y = 0.75;
  const metal = new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.9 });
  const shackle = new T.Mesh(new T.TorusGeometry(0.58, 0.13, 12, 32, Math.PI), metal);
  shackle.position.y = 1.95;
  g.add(body, shackle);
  for (const x of [-0.58, 0.58]) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.13, 0.13, 0.5, 12), metal);
    leg.position.set(x, 1.7, 0);
    g.add(leg);
  }
  return g;
}

function miniPc(T: Three, mv: typeof MergeVertices, grain: THREE.Texture) {
  const g = new T.Group();
  const box = new T.Mesh(squircleBox(T, mv, 1.5, 2.4, 2, 0.2, 4, 4, VIEW), plastic(T, WHITE, grain));
  box.position.y = 1.2;
  g.add(box);
  const vent = new T.MeshStandardMaterial({ color: INDIGO, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const v = new T.Mesh(new T.BoxGeometry(0.7, 0.07, 0.04), vent);
    v.position.set(0, 1.85 - i * 0.16, 1.0);
    g.add(v);
  }
  const led = new T.Mesh(new T.SphereGeometry(0.08, 12, 8), new T.MeshBasicMaterial({ color: "#3b82f6" }));
  led.position.set(0, 0.6, 1.0);
  g.add(led);
  return { group: g, led: led.material };
}

function laptop(T: Three, mv: typeof MergeVertices, grain: THREE.Texture, screen: THREE.Texture) {
  const g = new T.Group();
  const base = new T.Mesh(squircleBox(T, mv, 2.7, 0.18, 1.9, 0.08, 4, 3, VIEW), plastic(T, WHITE, grain));
  base.position.y = 0.09;
  g.add(base);
  const kb = buildKeyboard(T, mv, WHITE, grain);
  kb.board.scale.set(0.68, 0.4, 0.68);
  kb.board.position.set(0, 0.1, 0.1);
  g.add(kb.board);
  // The lid, hinged at the base's back edge and leaning back a little.
  const hinge = new T.Group();
  hinge.position.set(0, 0.18, -0.9);
  hinge.rotation.x = -0.28;
  const lid = new T.Mesh(squircleBox(T, mv, 2.7, 1.8, 0.12, 0.06, 4, 3, VIEW), plastic(T, WHITE, grain));
  lid.position.y = 0.9;
  const glass = new T.Mesh(new T.PlaneGeometry(2.4, 1.5), new T.MeshBasicMaterial({ map: screen }));
  glass.position.set(0, 0.9, 0.065);
  hinge.add(lid, glass);
  g.add(hinge);
  return { group: g, keyboard: kb };
}

function phone(T: Three, mv: typeof MergeVertices, grain: THREE.Texture) {
  const g = new T.Group();
  const body = new T.Mesh(squircleBox(T, mv, 1.1, 2.1, 0.22, 0.09, 4, 3, VIEW), plastic(T, WHITE, grain));
  body.position.y = 1.05;
  const glass = new T.Mesh(new T.PlaneGeometry(0.9, 1.75), new T.MeshBasicMaterial({ color: PHONE }));
  glass.position.set(0, 1.05, 0.115);
  g.add(body, glass);
  g.rotation.x = -0.12;
  return { group: g, glass: glass.material };
}

class InfraDiagram extends HTMLElement {
  private stop?: () => void;

  connectedCallback() {
    // A closing window's copies fly to the launcher: no scene for each.
    if (inGenie(this)) return;
    if (!document.getElementById("infra-diagram-style")) {
      const style = Object.assign(document.createElement("style"), { id: "infra-diagram-style", textContent: STYLE });
      document.head.appendChild(style);
    }
    void this.start();
  }

  disconnectedCallback() {
    this.stop?.();
    this.stop = undefined;
  }

  private async start() {
    const [T, { mergeVertices }] = await Promise.all([
      import("three"),
      import("three/examples/jsm/utils/BufferGeometryUtils.js"),
      // The names are drawn into canvases, so the page's font has to be there first.
      document.fonts.load('700 48px "JetBrains Mono"').catch(() => []),
    ]);
    // Removed from the page while three loaded.
    if (!this.isConnected || this.stop) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => css.getPropertyValue(`--theme-${name}`).trim() || fallback;
    const C = {
      primary: token("primary", "#81d4dd"),
      text: token("on-surface", "#e3e1e9"),
      outline: token("outline", "#90909a"),
      faint: token("outline-variant", "#46464f"),
    };

    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // Sharpest filtering on the floor text, which is seen at a steep angle.
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", DESCRIPTION);
    // The scene's own box, which takes the scene's shape; the legend goes under it.
    const stage = this.appendChild(document.createElement("div"));
    stage.className = "stage";
    stage.appendChild(renderer.domElement);
    // The same links as the clicks, for the keyboard and screen readers.
    const links = document.createElement("ul");
    links.className = "links";
    for (const { name, repo } of Object.values(THINGS)) if (repo) {
      const a = Object.assign(document.createElement("a"), { href: repo, target: "_blank", rel: "noopener", textContent: `${name} on GitHub` });
      links.appendChild(document.createElement("li")).appendChild(a);
    }
    this.appendChild(links);

    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    // Straight from the front and well above, so the grid's lines run
    // straight back and across.
    const LOOK = new T.Vector3(VIEW.x, VIEW.y, VIEW.z);
    scene.add(new T.HemisphereLight(0xffffff, 0x3a3d48, 1.3));
    const key = new T.DirectionalLight(0xffffff, 1.7);
    key.position.set(-4, 9, 6);
    scene.add(key);
    const grain = plasticGrain(T);

    // ---- The grid ----
    // Cell (col, row) is centred on x = col·CELL, z = row·CELL: the back row
    // is furthest from the viewer.
    const rows = GRID.map((line) => line.trim().split(/\s+/));
    const cols = Math.max(...rows.map((r) => r.length));
    const at = new Map<string, THREE.Vector3>();
    rows.forEach((r, row) => r.forEach((id, col) => {
      if (id !== ".") at.set(id, new T.Vector3(col * CELL, 0, row * CELL));
    }));

    // The floor grid, painted on a canvas that fades out towards its edges,
    // so the diagram has no hard border on the page.
    const M = 3; // cells of grid beyond the diagram on every side
    const gx0 = -CELL / 2 - M * CELL, gz0 = -CELL / 2 - M * CELL;
    const gw = (cols + 2 * M) * CELL, gd = (rows.length + 2 * M) * CELL;
    const PX = 24; // canvas pixels per world unit
    const gridCanvas = Object.assign(document.createElement("canvas"), { width: gw * PX, height: gd * PX });
    const gc = gridCanvas.getContext("2d")!;
    gc.strokeStyle = C.outline;
    gc.globalAlpha = 0.35;
    gc.lineWidth = 2;
    for (let x = 0; x <= gw; x += CELL / 2) { gc.beginPath(); gc.moveTo(x * PX, 0); gc.lineTo(x * PX, gd * PX); gc.stroke(); }
    for (let z = 0; z <= gd; z += CELL / 2) { gc.beginPath(); gc.moveTo(0, z * PX); gc.lineTo(gw * PX, z * PX); gc.stroke(); }
    gc.globalAlpha = 1;
    gc.globalCompositeOperation = "destination-in";
    const fade = gc.createRadialGradient(gw * PX / 2, gd * PX / 2, 0, gw * PX / 2, gd * PX / 2, Math.max(gw, gd) * PX / 2);
    fade.addColorStop(0.3, "rgba(0,0,0,1)");
    fade.addColorStop(0.72, "rgba(0,0,0,0)");
    gc.fillStyle = fade;
    gc.fillRect(0, 0, gw * PX, gd * PX);
    const gridTex = new T.CanvasTexture(gridCanvas);
    gridTex.anisotropy = maxAniso;
    const floor = new T.Mesh(new T.PlaneGeometry(gw, gd).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false }));
    floor.position.set(gx0 + gw / 2, 0, gz0 + gd / 2);
    scene.add(floor);

    // Text printed flat on the floor, reading from the front, so it lines up
    // with the grid like the things do. White, so a material colour tints it.
    function floorText(text: string, size: number) {
      const PXU = 128; // canvas pixels per world unit
      const font = `700 ${size * PXU}px "JetBrains Mono", "JetBrains Mono Fallback", monospace`;
      const canvas = document.createElement("canvas");
      let ctx = canvas.getContext("2d")!;
      ctx.font = font;
      canvas.width = Math.ceil(ctx.measureText(text).width) + 8;
      canvas.height = Math.ceil(size * PXU * 1.3);
      ctx = canvas.getContext("2d")!;
      ctx.font = font;
      ctx.fillStyle = "#fff";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 4, canvas.height / 2);
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      // Drawn over everything: a tall thing in the cell in front, or an
      // arrow, would otherwise hide it.
      const mesh = new T.Mesh(
        new T.PlaneGeometry(canvas.width / PXU, canvas.height / PXU).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: tex, color: C.text, transparent: true, depthWrite: false, depthTest: false }),
      );
      mesh.renderOrder = 10;
      return mesh;
    }

    // A one-colour logo printed flat on the floor, like the names; drawn
    // once its image loads.
    function floorMark(src: string, color: string, size: number) {
      const S = 256;
      const canvas = Object.assign(document.createElement("canvas"), { width: S, height: S });
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, S, S);
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, S, S);
        tex.needsUpdate = true;
      };
      img.src = src;
      return new T.Mesh(
        new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false }),
      );
    }

    // The zones' plates: each one sheet the shape of its cells together. Each
    // cell gives its four edges, going round the same way; an edge two cells
    // share comes once each way and cancels, and what is left chains into
    // the outline.
    const IN = 0.2; // inset from the grid lines
    const outline: [number, number][] = [];
    const pt = (p: [number, number]) => p.join(",");
    const inward = (a: [number, number], b: [number, number]) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    };
    const zoneCells = new Map<string, [number, number][]>();
    ZONES.forEach((line, row) => line.trim().split(/\s+/).forEach((z, col) => {
      if (z !== ".") zoneCells.set(z, [...zoneCells.get(z) ?? [], [col * CELL, row * CELL]]);
    }));
    for (const [z, cells] of zoneCells) {
      const edges = new Map<string, [[number, number], [number, number]]>();
      for (const [x, cz] of cells) {
        const c: [number, number][] = [[x - CELL / 2, cz - CELL / 2], [x + CELL / 2, cz - CELL / 2], [x + CELL / 2, cz + CELL / 2], [x - CELL / 2, cz + CELL / 2]];
        outline.push(...c);
        c.forEach((a, k) => {
          const b = c[(k + 1) % 4];
          if (!edges.delete(`${pt(b)}>${pt(a)}`)) edges.set(`${pt(a)}>${pt(b)}`, [a, b]);
        });
      }
      const next = new Map([...edges.values()].map(([a, b]) => [pt(a), b]));
      const loop: [number, number][] = [];
      let p0 = [...edges.values()][0][0];
      do {
        loop.push(p0);
        p0 = next.get(pt(p0))!;
      } while (pt(p0) !== pt(loop[0]) && loop.length <= edges.size);
      // Keep only the corners, then move every edge inwards: a corner moves
      // along the inward normals of both its edges.
      const corners = loop.filter((p, k) => {
        const a = loop[(k + loop.length - 1) % loop.length], b = loop[(k + 1) % loop.length];
        return (a[0] === p[0]) !== (p[0] === b[0]);
      });
      const shape = corners.map((p, k): [number, number] => {
        const n1 = inward(corners[(k + corners.length - 1) % corners.length], p);
        const n2 = inward(p, corners[(k + 1) % corners.length]);
        return [p[0] + (n1[0] + n2[0]) * IN, p[1] + (n1[1] + n2[1]) * IN];
      });
      const zone = ZONE[z];
      const plate = new T.Mesh(
        // A shape is drawn in x, y; laid flat, its y becomes −z.
        new T.ShapeGeometry(new T.Shape(shape.map(([x, sz]) => new T.Vector2(x, -sz)))).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: zone.color || C.text, transparent: true, opacity: zone.fill, depthWrite: false, side: T.DoubleSide }),
      );
      plate.position.y = 0.01;
      scene.add(plate);
      scene.add(new T.LineLoop(
        new T.BufferGeometry().setFromPoints(shape.map(([x, sz]) => new T.Vector3(x, 0.02, sz))),
        new T.LineBasicMaterial({ color: C.text, transparent: true, opacity: 0.7 }),
      ));
      // The logo flat on the floor, centred on the grid lines' cross in the
      // middle of the zone's top-left cell.
      const [lx, lz] = cells[0];
      const mark = floorMark(zone.logo, zone.color || C.text, 2.2);
      mark.position.set(lx, 0.03, lz);
      scene.add(mark);
    }

    // The diagram's own clock, which stands still while it is off screen.
    let clock = 0;

    // ---- Screens ----
    // The NixOS snowflake turning slowly; while T3 has the machine working,
    // a terminal that fills as the keyboard types.
    interface Screen { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; lines: number[]; spin: number; busy: number; off: boolean; boot: number }
    const SCW = 128, SCH = 98, RES = 2;
    const BOOT = 1.6; // seconds of loading bar when a machine starts
    function makeScreen(): Screen {
      const canvas = Object.assign(document.createElement("canvas"), { width: SCW * RES, height: SCH * RES });
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      const s = { ctx: canvas.getContext("2d")!, tex, lines: [0.5, 0.8, 0.3, 0], spin: Math.random() * 6, busy: 0, off: false, boot: -BOOT };
      paint(s);
      return s;
    }
    // The NixOS snowflake, the same Simple Icons path as the NixOS badge
    // (public/ui/badges/icons/nixos.svg), on a 24-unit square.
    const NIX = new Path2D("M7.352 1.592l-1.364.002L5.32 2.75l1.557 2.713-3.137-.008-1.32 2.34H14.11l-1.353-2.332-3.192-.006-2.214-3.865zm6.175 0l-2.687.025 5.846 10.127 1.341-2.34-1.59-2.765 2.24-3.85-.683-1.182h-1.336l-1.57 2.705-1.56-2.72zm6.887 4.195l-5.846 10.125 2.696-.008 1.601-2.76 4.453.016.682-1.183-.666-1.157-3.13-.008L21.778 8.1l-1.365-2.313zM9.432 8.086l-2.696.008-1.601 2.76-4.453-.016L0 12.02l.666 1.157 3.13.008-1.575 2.71 1.365 2.315L9.432 8.086zM7.33 12.25l-.006.01-.002-.004-1.342 2.34 1.59 2.765-2.24 3.85.684 1.182H7.35l.004-.006h.001l1.567-2.698 1.558 2.72 2.688-.026-.004-.006h.01L7.33 12.25zm2.55 3.93l1.354 2.332 3.192.006 2.215 3.865 1.363-.002.668-1.156-1.557-2.713 3.137.008 1.32-2.34H9.881Z");
    function snowflake(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.scale(r / 12, r / 12);
      ctx.translate(-12, -12);
      ctx.fillStyle = "#7ebae4";
      ctx.fill(NIX);
      ctx.restore();
    }
    function paint(s: Screen) {
      const { ctx } = s;
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      ctx.fillStyle = s.off ? "#050608" : "#16203f";
      ctx.fillRect(0, 0, SCW, SCH);
      const booting = (clock - s.boot) / BOOT;
      if (s.off) {
        // Black.
      } else if (booting < 1) {
        // Starting up: a loading bar filling.
        ctx.strokeStyle = ctx.fillStyle = "#e8ecff";
        ctx.lineWidth = 2;
        ctx.strokeRect(24, SCH / 2 - 6, SCW - 48, 12);
        ctx.fillRect(27, SCH / 2 - 3, (SCW - 54) * booting, 6);
      } else if (s.busy > clock) {
        ctx.fillStyle = "#e8ecff";
        s.lines.forEach((w, i) => ctx.fillRect(18, 20 + i * 11, w * 84, 5));
      } else snowflake(ctx, SCW / 2, SCH / 2, 30, s.spin);
      s.tex.needsUpdate = true;
    }

    // A logo on a small rounded tile, facing +z; drawn once its image loads.
    const logoLoads: Promise<void>[] = [];
    function logo(id: string, color: string, size: number) {
      const spec = LOGOS[id];
      if (!spec) return undefined;
      const S = 128;
      const canvas = Object.assign(document.createElement("canvas"), { width: S, height: S });
      const ctx = canvas.getContext("2d")!;
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const img = new Image();
      img.onload = () => {
        ctx.beginPath();
        ctx.roundRect(0, 0, S, S, 22);
        ctx.clip();
        if (spec.mono) {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, S, S);
          // The path in white: draw it, then paint white over only what it covered.
          const mark = Object.assign(document.createElement("canvas"), { width: S, height: S });
          const m = mark.getContext("2d")!;
          m.drawImage(img, 24, 24, S - 48, S - 48);
          m.globalCompositeOperation = "source-in";
          m.fillStyle = "#fff";
          m.fillRect(0, 0, S, S);
          ctx.drawImage(mark, 0, 0);
        } else if (spec.tile) {
          ctx.fillStyle = WHITE;
          ctx.fillRect(0, 0, S, S);
          ctx.drawImage(img, 16, 16, S - 32, S - 32);
        } else ctx.drawImage(img, 0, 0, S, S);
        tex.needsUpdate = true;
      };
      logoLoads.push(new Promise((done) => {
        img.addEventListener("load", () => done());
        img.addEventListener("error", () => done());
      }));
      img.src = spec.src;
      return new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map: tex, transparent: true }));
    }

    // ---- Things ----
    interface Node { id: string; body: THREE.Group; name: THREE.MeshBasicMaterial; nameW: number; lift: number; bob: number; keyboard?: ReturnType<typeof buildKeyboard>; screen?: Screen; typing: number; led?: THREE.MeshBasicMaterial; glass?: THREE.MeshBasicMaterial }
    const nodes = new Map<string, Node>();
    for (const [id, pos] of at) {
      const thing = THINGS[id];
      if (!thing) throw new Error(`infra-diagram: nothing called "${id}"`);
      const group = new T.Group();
      group.position.copy(pos);
      scene.add(group);
      const body = new T.Group();
      group.add(body);
      // The name sits just in front of the thing, which stands a little
      // back in its cell.
      const name = floorText(thing.name, NAME);
      name.position.set(0, 0.03, 1.3);
      group.add(name);
      body.position.z = -0.6;
      const node: Node = { id, body, name: name.material, nameW: (name.geometry.parameters as { width: number }).width, lift: 0, bob: 0, typing: 0 };

      if (thing.kind === "pc") {
        // The TV model as a monitor, with its keyboard in front.
        const screen = makeScreen();
        const { tv, glass } = buildTv(T, mergeVertices, WHITE, grain);
        const glassMesh = new T.Mesh(glass, new T.MeshStandardMaterial({ map: screen.tex, emissiveMap: screen.tex, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.15 }));
        glassMesh.position.set(0, TV.SY, TV.SIZE / 2);
        tv.add(glassMesh);
        tv.scale.setScalar(0.68);
        tv.position.set(0, (TV.SIZE / 2) * 0.68, -0.6);
        const kb = buildKeyboard(T, mergeVertices, WHITE, grain);
        kb.board.scale.setScalar(0.68);
        kb.board.position.set(0, 0, 0.95);
        body.add(tv, kb.board);
        node.keyboard = kb;
        node.screen = screen;
      } else if (thing.kind === "laptop") {
        const screen = makeScreen();
        const l = laptop(T, mergeVertices, grain, screen.tex);
        body.add(l.group);
        node.keyboard = l.keyboard;
        node.screen = screen;
      } else if (thing.kind === "phone") {
        const p = phone(T, mergeVertices, grain);
        body.add(p.group);
        node.glass = p.glass;
      } else if (thing.kind === "minipc") {
        const m = miniPc(T, mergeVertices, grain);
        body.add(m.group);
        node.led = m.led;
      } else if (thing.kind === "lock") {
        body.add(padlock(T, mergeVertices, grain));
        const face = logo(id, "#4aa3df", 0.85);
        if (face) {
          face.position.set(0, 0.75, 0.51);
          body.add(face);
        }
      } else {
        body.add(container(T, mergeVertices, grain, thing.color ?? WHITE));
        const roof = logo(id, thing.color ?? WHITE, 1.1);
        if (roof) {
          roof.rotateX(-Math.PI / 2);
          roof.position.y = 1.31;
          body.add(roof);
        }
      }
      nodes.set(id, node);
    }

    // ---- Legend ----
    // Under the scene, each container again with a line on what it does.
    // Its picture is the container's own model, drawn once into an image by
    // a short-lived renderer after the logos have loaded.
    const legend = document.createElement("ul");
    legend.className = "legend";
    legend.setAttribute("aria-label", "What runs on mre");
    const pictures = new Map<string, HTMLImageElement>();
    for (const [id, { name, about }] of Object.entries(THINGS)) {
      if (!about || !nodes.has(id)) continue;
      const li = legend.appendChild(document.createElement("li"));
      const img = li.appendChild(Object.assign(document.createElement("img"), { alt: "" }));
      pictures.set(id, img);
      const text = li.appendChild(document.createElement("div"));
      text.appendChild(Object.assign(document.createElement("b"), { textContent: name }));
      text.appendChild(Object.assign(document.createElement("span"), { textContent: about }));
    }
    this.appendChild(legend);
    let gone = false;
    void Promise.all(logoLoads).then(() => {
      if (gone) return;
      const PW = 144, PH = 108; // css pixels
      const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      r.setPixelRatio(2);
      r.setSize(PW, PH, false);
      const s = new T.Scene();
      s.add(new T.HemisphereLight(0xffffff, 0x3a3d48, 1.3), key.clone());
      // A little from the right, so the side shows as well as the roof.
      const from = new T.Vector3(0.45, 1, 1.1).normalize();
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      for (const [id, img] of pictures) {
        const model = nodes.get(id)!.body.clone();
        model.position.set(0, 0, 0);
        s.add(model);
        // Fit the model's box, seen from the camera, into the picture.
        const box = new T.Box3().setFromObject(model);
        cam.position.copy(box.getCenter(new T.Vector3())).addScaledVector(from, 30);
        cam.lookAt(box.getCenter(new T.Vector3()));
        cam.updateMatrixWorld();
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
          const p = new T.Vector3(x, y, z).applyMatrix4(cam.matrixWorldInverse);
          x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
        }
        const halfH = Math.max((y1 - y0) / 2, (x1 - x0) / 2 / (PW / PH)) * 1.08, halfW = (halfH * PW) / PH;
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        Object.assign(cam, { left: cx - halfW, right: cx + halfW, top: cy + halfH, bottom: cy - halfH });
        cam.updateProjectionMatrix();
        r.render(s, cam);
        img.src = r.domElement.toDataURL();
        s.remove(model);
      }
      // The models share their geometry and materials with the scene, so
      // only the renderer itself goes.
      r.dispose();
      r.forceContextLoss();
    });

    // ---- Arrows ----
    // From one thing to the next at waist height, stopping short of both.
    const H = 1.1;
    const arrowMat = new T.MeshBasicMaterial({ color: C.text });
    const shaft = new T.CylinderGeometry(0.05, 0.05, 1, 8).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    const head = new T.ConeGeometry(0.2, 0.5, 16).rotateX(Math.PI / 2);
    const curves = new Map<string, THREE.Curve<THREE.Vector3>>();
    // How far from a thing's centre, heading `dir`, the arrow must start to
    // clear the thing itself (at least `min`, more where its footprint on
    // the floor reaches further, like a laptop's lid) and the name
    // printed in front of it. The arrow floats at H, so from the camera it
    // lies over floor a little further back: the name's box is moved forward
    // by that much to match.
    const shift = (H * LOOK.z) / LOOK.y;
    scene.updateMatrixWorld();
    // Where a ray from c heading dir leaves the box (in x and z), or 0 if it misses.
    function exit(c: THREE.Vector3, dir: THREE.Vector3, x0: number, x1: number, z0: number, z1: number) {
      let t0 = -Infinity, t1 = Infinity;
      for (const [o, d, lo, hi] of [[c.x, dir.x, x0, x1], [c.z, dir.z, z0, z1]]) {
        if (Math.abs(d) < 1e-9) {
          if (o < lo || o > hi) return 0;
          continue;
        }
        const ta = (lo - o) / d, tb = (hi - o) / d;
        t0 = Math.max(t0, Math.min(ta, tb));
        t1 = Math.min(t1, Math.max(ta, tb));
      }
      return t1 > Math.max(t0, 0) ? t1 : 0;
    }
    function clear(id: string, c: THREE.Vector3, dir: THREE.Vector3, min: number) {
      const node = nodes.get(id)!;
      const box = new T.Box3().setFromObject(node.body);
      const hw = node.nameW / 2 + 0.2, hd = 0.5;
      const cz = c.z + 1.3 + shift;
      return Math.max(
        min,
        exit(c, dir, box.min.x, box.max.x, box.min.z, box.max.z) + 0.3,
        exit(c, dir, c.x - hw, c.x + hw, cz - hd, cz + hd) + 0.15,
      );
    }
    for (const [from, to] of LINKS) {
      const a = at.get(from)!.clone().setY(H);
      const b = at.get(to)!.clone().setY(H);
      const dir = b.clone().sub(a).normalize();
      // Each end stops short of its thing and of its thing's name.
      a.addScaledVector(dir, clear(from, a, dir, 1.6));
      b.addScaledVector(dir, -clear(to, b, dir.clone().negate(), 1.7));
      // Too close together to leave room for an arrow: the packets still go.
      curves.set(`${from}>${to}`, new T.LineCurve3(a, b));
      const len = b.clone().sub(a).dot(dir);
      if (len < 0.8) continue;
      const s = new T.Mesh(shaft, arrowMat);
      s.position.copy(a);
      s.lookAt(b);
      s.scale.z = len - 0.4;
      const h = new T.Mesh(head, arrowMat);
      h.position.copy(b).addScaledVector(dir, -0.25);
      h.lookAt(b.clone().add(dir));
      scene.add(s, h);
    }
    // Where SpiderFoot and ARTEX go looking for information: a lane with no
    // arrow, from the thing out past the right edge of the diagram, to a
    // place called `<id>.out`.
    for (const id of ["spiderfoot", "artex"]) {
      const c = at.get(id)!.clone().setY(H);
      curves.set(`${id}>${id}.out`, new T.LineCurve3(c.clone().setX(c.x + 1.8), c.clone().setX(c.x + CELL)));
    }

    // ---- Packets ----
    // A packet is a little model of what it carries: a photo, a film reel, a
    // prompt. It rides along the arrows one thing at a time, in the scene
    // like everything else, so a thing in front of it hides it.
    type Icon = "api" | "image" | "movie" | "text" | "ack";
    const shell = plastic(T, WHITE, grain);
    // A squircle (|x/a|^4 + |y/b|^4 = 1) outline, for plaques and bubbles.
    function squircle(a: number, b: number) {
      const pts: THREE.Vector2[] = [];
      for (let k = 0; k < 64; k++) {
        const t = (k / 64) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        pts.push(new T.Vector2(a * Math.sign(c) * Math.abs(c) ** 0.5, b * Math.sign(s) * Math.abs(s) ** 0.5));
      }
      return pts;
    }
    const SLAB = { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 };
    const plaqueGeo = new T.ExtrudeGeometry(new T.Shape(squircle(0.45, 0.45)), SLAB).translate(0, 0, -0.04);
    // A speech bubble: a wide squircle with a tail at its bottom left.
    const bubbleGeo = new T.ExtrudeGeometry([
      new T.Shape(squircle(0.5, 0.36)),
      new T.Shape([new T.Vector2(-0.34, -0.2), new T.Vector2(-0.08, -0.25), new T.Vector2(-0.4, -0.52)]),
    ], SLAB).translate(0, 0, -0.04);
    // A picture painted on a plaque's front, drawn on a 64-unit square.
    function face(size: number, paint: (ctx: CanvasRenderingContext2D) => void) {
      const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
      const ctx = canvas.getContext("2d")!;
      ctx.scale(2, 2);
      paint(ctx);
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5 }));
      m.position.z = 0.08;
      return m;
    }
    const INK = "#2a2d36";
    function bar(x0: number, y0: number, x1: number, y1: number) {
      const a = new T.Vector2((x0 - 32) / 40, -(y0 - 32) / 40), b = new T.Vector2((x1 - 32) / 40, -(y1 - 32) / 40);
      const m = new T.Mesh(new T.BoxGeometry(a.distanceTo(b) + 0.15, 0.15, 0.16), shell);
      m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
      m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
      return m;
    }
    function model(icon: Icon) {
      const g = new T.Group();
      if (icon === "ack") {
        g.add(bar(16, 34, 26, 44), bar(26, 44, 48, 20));
        return g;
      }
      g.add(new T.Mesh(icon === "text" ? bubbleGeo : plaqueGeo, shell));
      g.add(face(icon === "text" ? 0.8 : 0.74, (c) => {
        c.fillStyle = c.strokeStyle = INK;
        if (icon === "api") {
          c.font = '700 34px "JetBrains Mono", monospace';
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText("{}", 32, 34);
        } else if (icon === "image") {
          c.beginPath(); c.roundRect(6, 10, 52, 44, 6); c.clip();
          c.fillStyle = PHONE; c.fillRect(6, 10, 52, 44);
          c.fillStyle = "#fff";
          c.beginPath(); c.moveTo(6, 54); c.lineTo(24, 30); c.lineTo(35, 42); c.lineTo(43, 34); c.lineTo(58, 54); c.fill();
          c.beginPath(); c.arc(44, 22, 5, 0, Math.PI * 2); c.fill();
        } else if (icon === "movie") {
          // A strip of film with a play button on it.
          c.beginPath(); c.roundRect(6, 10, 52, 44, 6); c.fill();
          c.fillStyle = "#fff";
          for (let x = 11; x < 56; x += 9) { c.fillRect(x, 14, 4, 4); c.fillRect(x, 46, 4, 4); }
          c.beginPath(); c.moveTo(26, 23); c.lineTo(41, 32); c.lineTo(26, 41); c.fill();
        } else {
          for (const x of [20, 32, 44]) { c.beginPath(); c.arc(x, 32, 4.5, 0, Math.PI * 2); c.fill(); }
        }
      }));
      return g;
    }
    const models = new Map<Icon, THREE.Group>();
    const payload = (icon: Icon) => {
      if (!models.has(icon)) models.set(icon, model(icon));
      const obj = models.get(icon)!.clone();
      obj.scale.setScalar(1.4);
      return obj;
    };
    // Packets ride just above the arrow, tipped towards the camera.
    const RIDE = 0.5, TIP = -Math.atan2(LOOK.y, LOOK.z) * 0.6;
    interface Packet { obj: THREE.Object3D; curve: THREE.Curve<THREE.Vector3>; back: boolean; start: number; dur: number; done: () => void }
    const packets: Packet[] = [];
    // One hop, along the arrow between two neighbours, either way round.
    function hop(from: string, to: string, icon: Icon, done: () => void) {
      const back = !curves.has(`${from}>${to}`);
      const curve = curves.get(back ? `${to}>${from}` : `${from}>${to}`)!;
      const obj = payload(icon);
      obj.rotation.x = TIP;
      curve.getPoint(back ? 1 : 0, obj.position).y += RIDE;
      scene.add(obj);
      packets.push({ obj, curve, back, start: clock, dur: Math.max(0.45, curve.getLength() / 7), done });
    }

    const queue: { at: number; fn: () => void }[] = [];
    const after = (s: number, fn: () => void) => queue.push({ at: clock + s, fn });
    const pick = <X,>(xs: X[]) => xs[Math.floor(Math.random() * xs.length)];
    // Every thing a packet reaches gives a little hop; mre's light blinks too.
    function arrive(id: string) {
      const n = nodes.get(id);
      if (!n) return; // out past the edge
      n.bob = 1;
      const led = n.led;
      if (led) {
        led.color.set(C.primary);
        after(0.25, () => led.color.set("#3b82f6"));
      }
    }
    // A packet along a path of things, hop by hop.
    function route(path: string[], icon: Icon, done: () => void = () => {}) {
      const go = (i: number) => hop(path[i], path[i + 1], icon, () => {
        arrive(path[i + 1]);
        if (i + 2 < path.length) go(i + 1);
        else done();
      });
      go(0);
    }
    // Several packets in a row along the same path; `done` after the last.
    function stream(path: string[], icon: Icon, count: number, done: () => void = () => {}) {
      for (let k = 0; k < count; k++) after(k * 0.3, () => route(path, icon, k === count - 1 ? done : undefined));
    }
    // `count` requests out past the edge; once the last is gone, the
    // answers come back.
    function gather(id: string, count: number, done: () => void) {
      const out = [id, `${id}.out`];
      stream(out, "api", count, () => after(0.5, () => stream([...out].reverse(), "api", count, done)));
    }
    const type = (id: string, s: number) => {
      const n = nodes.get(id)!;
      n.typing = clock + s;
      n.screen!.busy = Math.max(n.screen!.busy, clock + s + 0.4);
    };
    function flash() {
      const glass = nodes.get("phone")!.glass!;
      glass.color.set("#ffffff");
      after(0.15, () => glass.color.set(PHONE));
    }

    // ---- Scenes ----
    // Small stories from the homelab, one at a time. Each calls `done` when
    // its last packet lands.
    const via = (from: string, app: string) => [from, "mre", "keycloak", app];
    const nixbox = nodes.get("nixbox")!.screen!;
    const SCENES: ((done: () => void) => void)[] = [
      // nixbox is off; the phone texts mre (the WhatsApp gateway), mre wakes
      // nixbox through its API, and nixbox boots.
      (done) => {
        nixbox.off = true;
        after(1.2, () => {
          flash();
          after(0.4, () => route(["phone", "mre"], "text", () => route(["mre", "nixbox"], "api", () => {
            nixbox.off = false;
            nixbox.boot = clock;
            after(BOOT + 0.4, done);
          })));
        });
      },
      // The phone backs its photos up to Immich.
      (done) => {
        flash();
        after(0.5, () => stream(via("phone", "immich"), "image", 3, () =>
          route(via("phone", "immich").reverse(), "ack", done)));
      },
      // nixbox puts on a film: Jellyfin streams it back.
      (done) => {
        type("nixbox", 0.6);
        after(0.7, () => route(via("nixbox", "jellyfin"), "api", () =>
          stream(via("nixbox", "jellyfin").reverse(), "movie", 4, done)));
      },
      // nixtop asks Glance for its dashboard.
      (done) => {
        type("nixtop", 0.5);
        after(0.6, () => route(via("nixtop", "glance"), "api", () =>
          route(via("nixtop", "glance").reverse(), "api", done)));
      },
      // A photo from the phone goes through SnapOtter and comes back edited.
      (done) => {
        flash();
        after(0.5, () => route(via("phone", "snapotter"), "image", () =>
          route(via("phone", "snapotter").reverse(), "image", done)));
      },
      // An agent on mre prompts nixbox; nixbox works on it and saves a note
      // to pufferfish.
      (done) => {
        route(["mre", "nixbox"], "text", () => {
          type("nixbox", 2);
          after(2.2, () => route(["nixbox", "mre", "pufferfish"], "api", () =>
            route(["pufferfish", "mre", "nixbox"], "ack", done)));
        });
      },
      // The phone asks mre for a SpiderFoot scan; SpiderFoot queries sources
      // out on the internet and gathers what comes back.
      (done) => {
        flash();
        after(0.4, () => route(["phone", "mre"], "text", () =>
          route(["mre", "spiderfoot"], "api", () => gather("spiderfoot", 3, done))));
      },
      // nixbox gives ARTEX a task through mre; ARTEX goes out gathering.
      (done) => {
        type("nixbox", 0.6);
        after(0.7, () => route(["nixbox", "mre", "artex"], "text", () => gather("artex", 3, done)));
      },
    ];
    // The wake-up first, then the rest at random, never one twice running.
    let lastScene = -1;
    function play(i = Math.floor(Math.random() * (SCENES.length - 1))) {
      if (lastScene >= 0 && i >= lastScene) i++;
      lastScene = i;
      SCENES[i](() => after(1.2, play));
    }
    if (!still) after(0.5, () => play(0));

    // ---- Framing ----
    // The frame is the extent of every cell in use (and the plates), measured
    // in the camera's own axes; the element takes that shape, so the scene
    // fills it at any width.
    const right = new T.Vector3(LOOK.z, 0, -LOOK.x).normalize();
    const up = new T.Vector3().crossVectors(LOOK, right).normalize();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const take = (p: THREE.Vector3) => {
      minX = Math.min(minX, p.dot(right)); maxX = Math.max(maxX, p.dot(right));
      minY = Math.min(minY, p.dot(up)); maxY = Math.max(maxY, p.dot(up));
    };
    // Each thing by the corners of its real box, so the short containers at
    // the back don't leave room above them for something taller.
    scene.updateMatrixWorld();
    for (const n of nodes.values()) {
      const { min, max } = new T.Box3().setFromObject(n.body);
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) take(new T.Vector3(x, y, z));
    }
    for (const [x, z] of outline) take(new T.Vector3(x, 0, z));
    const target = right.clone().multiplyScalar((minX + maxX) / 2).add(up.clone().multiplyScalar((minY + maxY) / 2));
    const halfW = (maxX - minX) / 2 + 0.5, halfH = (maxY - minY) / 2 + 0.8;
    stage.style.aspectRatio = `${(halfW / halfH).toFixed(3)}`;
    camera.position.copy(target).addScaledVector(LOOK, 120);
    camera.lookAt(target);

    let paused = false;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = stage;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      const half = Math.max(halfH, halfW / (w / h));
      camera.left = (-half * w) / h;
      camera.right = (half * w) / h;
      camera.top = half;
      camera.bottom = -half;
      camera.updateProjectionMatrix();
      // Resizing clears the canvas; while paused nothing else redraws it.
      if (paused) renderer.render(scene, camera);
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(stage);
    resize();

    // ---- Hover ----
    // Tested only when the pointer moves, not every frame.
    const ray = new T.Raycaster();
    const pointer = new T.Vector2();
    const bodies = [...nodes.values()].map((n) => n.body);
    let hovered: Node | undefined;
    const hover = (found: Node | undefined) => {
      if (found === hovered) return;
      hovered?.name.color.set(C.text);
      found?.name.color.set(C.primary);
      hovered = found;
      renderer.domElement.style.cursor = found && THINGS[found.id].repo ? "pointer" : "";
    };
    const move = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(bodies, true)[0];
      let found: Node | undefined;
      if (hit) for (const n of nodes.values()) {
        let o: THREE.Object3D | null = hit.object;
        while (o && o !== n.body) o = o.parent;
        if (o) { found = n; break; }
      }
      hover(found);
    };
    const leave = () => hover(undefined);
    const click = () => {
      const repo = hovered && THINGS[hovered.id].repo;
      if (repo) window.open(repo, "_blank", "noopener");
    };
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerleave", leave);
    renderer.domElement.addEventListener("click", click);

    let visible = false;
    let raf = 0;
    let last = 0;
    let lastKey = 0;
    // 30 frames a second: the motion is slow, and it saves the battery.
    // Each frame is due a 30th of a second after the last one was due, not
    // after it was drawn, so a 100 Hz screen still averages 30.
    let due = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now < due - 1) return;
      due = Math.max(due + 1000 / 30, now);
      const dt = Math.min((now - (last || now)) / 1000, 0.1);
      last = now;
      clock += dt;
      // How far each easing below goes this frame: its rate per 60th of a
      // second, compounded over the frame, so the frame rate doesn't matter.
      const ease = (k: number) => 1 - (1 - k) ** (dt * 60);

      if (!still) {
        for (let i = queue.findIndex((q) => q.at <= clock); i >= 0; i = queue.findIndex((q) => q.at <= clock))
          queue.splice(i, 1)[0].fn();
        for (let i = packets.length - 1; i >= 0; i--) {
          const p = packets[i];
          const t = (clock - p.start) / p.dur;
          if (t >= 1) {
            scene.remove(p.obj);
            packets.splice(i, 1);
            p.done();
            continue;
          }
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          p.curve.getPoint(p.back ? 1 - e : e, p.obj.position).y += RIDE + Math.sin(t * Math.PI) * 0.25;
          // A slow turn, so it reads as a thing and not a picture.
          p.obj.rotation.y = Math.sin(clock * 3 + p.start) * 0.45;
        }
      }

      for (const n of nodes.values()) {
        n.lift += ((n === hovered ? 0.4 : 0) - n.lift) * (still ? 1 : ease(0.2));
        n.bob *= 1 - ease(0.1);
        n.body.position.y = n.lift + Math.sin(n.bob * Math.PI) * 0.35;
        if (!n.keyboard || !n.screen) continue;
        if (n.screen.busy <= clock && !still) {
          n.screen.spin += dt * 0.9;
          paint(n.screen);
        }
        if (n.typing > clock && now - lastKey > 60) {
          lastKey = now;
          const k = pick(n.keyboard.keys);
          k.position.y = n.keyboard.rest - 0.07;
          const s = n.screen;
          s.lines[s.lines.length - 1] += 0.08;
          if (s.lines[s.lines.length - 1] > 0.9) s.lines.push(0);
          if (s.lines.length > 6) s.lines.shift();
          paint(s);
        }
        for (const k of n.keyboard.keys) k.position.y += (n.keyboard.rest - k.position.y) * ease(0.3);
      }

      renderer.render(scene, camera);
    };
    // The loop runs while the diagram is on screen and not paused.
    const run = () => {
      cancelAnimationFrame(raf);
      if (!visible || paused) return;
      last = due = 0;
      raf = requestAnimationFrame(draw);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      run();
    });
    visibility.observe(this);

    // Play/pause: just the symbol, floating in the bottom right corner.
    // Paused, the loop stops entirely, as it does off screen.
    const playback = Object.assign(document.createElement("button"), { type: "button", className: "playback" });
    const icon = playback.appendChild(document.createElement("i"));
    icon.setAttribute("aria-hidden", "true");
    const showPlayback = () => {
      icon.className = `codicon codicon-${paused ? "play" : "debug-pause"}`;
      playback.setAttribute("aria-label", paused ? "Play the animation" : "Pause the animation");
    };
    const toggle = () => {
      paused = !paused;
      showPlayback();
      run();
    };
    playback.addEventListener("click", toggle);
    showPlayback();
    // Under reduced motion nothing plays, so there is nothing to pause.
    if (!still) stage.appendChild(playback);

    this.stop = () => {
      cancelAnimationFrame(raf);
      visibility.disconnect();
      sizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("click", click);
      playback.removeEventListener("click", toggle);
      playback.remove();
      links.remove();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as (THREE.Material & { map?: THREE.Texture }) | undefined;
        mat?.map?.dispose();
        mat?.dispose();
      });
      grain.dispose();
      // The packet models not in the scene right now.
      for (const m of models.values()) m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material as (THREE.Material & { map?: THREE.Texture }) | undefined;
        mat?.map?.dispose();
        mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      stage.remove();
      legend.remove();
      gone = true;
    };
  }
}

if (!customElements.get("infra-diagram")) customElements.define("infra-diagram", InfraDiagram);

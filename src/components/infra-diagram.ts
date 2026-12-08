import type * as THREE from "three";
import layersIcon from "@vscode/codicons/src/icons/layers.svg";
import desktopIcon from "@vscode/codicons/src/icons/vm.svg";
import hubotIcon from "@vscode/codicons/src/icons/hubot.svg";
import serverIcon from "@vscode/codicons/src/icons/server.svg";
import { buildKeyboard, buildTv, plastic, plasticGrain, squircleBox, TV } from "./tv-model";

/**
 * `<infra-diagram></infra-diagram>`: the homelab as an isometric 3D scene, for
 * the Homelab page. Three see-through floors stacked one above the other:
 * the machines on the tailnet (and the ESP32 that wakes the desktop), the
 * agents and the model routers they call, and the Docker services Caddy serves
 * at `*.tomweise.dev`. Packets run along the links; the desktop is woken,
 * boots and gets typed on, on a loop. Icon buttons fly the camera to one floor
 * and fade the others.
 *
 * Built like `<tv-card>`: three is imported on first use, it draws only while
 * on screen, and under `prefers-reduced-motion` it holds still. The facts are
 * in the tables below, so keeping it current means editing those.
 */

type FloorId = "devices" | "agents" | "services";
type View = FloorId | "all";
type Kind = "tv" | "phone" | "board" | "gateway" | "router" | "cloud" | "container";

const FLOORS: { id: FloorId; name: string; y: number }[] = [
  { id: "devices", name: "tailnet", y: 0 },
  { id: "agents", name: "agents", y: -10 },
  { id: "services", name: "mre · docker", y: -20 },
];

interface NodeSpec {
  id: string;
  floor: FloorId;
  kind: Kind;
  x: number;
  z: number;
  name?: string;
  sub?: string;
  color?: string;
  scale?: number;
  keyboard?: boolean;
}

const CONTAINERS: [string, string, string][] = [
  ["Jellyfin", "media", "#aa5cc3"],
  ["Immich", "photos", "#e8625a"],
  ["SnapOtter", "image editing", "#e7a33e"],
  ["CyberChef", "data tools", "#9bb7d4"],
  ["CouchDB", "LiveSync", "#d8443c"],
  ["Keycloak", "SSO", "#4aa3df"],
  ["SpiderFoot", "OSINT", "#3fa7a0"],
  ["ARTEX", "pentest agents", "#b9b9c0"],
  ["whoami", "login test", "#5bb08f"],
  ["Glance", "dashboard", "#7c8aa0"],
  ["pufferfish", "agent MCP", "#f2c14e"],
];

const NODES: NodeSpec[] = [
  { id: "nixbox", floor: "devices", kind: "tv", x: -8.5, z: -1.6, name: "nixbox", sub: "desktop", color: "#5b5e65", keyboard: true },
  { id: "esp", floor: "devices", kind: "board", x: -3.6, z: 3, name: "pc-wake", sub: "ESP32 + optocoupler" },
  { id: "mre", floor: "devices", kind: "tv", x: 1.5, z: -1.6, name: "mre", sub: "mini PC · Ubuntu", color: "#4f5b55", scale: 0.85 },
  { id: "nixtop", floor: "devices", kind: "tv", x: 8, z: -2, name: "nixtop", sub: "laptop", color: "#666462", scale: 0.65, keyboard: true },
  { id: "phone", floor: "devices", kind: "phone", x: 12, z: 2.6, name: "phone", sub: "Android" },

  { id: "t3", floor: "agents", kind: "gateway", x: -5.5, z: -2.6, name: "T3 Code", sub: "coding agents" },
  { id: "hermes", floor: "agents", kind: "gateway", x: -5.5, z: 3.6, name: "Hermes", sub: "WhatsApp agent", scale: 0.8 },
  { id: "r1", floor: "agents", kind: "router", x: 2.5, z: -4 },
  { id: "r2", floor: "agents", kind: "router", x: 2.5, z: 0, name: "model routers", sub: "privacy · fallback" },
  { id: "r3", floor: "agents", kind: "router", x: 2.5, z: 4 },
  { id: "models", floor: "agents", kind: "cloud", x: 10, z: 0, name: "model APIs", sub: "HTTPS" },

  { id: "dns", floor: "services", kind: "cloud", x: -12, z: 0.5, name: "*.tomweise.dev", sub: "Cloudflare DNS" },
  { id: "serve", floor: "services", kind: "gateway", x: -7.4, z: 0.5, name: "Tailscale Serve", sub: ":443 · tailnet only", scale: 0.6 },
  { id: "caddy", floor: "services", kind: "gateway", x: -3.4, z: 0.5, name: "Caddy", sub: "wildcard TLS", scale: 0.85 },
  ...CONTAINERS.map(([name, sub, color], i): NodeSpec => ({
    id: name, floor: "services", kind: "container", name, sub, color,
    x: 1.4 + (i % 4) * 3.6, z: -4.2 + Math.floor(i / 4) * 4.2,
  })),
];

type LinkKind = "tailnet" | "wake" | "t3" | "agent" | "web" | "host";
const LINKS: [string, string, LinkKind][] = [
  ["mre", "esp", "wake"],
  ["esp", "nixbox", "wake"],
  ["phone", "mre", "tailnet"],
  ["mre", "nixbox", "tailnet"],
  ["mre", "nixtop", "tailnet"],
  ["mre", "t3", "host"],
  ["t3", "caddy", "host"],
  ["t3", "nixbox", "t3"],
  ["t3", "nixtop", "t3"],
  ...["r1", "r2", "r3"].flatMap((r): [string, string, LinkKind][] => [["t3", r, "agent"], ["hermes", r, "agent"], [r, "models", "agent"]]),
  ["dns", "serve", "web"],
  ["serve", "caddy", "web"],
  ...CONTAINERS.map(([name]): [string, string, LinkKind] => ["caddy", name, "web"]),
];

const CALLOUTS: { node: string; n: number; text: string }[] = [
  { node: "esp", n: 1, text: "mre presses my PC's power button over Wi-Fi" },
  { node: "t3", n: 2, text: "agents run on whichever machine is awake" },
  { node: "caddy", n: 3, text: "every *.tomweise.dev name stays inside the tailnet" },
];

const VIEWS: { id: View; icon: string; label: string }[] = [
  { id: "all", icon: layersIcon, label: "All layers" },
  { id: "devices", icon: desktopIcon, label: "Machines and wake" },
  { id: "agents", icon: hubotIcon, label: "Agents and routers" },
  { id: "services", icon: serverIcon, label: "Services behind Caddy" },
];

const DESCRIPTION =
  "Homelab diagram. Machines on the tailnet: nixbox (desktop), nixtop (laptop), a phone and mre (mini PC). " +
  "mre wakes nixbox through an ESP32 that presses its power button. T3 Code and Hermes run agents on the machines " +
  "and call model APIs through routers. *.tomweise.dev resolves to mre's tailnet address; Tailscale Serve hands it to " +
  "Caddy, which serves " + CONTAINERS.map(([n]) => n).join(", ") + ", each on its own Docker network.";

const STYLE = `
infra-diagram { display: block; position: relative; overflow: hidden; container-type: inline-size;
  border-radius: 8px; background: var(--theme-surface-lowest, #0d0e13); user-select: none; }
infra-diagram canvas { display: block; width: 100%; height: 100%; }
.ifd-labels { position: absolute; inset: 0; pointer-events: none;
  font: clamp(8px, 1.25cqw, 12px)/1.35 "JetBrains Mono", "JetBrains Mono Fallback", monospace; }
.ifd-label { text-align: center; white-space: nowrap; transition: opacity 0.3s; }
.ifd-label > div { position: relative; top: 2.4em; }
.ifd-label b { display: block; color: var(--theme-on-surface, #e3e1e9); font-weight: 600; transition: color 0.2s; }
.ifd-label span { color: var(--theme-outline, #90909a); font-size: 0.85em; transition: opacity 0.3s; }
.ifd-label.hot b { color: var(--theme-primary, #81d4dd); }
.ifd-floor { color: var(--theme-outline, #90909a); font-size: 1.35em; letter-spacing: 0.05em; }
.ifd-callout > div { top: 0; transform: translate(50%, -50%); text-align: left; padding: 0 0 4em 0.6em;
  border-left: 1px solid var(--theme-primary, #81d4dd); color: var(--theme-on-surface, #e3e1e9); }
.ifd-callout i { font-style: normal; color: var(--theme-primary, #81d4dd); font-weight: 700; margin-right: 0.5em; }
.ifd-callout.lit i { text-shadow: 0 0 8px var(--theme-primary, #81d4dd); }
infra-diagram.overview .ifd-label span { opacity: 0; }
infra-diagram.overview .ifd-callout, infra-diagram.overview .ifd-label.minor { opacity: 0 !important; }
.ifd-views { position: absolute; top: 10px; left: 10px; display: flex; gap: 4px; }
.ifd-views button { width: 30px; height: 30px; border: 1px solid var(--theme-outline-variant, #46464f); border-radius: 6px;
  background: var(--theme-surface, #1f1f25); color: var(--theme-outline, #90909a); cursor: pointer; display: grid; place-items: center; padding: 0; }
.ifd-views button::before { content: ""; width: 16px; height: 16px; background: currentColor;
  mask: var(--icon) center / 16px no-repeat; -webkit-mask: var(--icon) center / 16px no-repeat; }
.ifd-views button:hover { color: var(--theme-on-surface, #e3e1e9); }
.ifd-views button[aria-pressed="true"] { color: var(--theme-primary, #81d4dd); border-color: var(--theme-primary, #81d4dd); }
`;

class InfraDiagram extends HTMLElement {
  private stop?: () => void;

  connectedCallback() {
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
    const [T, { mergeVertices }, { CSS2DRenderer, CSS2DObject }] = await Promise.all([
      import("three"),
      import("three/examples/jsm/utils/BufferGeometryUtils.js"),
      import("three/examples/jsm/renderers/CSS2DRenderer.js"),
    ]);
    if (!this.isConnected || this.stop) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(document.documentElement);
    const token = (name: string, fallback: string) => css.getPropertyValue(`--theme-${name}`).trim() || fallback;
    const C = {
      primary: token("primary", "#81d4dd"),
      tertiary: token("tertiary", "#b8c6ea"),
      secondary: token("secondary", "#cce7eb"),
      text: token("on-surface", "#e3e1e9"),
      outline: token("outline", "#90909a"),
      faint: token("outline-variant", "#46464f"),
      surface: token("surface", "#1f1f25"),
      deep: token("surface-lowest", "#0d0e13"),
    };

    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", DESCRIPTION);
    this.appendChild(renderer.domElement);
    const labels = new CSS2DRenderer();
    labels.domElement.className = "ifd-labels";
    this.appendChild(labels.domElement);

    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    const LOOK = new T.Vector3(0.6, 0.8, 1).normalize();
    scene.add(new T.HemisphereLight(0xdfe6ff, 0x30333a, 1.1));
    const key = new T.DirectionalLight(0xffffff, 1.6);
    key.position.set(-3, 8, 6);
    scene.add(key);

    const grain = plasticGrain(T);

    // The page's grid, far below everything, like graph paper under the model.
    const grid = new T.GridHelper(240, 120, C.faint, C.faint);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.35;
    grid.position.y = FLOORS[2].y - 3;
    scene.add(grid);

    // ---- Floors ----
    const PW = 30, PD = 13.5;
    const floorGroups = new Map<FloorId, THREE.Group>();
    const floorLabels = new Map<FloorId, HTMLElement[]>();
    for (const f of FLOORS) {
      const g = new T.Group();
      g.position.y = f.y;
      scene.add(g);
      floorGroups.set(f.id, g);
      floorLabels.set(f.id, []);
      const plate = new T.Mesh(
        new T.PlaneGeometry(PW, PD).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color: C.surface, transparent: true, opacity: 0.45, depthWrite: false }),
      );
      g.add(plate);
      g.add(dashedRect(PW, PD, C.outline, 0.4, 0.25));
      const tag = labelEl(f.name, undefined, "ifd-floor");
      const obj = new CSS2DObject(tag);
      obj.position.set(-PW / 2 + 2.2, 0, PD / 2 - 0.6);
      g.add(obj);
      floorLabels.get(f.id)!.push(tag);
    }

    function dashedRect(w: number, d: number, color: string, dash: number, gap: number) {
      const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]]
        .map(([x, z]) => new T.Vector3(x, 0.02, z));
      const line = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({ color, dashSize: dash, gapSize: gap, transparent: true }));
      line.computeLineDistances();
      return line;
    }

    function labelEl(name: string, sub?: string, cls = "") {
      const el = document.createElement("div");
      el.className = `ifd-label ${cls}`;
      const inner = document.createElement("div");
      const b = document.createElement("b");
      b.textContent = name;
      inner.appendChild(b);
      if (sub) {
        const s = document.createElement("span");
        s.textContent = sub;
        inner.appendChild(s);
      }
      el.appendChild(inner);
      return el;
    }

    // ---- Screens ----
    // Each TV's picture is a small canvas: off, static, a terminal that grows
    // as the keyboard types, or (on mre) a grid of service lights.
    interface Screen { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mode: "off" | "static" | "term" | "lights"; lines: number[]; flash: number[] }
    const screens = new Map<string, Screen>();
    const SCW = 128, SCH = 98;
    function makeScreen(id: string, mode: Screen["mode"]) {
      const canvas = Object.assign(document.createElement("canvas"), { width: SCW, height: SCH });
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      const s: Screen = { ctx: canvas.getContext("2d")!, tex, mode, lines: [0.5, 0.8, 0.3, 0], flash: CONTAINERS.map(() => 0) };
      screens.set(id, s);
      paint(s);
      return s;
    }
    function paint(s: Screen) {
      const { ctx } = s;
      if (s.mode === "static") {
        const img = ctx.createImageData(SCW, SCH);
        for (let i = 0; i < img.data.length; i += 4) {
          const v = Math.random() * 200 + 20;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
          img.data[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      } else {
        ctx.fillStyle = s.mode === "off" ? "#050607" : "#0b0f12";
        ctx.fillRect(0, 0, SCW, SCH);
        if (s.mode === "term") {
          ctx.fillStyle = C.primary;
          ctx.fillRect(0, 0, SCW, 7);
          ctx.fillStyle = C.text;
          s.lines.forEach((w, i) => ctx.fillRect(14, 18 + i * 13, w * 96, 6));
          ctx.fillStyle = C.primary;
          ctx.fillRect(8, 18, 3, 6 + 13 * (s.lines.length - 1));
        } else if (s.mode === "lights") {
          s.flash.forEach((f, i) => {
            const x = 18 + (i % 4) * 26, y = 20 + Math.floor(i / 4) * 24;
            ctx.fillStyle = CONTAINERS[i][2];
            ctx.globalAlpha = 0.35 + 0.65 * f;
            ctx.fillRect(x, y, 16, 12);
          });
          ctx.globalAlpha = 1;
        }
      }
      s.tex.needsUpdate = true;
    }

    // ---- Nodes ----
    interface Node { spec: NodeSpec; group: THREE.Group; body: THREE.Object3D; base: THREE.Vector3; label?: HTMLElement; lift: number; hover: boolean; bob: number; led?: THREE.MeshBasicMaterial; keyboard?: ReturnType<typeof buildKeyboard>; typing: number }
    const nodes = new Map<string, Node>();
    const ledOff = new T.Color(0x2b2f33);
    const ledOn = new T.Color(C.primary);
    for (const spec of NODES) {
      const floor = floorGroups.get(spec.floor)!;
      const group = new T.Group();
      group.position.set(spec.x, 0, spec.z);
      floor.add(group);
      const body = new T.Group();
      group.add(body);
      const s = spec.scale ?? 1;
      const node: Node = { spec, group, body, base: new T.Vector3(), lift: 0, hover: false, bob: 0, typing: 0 };

      if (spec.kind === "tv") {
        const { tv, glass } = buildTv(T, mergeVertices, spec.color ?? "#5b5e65", grain);
        const screen = makeScreen(spec.id, spec.id === "mre" ? "lights" : spec.id === "nixbox" && !still ? "off" : "term");
        const glassMesh = new T.Mesh(glass, new T.MeshStandardMaterial({
          map: screen.tex, emissiveMap: screen.tex, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.15,
        }));
        glassMesh.position.set(0, TV.SY, TV.SIZE / 2);
        tv.add(glassMesh);
        tv.scale.setScalar(s);
        tv.position.y = (TV.SIZE / 2) * s;
        tv.rotation.y = -0.12;
        body.add(tv);
        if (spec.keyboard) {
          const kb = buildKeyboard(T, mergeVertices, spec.color ?? "#5b5e65", grain);
          kb.board.scale.setScalar(s * 0.95);
          kb.board.position.set(0.1, 0, (TV.SIZE / 2 + 1.25) * s);
          kb.board.rotation.y = -0.08;
          body.add(kb.board);
          node.keyboard = kb;
        }
      } else if (spec.kind === "phone") {
        const phone = new T.Mesh(squircleBox(T, mergeVertices, 0.85, 1.7, 0.12, 0.05, 4, 10), plastic(T, "#2c2e33", grain));
        const glow = new T.Mesh(new T.PlaneGeometry(0.72, 1.5), new T.MeshBasicMaterial({ color: C.primary, transparent: true, opacity: 0.55 }));
        glow.position.z = 0.065;
        phone.add(glow);
        phone.position.y = 0.95;
        phone.rotation.set(-0.25, -0.3, 0);
        body.add(phone);
      } else if (spec.kind === "board") {
        // The ESP32 on its green board, a blue optocoupler module, and the
        // wire to the PC's power-switch pins.
        const pcb = new T.Mesh(new T.BoxGeometry(1.2, 0.08, 0.8), new T.MeshStandardMaterial({ color: "#1f6b45", roughness: 0.6 }));
        pcb.position.y = 0.04;
        const chip = new T.Mesh(new T.BoxGeometry(0.42, 0.1, 0.42), new T.MeshStandardMaterial({ color: "#c9ccd2", metalness: 0.8, roughness: 0.3 }));
        chip.position.set(-0.2, 0.13, 0);
        const lcd = new T.Mesh(new T.BoxGeometry(0.4, 0.04, 0.55), new T.MeshStandardMaterial({ color: "#0d1418", roughness: 0.2 }));
        lcd.position.set(0.32, 0.1, 0);
        const opto = new T.Mesh(new T.BoxGeometry(0.5, 0.18, 0.35), new T.MeshStandardMaterial({ color: "#2457b8", roughness: 0.5 }));
        opto.position.set(-0.3, 0.09, -0.95);
        node.led = new T.MeshBasicMaterial({ color: ledOff });
        const led = new T.Mesh(new T.SphereGeometry(0.07, 12, 8), node.led);
        led.position.set(0.42, 0.14, 0.32);
        body.add(pcb, chip, lcd, opto, led);
      } else if (spec.kind === "gateway") {
        // The reference's dotted cube: dark, with a stipple of light, white
        // edges and a slab under it.
        const size = 1.9 * s;
        const box = new T.BoxGeometry(size, size, size);
        const cube = new T.Mesh(box, new T.MeshStandardMaterial({ map: stipple(), emissiveMap: stipple(), emissive: 0xffffff, emissiveIntensity: 0.5, color: 0x16181b }));
        cube.position.y = size / 2 + 0.2;
        const edges = new T.LineSegments(new T.EdgesGeometry(box), new T.LineBasicMaterial({ color: C.text, transparent: true }));
        edges.position.copy(cube.position);
        const slabGeo = new T.BoxGeometry(size + 0.5, 0.2, size + 0.5);
        const slab = new T.Mesh(slabGeo, new T.MeshStandardMaterial({ color: 0x16181b }));
        slab.position.y = 0.1;
        const slabEdges = new T.LineSegments(new T.EdgesGeometry(slabGeo), new T.LineBasicMaterial({ color: C.text, transparent: true }));
        slabEdges.position.y = 0.1;
        node.led = new T.MeshBasicMaterial({ color: ledOff });
        const led = new T.Mesh(new T.SphereGeometry(0.09, 12, 8), node.led);
        led.position.set(-size / 4, size / 2 + 0.2, size / 2 + 0.01);
        body.add(slab, slabEdges, cube, edges, led);
      } else if (spec.kind === "router") {
        const box = new T.Mesh(squircleBox(T, mergeVertices, 1.5, 0.38, 1, 0.1, 4, 10), plastic(T, "#70747c", grain));
        box.position.y = 0.19;
        const port = new T.BoxGeometry(0.16, 0.1, 0.02);
        const portMat = new T.MeshStandardMaterial({ color: 0x0b0c0d });
        for (const x of [-0.35, -0.1, 0.15]) {
          const p = new T.Mesh(port, portMat);
          p.position.set(x, 0.19, 0.51);
          body.add(p);
        }
        const rod = new T.Mesh(new T.CylinderGeometry(0.025, 0.03, 0.9, 8), new T.MeshStandardMaterial({ color: 0x1c1d20 }));
        rod.position.set(0.55, 0.8, -0.3);
        const tip = new T.Mesh(new T.SphereGeometry(0.06, 12, 8), new T.MeshStandardMaterial({ color: 0x1c1d20 }));
        tip.position.set(0.55, 1.25, -0.3);
        node.led = new T.MeshBasicMaterial({ color: ledOff });
        const led = new T.Mesh(new T.SphereGeometry(0.06, 12, 8), node.led);
        led.position.set(0.48, 0.25, 0.5);
        body.add(box, rod, tip, led);
      } else if (spec.kind === "cloud") {
        const puff = new T.MeshStandardMaterial({ color: "#e9ecf2", roughness: 0.9 });
        for (const [x, y, z, r] of [[0, 1.5, 0, 0.9], [-0.9, 1.2, 0.1, 0.65], [0.95, 1.15, 0, 0.7], [0.3, 1.1, 0.5, 0.6], [-0.4, 1.05, -0.4, 0.6]]) {
          const ball = new T.Mesh(new T.SphereGeometry(r, 24, 16), puff);
          ball.position.set(x, y, z);
          body.add(ball);
        }
        const ring = new T.Line(
          new T.BufferGeometry().setFromPoints(new T.EllipseCurve(0, 0, 1.4, 1.4).getPoints(48).map((p) => new T.Vector3(p.x, 0.03, p.y))),
          new T.LineDashedMaterial({ color: C.text, dashSize: 0.12, gapSize: 0.12, transparent: true }),
        );
        ring.computeLineDistances();
        group.add(ring);
      } else if (spec.kind === "container") {
        // Three stacked slabs, like a little rack, on its own dashed plate:
        // its own Docker network, `br-<name>`.
        for (let i = 0; i < 3; i++) {
          const slab = new T.Mesh(squircleBox(T, mergeVertices, 1.3, 0.34, 1.3, 0.1, 4, 10), plastic(T, i === 1 ? spec.color! : "#2f3237", grain));
          slab.position.y = 0.22 + i * 0.4;
          body.add(slab);
        }
        node.led = new T.MeshBasicMaterial({ color: spec.color });
        const led = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), node.led);
        led.position.set(-0.4, 0.62, 0.66);
        body.add(led);
        group.add(dashedRect(2.3, 2.3, C.outline, 0.15, 0.12));
      }

      if (spec.name) {
        node.label = labelEl(spec.name, spec.sub, spec.kind === "container" ? "minor" : "");
        const obj = new CSS2DObject(node.label);
        // In front of the thing, so the name never sits on it.
        if (spec.kind === "tv") obj.position.z = (TV.SIZE / 2 + (spec.keyboard ? 2.1 : 0.3)) * s;
        else if (spec.kind === "gateway") obj.position.z = 1.2 * s + 0.4;
        group.add(obj);
        floorLabels.get(spec.floor)!.push(node.label);
      }
      nodes.set(spec.id, node);
    }

    function stipple() {
      const canvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 90; i++) ctx.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1);
      const tex = new T.CanvasTexture(canvas);
      tex.magFilter = T.NearestFilter;
      tex.colorSpace = T.SRGBColorSpace;
      return tex;
    }

    const callouts = CALLOUTS.map(({ node, n, text }) => {
      const el = labelEl("", undefined, "ifd-callout");
      const b = el.querySelector("b")!;
      const num = document.createElement("i");
      num.textContent = String(n);
      b.append(num, text);
      const obj = new CSS2DObject(el);
      obj.position.set(0, 2, 0);
      nodes.get(node)!.group.add(obj);
      floorLabels.get(nodes.get(node)!.spec.floor)!.push(el);
      return el;
    });

    // ---- Links ----
    const LINK_COLOR: Record<LinkKind, string> = {
      tailnet: C.outline, wake: C.primary, t3: C.tertiary, agent: C.secondary, web: C.text, host: C.faint,
    };
    const curves = new Map<string, THREE.Curve<THREE.Vector3>>();
    scene.updateMatrixWorld(true);
    const at = (id: string) => {
      const p = nodes.get(id)!.group.getWorldPosition(new T.Vector3());
      p.y += 0.06;
      return p;
    };
    for (const [from, to, kind] of LINKS) {
      const a = at(from), b = at(to);
      const curve: THREE.Curve<THREE.Vector3> = a.y === b.y
        ? new T.LineCurve3(a, b)
        : new T.QuadraticBezierCurve3(a, new T.Vector3((a.x + b.x) / 2, Math.max(a.y, b.y) + 1.5, (a.z + b.z) / 2), b);
      curves.set(`${from}>${to}`, curve);
      const dashed = kind === "tailnet" || kind === "host" || kind === "t3";
      const material = dashed
        ? new T.LineDashedMaterial({ color: LINK_COLOR[kind], dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: kind === "host" ? 0.7 : 0.85 })
        : new T.LineBasicMaterial({ color: LINK_COLOR[kind], transparent: true, opacity: kind === "web" ? 0.45 : 0.85 });
      const line = new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(a.y === b.y ? 1 : 40)), material);
      if (dashed) line.computeLineDistances();
      scene.add(line);
      line.userData.floors = [nodes.get(from)!.spec.floor, nodes.get(to)!.spec.floor];
    }

    // ---- Packets ----
    const glowCanvas = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
    const gctx = glowCanvas.getContext("2d")!;
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.6)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    const glowTex = new T.CanvasTexture(glowCanvas);
    interface Packet { sprite: THREE.Sprite; curve: THREE.Curve<THREE.Vector3>; back: boolean; start: number; dur: number; done: () => void }
    const packets: Packet[] = [];
    let clock = 0;
    function send(from: string, to: string, dur: number, color: string, done: () => void = () => {}) {
      const curve = curves.get(`${from}>${to}`) ?? curves.get(`${to}>${from}`);
      if (!curve) return;
      const sprite = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
      sprite.scale.setScalar(0.75);
      scene.add(sprite);
      packets.push({ sprite, curve, back: !curves.has(`${from}>${to}`), start: clock, dur, done });
    }

    // ---- The story ----
    // A queue of things to do at a time on the diagram's own clock, which
    // stands still while it is off screen.
    const queue: { at: number; fn: () => void }[] = [];
    const after = (s: number, fn: () => void) => queue.push({ at: clock + s, fn });
    const blink = (id: string, s = 0.35) => {
      const n = nodes.get(id)!;
      if (!n.led) return;
      n.led.color.copy(ledOn);
      after(s, () => n.led!.color.copy(n.spec.kind === "container" ? new T.Color(n.spec.color) : ledOff));
    };
    const type = (id: string, s: number) => (nodes.get(id)!.typing = Math.max(nodes.get(id)!.typing, clock + s));
    let nixboxOn = still;

    function wakeStory() {
      const nixbox = screens.get("nixbox")!;
      nixbox.mode = "off";
      nixboxOn = false;
      paint(nixbox);
      after(0.8, () => {
        callouts[0].classList.add("lit");
        send("mre", "esp", 1.3, C.primary, () => {
          blink("esp", 0.5);
          send("esp", "nixbox", 0.7, C.primary, () => {
            nixbox.mode = "static";
            after(1.6, () => {
              nixbox.mode = "term";
              nixbox.lines = [0.3, 0];
              paint(nixbox);
              nixboxOn = true;
              callouts[0].classList.remove("lit");
            });
          });
        });
      });
      // Asleep again a while later, and the story starts over.
      after(16, wakeStory);
    }

    function agentRound() {
      const from = Math.random() < 0.7 ? "t3" : "hermes";
      const r = ["r1", "r2", "r3"][Math.floor(Math.random() * 3)];
      blink(from);
      send(from, r, 0.8, C.secondary, () => {
        blink(r);
        send(r, "models", 0.9, C.secondary, () =>
          send("models", r, 0.9, C.secondary, () => {
            blink(r);
            send(r, from, 0.8, C.secondary, () => {
              blink(from);
              if (from !== "t3") return;
              const target = nixboxOn && Math.random() < 0.6 ? "nixbox" : "nixtop";
              callouts[1].classList.add("lit");
              send("t3", target, 1.1, C.tertiary, () => {
                type(target, 1.6);
                callouts[1].classList.remove("lit");
              });
            });
          }));
      });
      after(1.4 + Math.random() * 1.2, agentRound);
    }

    function webRound() {
      const i = Math.floor(Math.random() * CONTAINERS.length);
      const [name] = CONTAINERS[i];
      send("dns", "serve", 0.6, C.text, () =>
        send("serve", "caddy", 0.5, C.text, () => {
          blink("caddy", 0.2);
          send("caddy", name, 0.8, CONTAINERS[i][2], () => {
            nodes.get(name)!.bob = 1;
            screens.get("mre")!.flash[i] = 1;
          });
        }));
      after(0.7 + Math.random() * 0.8, webRound);
    }

    function phoneRound() {
      send("phone", "mre", 1.2, C.outline);
      after(3 + Math.random() * 3, phoneRound);
    }

    if (!still) {
      wakeStory();
      agentRound();
      after(0.3, webRound);
      after(1, phoneRound);
    }

    // ---- Views ----
    let view: View = "all";
    const alpha = new Map<FloorId, number>(FLOORS.map((f) => [f.id, 1]));
    const views = document.createElement("div");
    views.className = "ifd-views";
    const buttons = VIEWS.map((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", v.label);
      b.style.setProperty("--icon", `url("${v.icon}")`);
      b.addEventListener("click", () => setView(v.id));
      views.appendChild(b);
      return b;
    });
    this.appendChild(views);

    // Each view's frame: the centre and size that fit its floors, measured in
    // the camera's own axes so it fits whatever the element's shape.
    const camTarget = new T.Vector3();
    let camHalf = 10;
    const goal = { target: new T.Vector3(), half: 10 };
    const frame = (v: View) => {
      const fs = v === "all" ? FLOORS : FLOORS.filter((f) => f.id === v);
      const right = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), LOOK).normalize();
      const up = new T.Vector3().crossVectors(LOOK, right).normalize();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const f of fs)
        for (const [x, z] of [[-PW / 2, -PD / 2], [PW / 2, -PD / 2], [PW / 2, PD / 2], [-PW / 2, PD / 2]])
          for (const dy of [0, 3.2]) {
            const p = new T.Vector3(x, f.y + dy, z);
            minX = Math.min(minX, p.dot(right)); maxX = Math.max(maxX, p.dot(right));
            minY = Math.min(minY, p.dot(up)); maxY = Math.max(maxY, p.dot(up));
          }
      const target = right.multiplyScalar((minX + maxX) / 2).add(up.multiplyScalar((minY + maxY) / 2));
      const aspect = this.clientWidth / Math.max(this.clientHeight, 1);
      // The buttons sit over the top-left, so leave a little room.
      const half = Math.max((maxY - minY) / 2, (maxX - minX) / 2 / aspect) * 1.06;
      return { target, half };
    };
    const setView = (v: View) => {
      view = v;
      Object.assign(goal, frame(v));
      this.classList.toggle("overview", v === "all");
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(VIEWS[i].id === v)));
      if (still) jump();
    };
    const jump = () => {
      camTarget.copy(goal.target);
      camHalf = goal.half;
      for (const f of FLOORS) setAlpha(f.id, view === "all" || view === f.id ? 1 : 0.08);
    };

    function setAlpha(id: FloorId, a: number) {
      alpha.set(id, a);
      floorGroups.get(id)!.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (!m) return;
        // Remember what the material was before any fading.
        m.userData.base ??= m.opacity;
        m.userData.transparent ??= m.transparent;
        const transparent = m.userData.transparent || a < 0.999;
        if (transparent !== m.transparent) {
          m.transparent = transparent;
          m.needsUpdate = true;
        }
        m.opacity = m.userData.base * a;
      });
      for (const el of floorLabels.get(id)!) el.style.opacity = String(a < 0.5 ? 0 : a);
    }
    const linkLines: THREE.Line[] = [];
    scene.traverse((o) => { if (o instanceof T.Line && o.userData.floors) linkLines.push(o); });

    // ---- Hover ----
    const ray = new T.Raycaster();
    const pointer = new T.Vector2(9, 9);
    let hovered: Node | undefined;
    const move = (e: PointerEvent) => {
      const r = this.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    };
    const leave = () => pointer.set(9, 9);
    const click = () => {
      if (hovered && view !== hovered.spec.floor) setView(hovered.spec.floor);
    };
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerleave", leave);
    renderer.domElement.addEventListener("click", click);
    const pickables = [...nodes.values()].map((n) => n.body);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = this;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      labels.setSize(w, h);
      Object.assign(goal, frame(view));
      if (still) jump();
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(this);
    setView("all");
    resize();
    jump();

    let visible = false;
    let raf = 0;
    let last = 0;
    let lastStatic = 0;
    let lastKey = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min((now - (last || now)) / 1000, 0.1);
      last = now;
      clock += dt;

      // The camera eases toward its view; the floors fade with it.
      const ease = still ? 1 : 1 - Math.exp(-dt * 5);
      camTarget.lerp(goal.target, ease);
      camHalf += (goal.half - camHalf) * ease;
      for (const f of FLOORS) {
        const want = view === "all" || view === f.id ? 1 : 0.08;
        const a = alpha.get(f.id)!;
        if (Math.abs(want - a) > 0.002) setAlpha(f.id, a + (want - a) * ease);
      }
      for (const line of linkLines) {
        const [a, b] = line.userData.floors as FloorId[];
        const m = line.material as THREE.Material;
        m.userData.base ??= m.opacity;
        m.opacity = m.userData.base * Math.min(alpha.get(a)!, alpha.get(b)!);
      }
      const aspect = this.clientWidth / Math.max(this.clientHeight, 1);
      camera.left = -camHalf * aspect;
      camera.right = camHalf * aspect;
      camera.top = camHalf;
      camera.bottom = -camHalf;
      camera.position.copy(camTarget).addScaledVector(LOOK, 120);
      camera.lookAt(camTarget);
      camera.updateProjectionMatrix();

      // Hover: the node under the pointer lifts a little.
      ray.setFromCamera(pointer, camera);
      const hit = ray.intersectObjects(pickables, true)[0];
      let found: Node | undefined;
      if (hit) for (const n of nodes.values()) {
        let o: THREE.Object3D | null = hit.object;
        while (o && o !== n.body) o = o.parent;
        if (o && (view === "all" || view === n.spec.floor)) { found = n; break; }
      }
      if (found !== hovered) {
        hovered?.label?.classList.remove("hot");
        found?.label?.classList.add("hot");
        hovered = found;
        renderer.domElement.style.cursor = found ? "pointer" : "";
      }

      if (!still) {
        while (queue.length) {
          const i = queue.findIndex((q) => q.at <= clock);
          if (i < 0) break;
          queue.splice(i, 1)[0].fn();
        }
        for (let i = packets.length - 1; i >= 0; i--) {
          const p = packets[i];
          const t = (clock - p.start) / p.dur;
          if (t >= 1) {
            scene.remove(p.sprite);
            p.sprite.material.dispose();
            packets.splice(i, 1);
            p.done();
            continue;
          }
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          p.curve.getPoint(p.back ? 1 - e : e, p.sprite.position).y += 0.25;
        }
      }

      for (const n of nodes.values()) {
        n.lift += ((n === hovered ? 0.35 : 0) - n.lift) * (still ? 1 : 0.2);
        n.bob *= 0.9;
        n.body.position.y = n.lift + Math.sin(n.bob * Math.PI) * 0.35;
        if (n.keyboard) {
          const typing = n.typing > clock;
          if (typing && now - lastKey > 60) {
            lastKey = now;
            const k = n.keyboard.keys[Math.floor(Math.random() * n.keyboard.keys.length)];
            k.position.y = n.keyboard.rest - 0.07;
            const s = screens.get(n.spec.id)!;
            s.lines[s.lines.length - 1] += 0.06;
            if (s.lines[s.lines.length - 1] > 0.9) s.lines.push(0);
            if (s.lines.length > 6) s.lines.shift();
            paint(s);
          }
          for (const k of n.keyboard.keys) k.position.y += (n.keyboard.rest - k.position.y) * 0.3;
        }
      }
      if (now - lastStatic > 80) {
        lastStatic = now;
        for (const s of screens.values()) {
          if (s.mode === "static") paint(s);
          if (s.mode === "lights" && s.flash.some((f) => f > 0.01)) {
            s.flash = s.flash.map((f) => f * 0.75);
            paint(s);
          }
        }
      }

      renderer.render(scene, camera);
      labels.render(scene, camera);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      if (visible) {
        last = 0;
        raf = requestAnimationFrame(draw);
      } else cancelAnimationFrame(raf);
    });
    visibility.observe(this);

    this.stop = () => {
      cancelAnimationFrame(raf);
      visibility.disconnect();
      sizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerleave", leave);
      renderer.domElement.removeEventListener("click", click);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material & { map?: THREE.Texture; emissiveMap?: THREE.Texture } | undefined;
        mat?.map?.dispose();
        mat?.emissiveMap?.dispose();
        mat?.dispose();
      });
      grain.dispose();
      glowTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      labels.domElement.remove();
      views.remove();
    };
  }
}

if (!customElements.get("infra-diagram")) customElements.define("infra-diagram", InfraDiagram);

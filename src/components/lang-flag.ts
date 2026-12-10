import type * as THREE from "three";
import { plastic, plasticGrain } from "./tv-model";
import { inGenie } from "../utils/genie";

/**
 * `<lang-flag code="de" tilt="-14"></lang-flag>`: a country's flag as a little
 * cloth flag waving on a pole with a plastic foot, in the style of the homelab
 * diagram's containers, for the language list. It takes the size CSS gives it.
 * Built like `<tv-card>`: three is imported on first use, it draws only while
 * on screen, turns toward the pointer while its row is hovered, and holds
 * still under `prefers-reduced-motion`.
 */

/** The cloth's measures (the flag is 3:2), where it hangs on the pole, and its ripple. */
const W = 2.7, H = 1.8, TOP = 3.4, POLE = 0.1, AMP = 0.2;
const FLAG_PX = 384;

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** A star with `r` outer radius, one point turned toward `toward` (an angle, 0 = up). */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, toward = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = toward + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.382 : r;
    c[i ? "lineTo" : "moveTo"](x + Math.sin(a) * d, y - Math.cos(a) * d);
  }
  c.closePath();
  c.fill();
}

const bands = (colors: string[], vertical: boolean): Paint => (c, w, h) => {
  colors.forEach((color, i) => {
    c.fillStyle = color;
    if (vertical) c.fillRect((i * w) / colors.length, 0, w / colors.length + 1, h);
    else c.fillRect(0, (i * h) / colors.length, w, h / colors.length + 1);
  });
};

/** One flag per language code; add a country by adding a painter here. */
const FLAGS: Record<string, Paint> = {
  de: bands(["#000000", "#dd0000", "#ffce00"], false),
  fr: bands(["#0055a4", "#ffffff", "#ef4135"], true),
  jp: (c, w, h) => {
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#bc002d";
    c.beginPath();
    c.arc(w / 2, h / 2, h * 0.3, 0, Math.PI * 2);
    c.fill();
  },
  cn: (c, w, h) => {
    c.fillStyle = "#de2910";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffde00";
    const u = w / 30;
    star(c, 5 * u, 5 * u, 3 * u);
    // Each small star points one of its tips at the big one.
    for (const [x, y] of [[10, 2], [12, 4], [12, 7], [10, 9]]) {
      star(c, x * u, y * u, u, Math.atan2(x - 5, 5 - y) + Math.PI);
    }
  },
  gb: (c, w, h) => {
    const cross = (width: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(w / 2, 0); c.lineTo(w / 2, h);
      c.moveTo(0, h / 2); c.lineTo(w, h / 2);
      c.stroke();
    };
    const diagonals = (width: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(0, 0); c.lineTo(w, h);
      c.moveTo(w, 0); c.lineTo(0, h);
      c.stroke();
    };
    c.fillStyle = "#012169";
    c.fillRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    diagonals(h * 0.2, "#ffffff");
    diagonals(h * 0.07, "#c8102e");
    c.restore();
    cross(h * 0.33, "#ffffff");
    cross(h * 0.2, "#c8102e");
  },
};

class LangFlag extends HTMLElement {
  private stop?: () => void;

  connectedCallback() {
    // A closing window's copies fly to the launcher: no scene for each.
    if (inGenie(this)) return;
    this.style.display = "block";
    void this.start();
  }

  disconnectedCallback() {
    this.stop?.();
    this.stop = undefined;
  }

  private async start() {
    const T = await import("three");
    // Removed from the page while three loaded.
    if (!this.isConnected || this.stop) return;

    const paint = FLAGS[this.getAttribute("code") ?? ""];
    if (!paint) return;
    const tilt = (Number(this.getAttribute("tilt")) * Math.PI) / 180;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    this.appendChild(renderer.domElement);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(W / 2, 1.8, 8.2);
    camera.lookAt(W / 2, 1.75, 0);
    scene.add(new T.HemisphereLight(0xffffff, 0x3a3d48, 1.3));
    const key = new T.DirectionalLight(0xffffff, 1.7);
    key.position.set(-3, 5, 6);
    scene.add(key);

    const grain = plasticGrain(T);
    const stand = new T.Group();
    scene.add(stand);

    const metal = new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.9 });
    const foot = new T.Mesh(new T.CylinderGeometry(0.7, 0.8, 0.14, 32), plastic(T, "#eef0f4", grain));
    foot.position.y = 0.07;
    const pole = new T.Mesh(new T.CylinderGeometry(POLE / 2, POLE / 2, TOP + 0.2, 12), metal);
    pole.position.y = (TOP + 0.2) / 2;
    const knob = new T.Mesh(new T.SphereGeometry(0.14, 16, 12), metal);
    knob.position.y = TOP + 0.3;
    stand.add(foot, pole, knob);

    const canvas = Object.assign(document.createElement("canvas"), { width: FLAG_PX, height: (FLAG_PX * 2) / 3 });
    paint(canvas.getContext("2d")!, canvas.width, canvas.height);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    // Cloth: a finely cut plane, rippled from the pole outward, seen from both sides.
    const cloth = new T.PlaneGeometry(W, H, 36, 24);
    cloth.translate(POLE / 2 + W / 2, TOP - H / 2, 0);
    const flag = new T.Mesh(cloth, new T.MeshStandardMaterial({ map, roughness: 0.8, side: T.DoubleSide }));
    stand.add(flag);
    const pos = cloth.attributes.position;
    const wave = (t: number) => {
      for (let i = 0; i < pos.count; i++) {
        const u = (pos.getX(i) - POLE / 2) / W;
        const v = (TOP - pos.getY(i)) / H;
        pos.setZ(i, AMP * u * (Math.sin(u * 7 - t * 3) + 0.35 * Math.sin(u * 13 + v * 3 - t * 4.3)));
      }
      pos.needsUpdate = true;
      cloth.computeVertexNormals();
    };
    wave(0.6);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = this;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (still) renderer.render(scene, camera);
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(this);
    stand.rotation.y = tilt;
    resize();

    // Hovered, the flag turns to face the pointer; otherwise it rests at `tilt`.
    let aimX = 0, aimY = 0, hover = false;
    const row: HTMLElement = this.closest("li") ?? this;
    const aim = (e: PointerEvent) => {
      const r = this.getBoundingClientRect();
      aimY = Math.max(-1, Math.min(1, ((e.clientX - (r.left + r.width / 2)) / r.width) * 0.9));
      aimX = Math.max(-0.5, Math.min(0.5, ((e.clientY - (r.top + r.height / 2)) / r.height) * 0.5));
    };
    const enter = () => (hover = true);
    const leave = () => (hover = false);
    if (!still) {
      row.addEventListener("pointermove", aim);
      row.addEventListener("pointerenter", enter);
      row.addEventListener("pointerleave", leave);
    }

    let visible = false;
    let raf = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const toY = hover ? aimY : tilt;
      const toX = hover ? aimX : 0;
      stand.rotation.y += (toY - stand.rotation.y) * 0.12;
      stand.rotation.x += (toX - stand.rotation.x) * 0.12;
      wave(now / 1000);
      renderer.render(scene, camera);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      if (still) return;
      if (visible) raf = requestAnimationFrame(draw);
      else cancelAnimationFrame(raf);
    });
    visibility.observe(this);

    this.stop = () => {
      cancelAnimationFrame(raf);
      visibility.disconnect();
      sizeObserver.disconnect();
      row.removeEventListener("pointermove", aim);
      row.removeEventListener("pointerenter", enter);
      row.removeEventListener("pointerleave", leave);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      map.dispose();
      grain.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }
}

if (!customElements.get("lang-flag")) customElements.define("lang-flag", LangFlag);

import type * as THREE from "three";
import { buildTv, plasticGrain, TV } from "./tv-model";
import { inGenie } from "../utils/genie";

/**
 * `<tv-card video="projects/arch/demo.mp4" tilt="-14" color="#5b5e65"></tv-card>`: a small CRT
 * television in real 3D, for the README's cards. Without `video` the screen
 * shows static. With `image="og-image.png"` it shows that picture, cropped to
 * fill the screen. With `page="https://…"` the screen shows that web page live
 * instead, in an iframe. A custom element, so a markdown file can use it as
 * plain HTML and nothing in FileView has to know about it.
 *
 * three.js is imported on first use, so it stays out of the main bundle. It
 * draws only while on screen, and turns toward the pointer while hovered.
 * Clicks fall through to the element's parent, which is the link.
 */
class TvCard extends HTMLElement {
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
    const [THREE, { mergeVertices }] = await Promise.all([
      import("three"),
      import("three/examples/jsm/utils/BufferGeometryUtils.js"),
    ]);
    // Inside an iframe, a page TV shows static instead: a TV showing this site
    // would otherwise hold TVs showing this site, and so on down.
    const page = window.top === window.self ? this.getAttribute("page") : null;
    const css3d = page ? await import("three/examples/jsm/renderers/CSS3DRenderer.js") : undefined;
    // Removed from the page while three loaded.
    if (!this.isConnected) return;

    const tilt = (Number(this.getAttribute("tilt")) * Math.PI) / 180;
    const src = this.getAttribute("video");
    const picture = this.getAttribute("image");
    const color = this.getAttribute("color") ?? "#5b5e65";

    this.style.position = "relative";
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.domElement.style.cssText = "position:relative;display:block;width:100%;height:100%";
    this.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0.1, 8.6);
    scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x30333a, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(-3, 4, 5);
    scene.add(key);

    const tv = new THREE.Group();
    scene.add(tv);

    const grain = plasticGrain(THREE);
    const { tv: model, glass } = buildTv(THREE, mergeVertices, color, grain);
    tv.add(model);
    const { SIZE, SW, SH, SY } = TV;
    const half = SIZE / 2;

    const noise = document.createElement("canvas");
    noise.width = noise.height = 96;
    const noiseCtx = noise.getContext("2d")!;
    const image = noiseCtx.createImageData(96, 96);
    const drawNoise = () => {
      for (let i = 0; i < image.data.length; i += 4) {
        const v = Math.random() * 200 + 20;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
        image.data[i + 3] = 255;
      }
      noiseCtx.putImageData(image, 0, 0);
    };
    drawNoise();

    let video: HTMLVideoElement | undefined;
    let map: THREE.Texture;
    if (src) {
      video = Object.assign(document.createElement("video"), {
        src, muted: true, loop: true, playsInline: true, crossOrigin: "anonymous",
      });
      map = new THREE.VideoTexture(video);
    } else if (picture) {
      // Cropped like `object-fit: cover`: the picture is not squeezed to the screen's shape.
      map = new THREE.TextureLoader().load(picture, (tex) => {
        const { width, height } = tex.image as HTMLImageElement;
        const fit = width / height / (SW / SH);
        if (fit > 1) tex.repeat.x = 1 / fit;
        else tex.repeat.y = fit;
        tex.offset.set((1 - tex.repeat.x) / 2, (1 - tex.repeat.y) / 2);
      });
    } else {
      map = new THREE.CanvasTexture(noise);
    }
    map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(glass, page
      // A hole: writes transparent pixels, so the iframe behind the canvas
      // shows through exactly where the screen is, corners and all.
      ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, blending: THREE.NoBlending })
      : new THREE.MeshStandardMaterial({
        map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.15,
      }));
    screen.position.set(0, SY, half);
    tv.add(screen);

    // The page: an iframe laid out at desktop width, then placed and scaled by
    // CSS 3D transforms to sit just in front of the screen, behind the canvas.
    // It ignores the pointer, so a click still goes to the card's link.
    let cssRenderer: InstanceType<NonNullable<typeof css3d>["CSS3DRenderer"]> | undefined;
    if (page && css3d) {
      const IW = 1024, IH = Math.round((IW * SH) / SW);
      const iframe = Object.assign(document.createElement("iframe"), { src: page, loading: "lazy", tabIndex: -1 });
      iframe.setAttribute("aria-hidden", "true");
      const web = new css3d.CSS3DObject(iframe);
      Object.assign(iframe.style, { width: `${IW}px`, height: `${IH}px`, border: "0", background: "#fff", pointerEvents: "none" });
      web.position.set(0, SY, half + 0.05);
      web.scale.setScalar(SW / IW);
      tv.add(web);
      cssRenderer = new css3d.CSS3DRenderer();
      Object.assign(cssRenderer.domElement.style, { position: "absolute", top: "0", left: "0", pointerEvents: "none" });
      this.insertBefore(cssRenderer.domElement, renderer.domElement);
    }

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = this;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      cssRenderer?.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(this);
    resize();

    // Hovered, the TV turns to face the pointer; otherwise it rests at `tilt`.
    let aimX = 0, aimY = 0, hover = false;
    const aim = (e: PointerEvent) => {
      const r = this.getBoundingClientRect();
      aimY = ((e.clientX - r.left) / r.width - 0.5) * 1.1;
      aimX = ((e.clientY - r.top) / r.height - 0.5) * 0.7;
    };
    const enter = () => (hover = true);
    const leave = () => (hover = false);
    const link = this.parentElement ?? this;
    link.addEventListener("pointermove", aim);
    link.addEventListener("pointerenter", enter);
    link.addEventListener("pointerleave", leave);

    let visible = false;
    let frame = 0;
    let lastNoise = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const toY = hover ? aimY : tilt;
      const toX = hover ? aimX : -0.18;
      tv.rotation.y += (toY - tv.rotation.y) * 0.12;
      tv.rotation.x += (toX - tv.rotation.x) * 0.12;
      if (!src && !picture && !page && now - lastNoise > 80) {
        lastNoise = now;
        drawNoise();
        map.needsUpdate = true;
      }
      renderer.render(scene, camera);
      cssRenderer?.render(scene, camera);
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      if (visible) {
        void video?.play().catch(() => {});
        frame = requestAnimationFrame(draw);
      } else {
        video?.pause();
        cancelAnimationFrame(frame);
      }
    });
    visibility.observe(this);

    this.stop = () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      sizeObserver.disconnect();
      link.removeEventListener("pointermove", aim);
      link.removeEventListener("pointerenter", enter);
      link.removeEventListener("pointerleave", leave);
      video?.pause();
      video?.removeAttribute("src");
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      map.dispose();
      grain.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      cssRenderer?.domElement.remove();
    };
  }
}

if (!customElements.get("tv-card")) customElements.define("tv-card", TvCard);

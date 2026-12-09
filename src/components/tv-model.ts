import type * as THREE from "three";
import type { mergeVertices as MergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Three = typeof THREE;

/** The TV's measures, for whoever puts a picture on its screen. */
export const TV = { SIZE: 2.8, SW: 2.15, SH: 1.65, SY: 0.3 } as const;

/**
 * A box whose edges and corners are squircles. Start from a subdivided box,
 * then pull every point to a distance `r` from the inner box that is measured
 * with the N-norm (|x|^N+|y|^N+|z|^N)^(1/N), not the 2-norm a round corner
 * uses. The higher the norm, the squarer the ball: that is the 3D squircle:
 * flatter along the sides, tighter at the corner. The flat faces come out
 * unchanged.
 *
 * `segments` counts the steps across one rounded edge. The flat middle of a
 * face is a single quad, so a box costs about 6 * 2 * (2 * segments + 1)^2
 * triangles, however big it is. The normals come from the surface's gradient,
 * not from the triangles, so the big flat quads stay evenly lit.
 */
export function squircleBox(T: Three, mergeVertices: typeof MergeVertices, w: number, h: number, d: number, r: number, n: number, segments = 12, view?: { x: number; y: number; z: number }) {
  const steps = 2 * segments + 1;
  const box = new T.BoxGeometry(w, h, d, steps, steps, steps);
  box.deleteAttribute("normal");
  box.deleteAttribute("uv");
  // Move the evenly spaced grid lines: `segments` of them inside each rounded
  // edge, none across the flat middle.
  const bx = box.attributes.position;
  const squeeze = (v: number, half: number) => {
    const i = Math.round(((v + half) / (2 * half)) * steps);
    return i <= segments ? -half + (r * i) / segments : half - r + (r * (i - segments - 1)) / segments;
  };
  for (let i = 0; i < bx.count; i++) bx.setXYZ(i, squeeze(bx.getX(i), w / 2), squeeze(bx.getY(i), h / 2), squeeze(bx.getZ(i), d / 2));
  const body = mergeVertices(box);
  const inner = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const p = new T.Vector3();
  const bp = body.attributes.position;
  const normals = new Float32Array(bp.count * 3);
  for (let i = 0; i < bp.count; i++) {
    p.fromBufferAttribute(bp, i);
    const c = p.clone().clamp(inner.clone().negate(), inner);
    p.sub(c);
    const len = (Math.abs(p.x) ** n + Math.abs(p.y) ** n + Math.abs(p.z) ** n) ** (1 / n);
    if (len > 0) p.multiplyScalar(r / len);
    bp.setXYZ(i, c.x + p.x, c.y + p.y, c.z + p.z);
    // The surface is |x|^N + |y|^N + |z|^N = r^N around `c`: its normal is the gradient.
    const nv = new T.Vector3(Math.sign(p.x) * Math.abs(p.x) ** (n - 1), Math.sign(p.y) * Math.abs(p.y) ** (n - 1), Math.sign(p.z) * Math.abs(p.z) ** (n - 1)).normalize();
    normals.set([nv.x, nv.y, nv.z], i * 3);
  }
  body.setAttribute("normal", new T.BufferAttribute(normals, 3));

  // With a fixed camera (`view`: from the scene towards it), the triangles that
  // clearly face away are never seen, so they are not kept. Sides that are
  // edge-on stay.
  if (view) {
    const bn = body.attributes.normal, idx = body.index!, keep: number[] = [];
    const away = (i: number) => bn.getX(i) * view.x + bn.getY(i) * view.y + bn.getZ(i) * view.z < -0.2;
    for (let i = 0; i < idx.count; i += 3) {
      const a = idx.getX(i), b = idx.getX(i + 1), c = idx.getX(i + 2);
      if (!(away(a) && away(b) && away(c))) keep.push(a, b, c);
    }
    body.setIndex(keep);
  }

  // The body has no uvs, so each point is projected flat along the axis its
  // normal points down; the grain is too fine for the seams on the rounded
  // edges to show.
  const bn = body.attributes.normal;
  const uvs = new Float32Array(bp.count * 2);
  for (let i = 0; i < bp.count; i++) {
    const nx = Math.abs(bn.getX(i)), ny = Math.abs(bn.getY(i)), nz = Math.abs(bn.getZ(i));
    const [u, v] = nx >= ny && nx >= nz ? [bp.getZ(i), bp.getY(i)] : ny >= nz ? [bp.getX(i), bp.getZ(i)] : [bp.getX(i), bp.getY(i)];
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  body.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  return body;
}

/** Moulded-plastic grain: fine noise, used as a bump and roughness map. */
export function plasticGrain(T: Three) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = 110 + Math.random() * 90;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const grain = new T.CanvasTexture(canvas);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.repeat.set(3, 3);
  grain.anisotropy = 4;
  return grain;
}

export const plastic = (T: Three, color: THREE.ColorRepresentation, grain: THREE.Texture) =>
  new T.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.2, roughnessMap: grain, bumpMap: grain, bumpScale: 4 });

/**
 * A small CRT television, facing +z, centred on the origin. The screen is
 * left to the caller, who gets its geometry as `glass` and places it at
 * `(0, TV.SY, TV.SIZE / 2)`: a card shows a video on it, the infra diagram a
 * desktop.
 */
export function buildTv(T: Three, mergeVertices: typeof MergeVertices, color: THREE.ColorRepresentation, grain: THREE.Texture) {
  const { SIZE, SW, SH, SY } = TV;
  const R = 1.2, N = 4;
  const half = SIZE / 2;
  const tv = new T.Group();
  tv.add(new T.Mesh(squircleBox(T, mergeVertices, SIZE, SIZE, SIZE, R, N), plastic(T, color, grain)));

  // Depth of the front face at (x, y), from the same N-norm as the body.
  const front = (x: number, y: number) => {
    const inner = half - R;
    const dx = Math.max(Math.abs(x) - inner, 0);
    const dy = Math.max(Math.abs(y) - inner, 0);
    const t = Math.max(1 - (dx ** N + dy ** N) / R ** N, 0);
    return inner + R * t ** (1 / N);
  };

  // The screen: a dished sheet, bulging out at the middle like CRT glass.
  // It reaches almost to the edges, so it follows the body's rounding there.
  // Its corners are squircles too: every grid point is pulled in from the
  // square's edge to the K-norm squircle's, and the uvs follow, so the
  // picture is cropped at the corners rather than squeezed.
  const K = 6;
  const glass = new T.PlaneGeometry(SW, SH, 32, 32);
  const pos = glass.attributes.position;
  const uv = glass.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) / (SW / 2);
    let y = pos.getY(i) / (SH / 2);
    const square = Math.max(Math.abs(x), Math.abs(y));
    const norm = (Math.abs(x) ** K + Math.abs(y) ** K) ** (1 / K);
    if (norm > 0) {
      x *= square / norm;
      y *= square / norm;
    }
    // The bulge falls to zero all along the squircle's edge.
    const bulge = 0.1 * (1 - square * square);
    const sx = (x * SW) / 2, sy = (y * SH) / 2;
    pos.setXYZ(i, sx, sy, front(sx, sy + SY) - half + 0.015 + bulge);
    uv.setXY(i, x / 2 + 0.5, y / 2 + 0.5);
  }
  glass.computeVertexNormals();

  // Two knobs under the screen. Each is a cylinder lying along z, with a
  // notch on its rim, turned about z so the notches point different ways.
  const metal = new T.MeshStandardMaterial({ color: 0xc9ccd2, roughness: 0.3, metalness: 0.9 });
  const dark = new T.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.6 });
  for (const [x, turn] of [[-0.7, 0.6], [0.7, -0.9]] as const) {
    const knob = new T.Group();
    const dial = new T.Mesh(new T.CylinderGeometry(0.14, 0.17, 0.2, 28).rotateX(Math.PI / 2), metal);
    const notch = new T.Mesh(new T.BoxGeometry(0.035, 0.13, 0.02), dark);
    notch.position.set(0, 0.06, 0.101);
    knob.add(dial, notch);
    knob.rotation.z = turn;
    knob.position.set(x, -0.85, half + 0.08);
    tv.add(knob);
  }

  // Rabbit ears: a dark dome on top with two thin rods in a V, each with a
  // ball on the end. The rods are built pointing up from the dome, then
  // leaned out to either side.
  const dome = new T.Mesh(new T.SphereGeometry(0.16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dark);
  dome.position.set(0, half - 0.02, -0.15);
  tv.add(dome);
  for (const lean of [0.45, -0.55]) {
    const ear = new T.Group();
    const rod = new T.Mesh(new T.CylinderGeometry(0.015, 0.022, 0.55, 8).translate(0, 0.275, 0), metal);
    const tip = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), metal);
    tip.position.y = 0.55;
    ear.add(rod, tip);
    ear.rotation.z = lean;
    ear.position.copy(dome.position).y += 0.08;
    tv.add(ear);
  }
  return { tv, glass };
}

/**
 * A chunky keyboard in the TV's plastic, facing +z, its base on y = 0. The
 * keys are separate meshes, so a caller can press one by moving it down.
 */
export function buildKeyboard(T: Three, mergeVertices: typeof MergeVertices, color: THREE.ColorRepresentation, grain: THREE.Texture) {
  const W = 3.5, D = 1.4, H = 0.28;
  const board = new T.Group();
  const base = new T.Mesh(squircleBox(T, mergeVertices, W, H, D, 0.12, 4, 3), plastic(T, color, grain));
  base.position.y = H / 2;
  board.add(base);
  const capMaterial = new T.MeshStandardMaterial({ color: 0xe3e1da, roughness: 0.55 });
  const cap = new T.BoxGeometry(0.22, 0.12, 0.22);
  const keys: THREE.Mesh[] = [];
  const ROWS = [12, 12, 11];
  ROWS.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      const key = new T.Mesh(cap, capMaterial);
      key.position.set((i - (count - 1) / 2) * 0.26 + row * 0.06, H + 0.05, (row - 1) * 0.3 - 0.15);
      board.add(key);
      keys.push(key);
    }
  });
  // The space bar.
  const space = new T.Mesh(new T.BoxGeometry(1.4, 0.12, 0.22), capMaterial);
  space.position.set(0.1, H + 0.05, 0.45);
  board.add(space);
  keys.push(space);
  // Every key, whatever its row, rests at the same height.
  const REST = H + 0.05;
  return { board, keys, rest: REST };
}

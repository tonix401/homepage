/**
 * donut, printed into kitty's scrollback like fastfetch: run `donut` and the
 * prompt comes back under a torus that keeps turning where it was printed.
 *
 * The spinning torus of donut.c: every point of the ring is turned
 * about two axes, projected, and kept only if it is the nearest one in its
 * cell; the surface's slope towards the light picks a character from
 * `.,-~:;=!*#$@`. It draws in the theme's primary. It only turns while it is
 * on screen, so a donut scrolled away costs nothing.
 */

import { useEffect, useRef } from "react";
import "./Donut.css";

const COLS = 48;
const ROWS = 22;
const SHADES = ".,-~:;=!*#$@";

/** One frame of the torus, turned by `a` about x and `b` about z. */
function frame(a: number, b: number): string {
  const chars = new Array<string>(COLS * ROWS).fill(" ");
  const depth = new Array<number>(COLS * ROWS).fill(0);
  const sinA = Math.sin(a);
  const cosA = Math.cos(a);
  const sinB = Math.sin(b);
  const cosB = Math.cos(b);
  for (let j = 0; j < 2 * Math.PI; j += 0.07) {
    const sinJ = Math.sin(j);
    const cosJ = Math.cos(j);
    const radius = cosJ + 2;
    for (let i = 0; i < 2 * Math.PI; i += 0.02) {
      const sinI = Math.sin(i);
      const cosI = Math.cos(i);
      const inverseZ = 1 / (sinI * radius * sinA + sinJ * cosA + 5);
      const t = sinI * radius * cosA - sinJ * sinA;
      // A character cell is about twice as tall as it is wide.
      const x = Math.floor(COLS / 2 + COLS * 0.375 * inverseZ * (cosI * radius * cosB - t * sinB));
      const y = Math.floor(ROWS / 2 + ROWS * 0.68 * inverseZ * (cosI * radius * sinB + t * cosB));
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS) continue;
      const cell = x + COLS * y;
      if (inverseZ <= depth[cell]) continue;
      depth[cell] = inverseZ;
      const light = 8 * ((sinJ * sinA - sinI * cosJ * cosA) * cosB - sinI * cosJ * sinA - sinJ * cosA - cosI * cosJ * sinB);
      chars[cell] = SHADES[Math.max(0, Math.floor(light))];
    }
  }
  let out = "";
  for (let row = 0; row < ROWS; row++) out += chars.slice(row * COLS, (row + 1) * COLS).join("") + "\n";
  return out;
}

const FIRST = frame(1, 1);

export function Donut() {
  const art = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const pre = art.current;
    if (!pre) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let a = 1;
    let b = 1;
    let id = 0;
    const draw = () => {
      pre.textContent = frame(a, b);
      a += 0.04;
      b += 0.02;
      if (!reduced) id = requestAnimationFrame(draw);
    };
    draw();
    if (reduced) return;
    // Turn only while any of it shows.
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      if (entry.isIntersecting) id = requestAnimationFrame(draw);
    });
    watcher.observe(pre);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(id);
    };
  }, []);

  // The first frame is part of the render, so the block has its full height
  // when kitty scrolls the prompt into view; filling it in afterwards would
  // grow it under the scroll position.
  return (
    <pre className="donut" ref={art} aria-label="A spinning ASCII donut">
      {FIRST}
    </pre>
  );
}

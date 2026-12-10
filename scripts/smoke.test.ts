/**
 * The built site in a real browser: it loads, every app opens from the
 * launcher, and nothing throws or logs an error on the way. The unit tests
 * run in Node without a DOM, so this is the one check that the components
 * render at all.
 *
 * It needs Chromium (see `chromium.ts`). Without one it is skipped, except
 * in CI, where a missing browser fails it rather than passing quietly.
 */
import { mkdtempSync, rmSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, preview, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { findChromium, launchChromium, type Browser } from "./chromium.ts";

const root = resolve(import.meta.dirname, "..");
const outDir = mkdtempSync(join(tmpdir(), "homepage-smoke-"));
const runs = Boolean(findChromium()) || Boolean(process.env.CI);

let server: PreviewServer;
let browser: Browser;
let url = "";
/** Uncaught exceptions, `console.error`s and failed loads, as the page reports them. */
const errors: string[] = [];

beforeAll(async () => {
  if (!runs) return;
  const config = { root, configFile: join(root, "vite.config.ts"), logLevel: "silent" as const, build: { outDir } };
  await build({ ...config, build: { ...config.build, emptyOutDir: true } });
  server = await preview({ ...config, preview: { port: 0, host: "127.0.0.1" } });
  url = `http://127.0.0.1:${(server.httpServer.address() as AddressInfo).port}/`;

  browser = await launchChromium({ width: 1600, height: 900 });
  browser.on(({ method, params }) => {
    if (method === "Runtime.exceptionThrown") {
      const details = params.exceptionDetails as { exception?: { description?: string }; text: string };
      errors.push(details.exception?.description ?? details.text);
    } else if (method === "Runtime.consoleAPICalled" && params.type === "error") {
      errors.push((params.args as { value?: unknown; description?: string }[]).map((a) => a.value ?? a.description).join(" "));
    } else if (method === "Log.entryAdded") {
      const entry = params.entry as { level: string; text: string; url?: string };
      if (entry.level === "error") errors.push(`${entry.text} ${entry.url ?? ""}`.trim());
    }
  });
  await browser.send("Runtime.enable");
  await browser.send("Log.enable");
}, 90_000);

afterAll(async () => {
  await browser?.close();
  await server?.close();
  rmSync(outDir, { recursive: true, force: true });
});

const columns = () => browser.evaluate<number>(`document.querySelectorAll(".arch-column").length`);

/** Text and element count of the newest window: a blank one has neither. */
const newest = () =>
  browser.evaluate<{ text: number; elements: number; width: number; height: number }>(`(() => {
    const all = document.querySelectorAll(".arch-column");
    const column = all[all.length - 1];
    const { width, height } = column.getBoundingClientRect();
    return { text: column.innerText.trim().length, elements: column.querySelectorAll("*").length, width, height };
  })()`);

describe.runIf(runs)("the built site in Chromium", () => {
  it("loads with one editor on the README, and the prerender gone", async () => {
    await browser.send("Page.navigate", { url });
    await browser.waitFor(`document.querySelector(".arch-column") && !document.querySelector(".prerender")`, 10_000);
    expect(await columns()).toBe(1);
    // The editor renders the README with Shiki and markdown, which load on their own.
    await browser.waitFor(`document.querySelector(".arch-column").innerText.length > 200`);
    expect(errors).toEqual([]);
  });

  it("opens every app the launcher lists, none of them blank", async () => {
    const open = `document.querySelector('[role="menu"][aria-label="Applications"]')`;
    await browser.evaluate(`document.querySelector("[data-launcher]").click()`);
    await browser.waitFor(open);
    const names = await browser.evaluate<string[]>(
      `[...${open}.querySelectorAll('[role="menuitem"]:not([aria-haspopup])')].map((row) => row.innerText.trim())`,
    );
    expect(names.length).toBeGreaterThanOrEqual(5);
    await browser.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
    await browser.waitFor(`!${open}`);

    for (const name of names) {
      const before = await columns();
      await browser.evaluate(`document.querySelector("[data-launcher]").click()`);
      await browser.waitFor(open);
      await browser.evaluate(
        `[...${open}.querySelectorAll('[role="menuitem"]')].find((row) => row.innerText.trim() === ${JSON.stringify(name)}).click()`,
      );
      await browser.waitFor(`document.querySelectorAll(".arch-column").length === ${before + 1}`);
      // Lazy apps load a chunk first; give the window time to fill in.
      await browser.waitFor(`(() => {
        const all = document.querySelectorAll(".arch-column");
        return all[all.length - 1].querySelectorAll("*").length > 5;
      })()`);
      const window = await newest();
      expect(window.width, name).toBeGreaterThan(100);
      expect(window.height, name).toBeGreaterThan(100);
      expect(window.elements, name).toBeGreaterThan(5);
      expect(errors, `after opening ${name}`).toEqual([]);
    }
  }, 30_000);

  it("brings the same windows back from the address after a reload", async () => {
    const before = await columns();
    await browser.send("Page.reload");
    await browser.waitFor(`document.querySelectorAll(".arch-column").length === ${before}`, 10_000);
    expect(errors).toEqual([]);
  });

  it("toasts an award, and the toast opens the Awards page", async () => {
    await browser.evaluate(`document.querySelector('[aria-label="Notifications"]').click()`);
    await browser.waitFor(`[...document.querySelectorAll(".award-toast")].some((t) => t.innerText.includes("Ding!"))`);
    expect(await browser.evaluate<boolean>(`document.querySelector(".award-toasts").matches(":popover-open")`)).toBe(true);
    await browser.evaluate(`document.querySelector(".award-toast").click()`);
    await browser.waitFor(`document.querySelector("award-list .aw-card.aw-earned")`, 10_000);
    // Being on the page is an award of its own.
    await browser.waitFor(`[...document.querySelectorAll(".award-toast")].some((t) => t.innerText.includes("Trophy cabinet"))`);
    expect(errors).toEqual([]);
  });

  it("loads on a phone without errors", async () => {
    await browser.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await browser.send("Page.navigate", { url: `${url}?phone` });
    await browser.waitFor(`document.querySelector(".arch-column") && !document.querySelector(".prerender")`, 10_000);
    expect(await browser.evaluate<number>(`document.documentElement.scrollWidth`)).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });
});

/**
 * Headless Chromium over the DevTools protocol, with Node's own WebSocket:
 * nothing to install. `generate-og-image.ts` captures the preview with it, and
 * `smoke.test.ts` drives the built site with it.
 *
 * The binary is `CHROMIUM` if set, else the first of `chromium`,
 * `chromium-browser`, `google-chrome` and `google-chrome-stable` on the PATH
 * (GitHub's Ubuntu runners have Google Chrome).
 */

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

const NAMES = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"];

/** The browser to run, or `null` when there is none. */
export function findChromium(): string | null {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  const dirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  for (const name of NAMES) {
    for (const dir of dirs) if (existsSync(join(dir, name))) return join(dir, name);
  }
  return null;
}

/** A DevTools protocol event, as `on` hands it over. */
export type CdpEvent = { method: string; params: Record<string, unknown> };

export interface Browser {
  /** Calls a protocol method on the page; rejects on an error or after `CALL_MS`. */
  send<T = unknown>(method: string, params?: object): Promise<T>;
  /** Every event the page sends from now on. */
  on(listener: (event: CdpEvent) => void): void;
  /** The value of `expression` in the page. */
  evaluate<T = unknown>(expression: string): Promise<T>;
  /** Resolves once `expression` is truthy in the page; the error names it if it never is. */
  waitFor(expression: string, timeoutMs?: number): Promise<void>;
  close(): Promise<void>;
}

/** No single protocol call takes this long unless something hangs. */
const CALL_MS = 10_000;
/** A cold start on a CI runner, which has never run this Chrome before, is slower than any call. */
const START_MS = 45_000;

/** Starts Chromium on a free debugging port and connects to its page. */
export async function launchChromium(size: { width: number; height: number }): Promise<Browser> {
  const binary = findChromium();
  if (!binary) throw new Error(`no Chromium found: set CHROMIUM, or put one of ${NAMES.join(", ")} on the PATH`);

  const profile = mkdtempSync(join(tmpdir(), "chromium-"));
  const chrome = spawn(binary, [
    "--headless=new",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    `--window-size=${size.width},${size.height}`,
    // No keyring and no shared-memory limits to wait on: on a runner, which has
    // no desktop session, Chrome otherwise asks D-Bus for a keyring first.
    "--password-store=basic",
    "--use-mock-keychain",
    "--disable-dev-shm-usage",
    // Ubuntu 24.04 runners forbid the user namespaces Chrome's sandbox needs.
    // CI only ever loads this site, so it can do without.
    ...(process.env.CI ? ["--no-sandbox"] : []),
    "about:blank",
  ]);
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  // Chromium writes to its profile until it has exited, so that comes first.
  const cleanUp = async () => {
    if (chrome.exitCode === null) {
      chrome.kill();
      await Promise.race([exited, new Promise((r) => setTimeout(r, 2000))]);
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  };

  try {
    // Port 0 lets Chromium pick a free one. It says which on stderr, and writes
    // it as the first line of `DevToolsActivePort` in the profile; whichever
    // comes first wins, as a runner's Chrome has been seen to stay silent.
    const portFile = join(profile, "DevToolsActivePort");
    const port = await new Promise<number>((resolve, reject) => {
      let output = "";
      const done = (result: number | Error) => {
        clearTimeout(timer);
        clearInterval(poll);
        if (typeof result === "number") resolve(result);
        else reject(result);
      };
      const timer = setTimeout(
        () => done(new Error(`Chromium never opened a debugging port in ${START_MS / 1000} s. Its stderr:\n${output}`)),
        START_MS,
      );
      const poll = setInterval(() => {
        const first = existsSync(portFile) ? readFileSync(portFile, "utf8").split("\n")[0] : "";
        if (/^\d+$/.test(first)) done(Number(first));
      }, 100);
      chrome.stderr.on("data", (chunk: Buffer) => {
        output += chunk;
        const match = output.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
        if (match) done(Number(match[1]));
      });
      chrome.on("exit", (code) => done(new Error(`Chromium exited with ${code}:\n${output}`)));
    });
    const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as {
      type: string;
      webSocketDebuggerUrl: string;
    }[];
    const page = targets.find((t) => t.type === "page");
    if (!page) throw new Error("Chromium opened no page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (r: unknown) => void; reject: (e: Error) => void }>();
    const listeners: ((event: CdpEvent) => void)[] = [];
    ws.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.method) for (const listener of listeners) listener(message);
      const call = pending.get(message.id);
      if (!call) return;
      pending.delete(message.id);
      if (message.error) call.reject(new Error(message.error.message));
      else call.resolve(message.result);
    });

    const send = <T = unknown>(method: string, params: object = {}) =>
      new Promise<T>((resolve, reject) => {
        const id = ++seq;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} took over ${CALL_MS} ms`));
        }, CALL_MS);
        pending.set(id, {
          resolve: (r) => (clearTimeout(timer), resolve(r as T)),
          reject: (e) => (clearTimeout(timer), reject(e)),
        });
        ws.send(JSON.stringify({ id, method, params }));
      });

    const evaluate = async <T = unknown>(expression: string) => {
      const { result, exceptionDetails } = await send<{
        result: { value?: unknown };
        exceptionDetails?: { exception?: { description?: string }; text: string };
      }>("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value as T;
    };

    const waitFor = async (expression: string, timeoutMs = 5000) => {
      const deadline = Date.now() + timeoutMs;
      while (!(await evaluate(`Boolean(${expression})`))) {
        if (Date.now() > deadline) throw new Error(`waited ${timeoutMs} ms for: ${expression}`);
        await new Promise((r) => setTimeout(r, 50));
      }
    };

    await send("Emulation.setDeviceMetricsOverride", { ...size, deviceScaleFactor: 1, mobile: false });
    return {
      send,
      on: (listener) => void listeners.push(listener),
      evaluate,
      waitFor,
      close: async () => {
        ws.close();
        await cleanUp();
      },
    };
  } catch (error) {
    await cleanUp();
    throw error;
  }
}

/**
 * `<url-state></url-state>`: the address bar's hash, decoded, as a code block
 * that follows the desktop — open a window or switch workspace and it redraws.
 * For the Techniques page, which explains the format with the reader's own link.
 *
 * `App` moves the hash with `pushState` and `replaceState`, which fire no
 * event, so the element checks `location.hash` on a short timer while it is
 * in the document, and does nothing when the hash has not changed.
 *
 * Coloured by the same Shiki as every fenced block, with the TypeScript
 * grammar: the page has TypeScript fences, so it is always in the bundle,
 * which JSON is not. Plain text shows until Shiki is ready.
 */

import { highlighterReady } from "../services/highlighter";
import { decodeHash, formatState } from "../utils/hashText";

const POLL_MS = 400;

class UrlState extends HTMLElement {
  private timer = 0;
  private shown: string | null = null;

  connectedCallback() {
    this.render();
    this.timer = window.setInterval(() => this.render(), POLL_MS);
  }

  disconnectedCallback() {
    window.clearInterval(this.timer);
  }

  private render() {
    const hash = location.hash;
    if (hash === this.shown) return;
    this.shown = hash;
    const value = decodeHash(hash);
    const text = value === null ? "// no desktop in the link yet" : formatState(value);
    this.paint(text.split("\n").map((line) => [{ content: line }]));
    highlighterReady
      .then((hl) => {
        if (this.shown !== hash) return;
        this.paint(hl.codeToTokens(text, { lang: "typescript", theme: "dark-plus" }).tokens);
      })
      .catch(() => {});
  }

  /** One `<div>` a line, as `FileView`'s fenced blocks lay theirs out. */
  private paint(lines: { content: string; color?: string; fontStyle?: number }[][]) {
    const pre = document.createElement("pre");
    const code = document.createElement("code");
    for (const tokens of lines) {
      const div = document.createElement("div");
      for (const token of tokens) {
        const span = document.createElement("span");
        span.textContent = token.content;
        if (token.color) span.style.color = token.color;
        if (token.fontStyle && token.fontStyle & 1) span.style.fontStyle = "italic";
        div.append(span);
      }
      if (!div.textContent) div.textContent = " ";
      code.append(div);
    }
    pre.append(code);
    this.replaceChildren(pre);
  }
}

if (!customElements.get("url-state")) customElements.define("url-state", UrlState);

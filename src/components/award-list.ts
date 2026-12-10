/**
 * `<award-list></award-list>`: the visitor's trophies, for the Awards page.
 * A card per award, two to a row: the symbol in a circle with its
 * difficulty in stars below, the name and description beside it on one line
 * each. Earned ones are lit, progress ones fill their circle, and
 * secrets show their name and a hint until found. Progress awards come first, then the single unlocks, easiest first. It follows the store, so a
 * trophy earned in another window, or another tab, lights up here at once.
 *
 * Being on the page is itself an award (Trophy cabinet), so the first visit
 * shows a toast too.
 *
 * Plain DOM, as `url-state` is: markdown carries the tag, and the element
 * lives in the main document, so it reads the store directly. An `.html` page
 * could not: it runs in a sandboxed frame with no access to `localStorage`.
 */

import { AWARD_ICON, LOCK_ICON, awardSections, progress, type Award, type AwardState } from "../utils/awards";
import { awardGoals, awardState, subscribeAwards, unlock } from "../utils/awardStore";

const SVG = "http://www.w3.org/2000/svg";

function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("aw-icon");
  const p = document.createElementNS(SVG, "path");
  p.setAttribute("d", path);
  svg.append(p);
  return svg;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Difficulty as three stars, `stars` of them filled; a secret's shows while it is locked too. */
function starRow(stars: number): HTMLElement {
  const row = el("span", "aw-stars");
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", `Difficulty: ${stars} of 3 stars`);
  for (let i = 0; i < 3; i++) row.append(el("span", i < stars ? "aw-star aw-star-on" : "aw-star", "★"));
  return row;
}

function card(award: Award, state: AwardState): HTMLElement {
  const earned = state.unlocked[award.id] !== undefined;
  const hidden = award.secret && !earned;
  const li = el("li", `aw-card${earned ? " aw-earned" : ""}`);
  // The symbol in a circle, its difficulty under it.
  const badge = el("div", "aw-badge");
  const circle = el("span", "aw-circle");
  circle.append(icon(earned || !award.secret ? AWARD_ICON : LOCK_ICON));
  badge.append(circle, starRow(award.stars));
  const body = el("div", "aw-body");
  const desc = hidden ? (award.hint ?? "") : award.description;
  // One line each; the full text in a tooltip when it is cut short.
  body.append(el("span", "aw-name", award.name), el("span", "aw-desc", desc));
  li.title = `${award.name}\n${desc}`;
  if (award.set && !earned) {
    const { done, total } = progress(state, award.set, awardGoals());
    // The circle is the bar: a ring that fills to the share done.
    circle.classList.add("aw-ring");
    circle.style.setProperty("--p", String(total ? (done / total) * 100 : 0));
    body.append(el("span", "aw-count", `${done} / ${total}`));
  }
  li.append(badge, body);
  return li;
}

class AwardList extends HTMLElement {
  private stop: (() => void) | null = null;

  connectedCallback() {
    // The crawlers' copy of every page (`prerender.ts`) is in the document
    // until React replaces it, and is no visit to the Awards page.
    if (this.closest(".prerender")) return;
    this.render();
    this.stop = subscribeAwards(() => this.render());
    unlock("cabinet");
  }

  disconnectedCallback() {
    this.stop?.();
    this.stop = null;
  }

  private render() {
    const state = awardState();
    // Each group's title with how many of it are earned, on the right.
    const section = (title: string, awards: Award[]) => {
      const head = el("div", "aw-head");
      const earned = awards.filter((a) => state.unlocked[a.id] !== undefined).length;
      head.append(el("h3", "aw-section", title), el("span", "aw-total", `${earned} / ${awards.length}`));
      const list = el("ul", "aw-grid");
      for (const award of awards) list.append(card(award, state));
      return [head, list];
    };
    const { progress: counted, single } = awardSections();
    this.replaceChildren(...section("Progress", counted), ...section("Unlocks", single));
  }
}

if (!customElements.get("award-list")) customElements.define("award-list", AwardList);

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
import { inGenie } from "../utils/genie";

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

/**
 * A card, built once and brought up to date by `update`: kept, not rebuilt,
 * so a ring whose progress moves slides there from where it was.
 */
function card(award: Award): { li: HTMLElement; update: (state: AwardState) => void } {
  const li = el("li", "aw-card");
  // The symbol in a circle, its difficulty under it.
  const badge = el("div", "aw-badge");
  const circle = el("span", "aw-circle");
  badge.append(circle, starRow(award.stars));
  const body = el("div", "aw-body");
  const desc = el("span", "aw-desc");
  // One line each; the full text in a tooltip when it is cut short.
  body.append(el("span", "aw-name", award.name), desc);
  const count = el("span", "aw-count");
  li.append(badge, body);
  let shown: string | null = null;

  const update = (state: AwardState) => {
    const earned = state.unlocked[award.id] !== undefined;
    const text = award.secret && !earned ? (award.hint ?? "") : award.description;
    li.classList.toggle("aw-earned", earned);
    desc.textContent = text;
    li.title = `${award.name}\n${text}`;
    const path = earned || !award.secret ? AWARD_ICON : LOCK_ICON;
    if (path !== shown) circle.replaceChildren(icon(path));
    shown = path;
    // The circle is the bar: a ring that fills to the share done.
    const set = earned ? undefined : award.set;
    circle.classList.toggle("aw-ring", set !== undefined);
    if (set) {
      const { done, total } = progress(state, set, awardGoals());
      circle.style.setProperty("--p", String(total ? (done / total) * 100 : 0));
      count.textContent = `${done} / ${total}`;
      body.append(count);
    } else count.remove();
  };
  return { li, update };
}

class AwardList extends HTMLElement {
  private stop: (() => void) | null = null;

  connectedCallback() {
    // The crawlers' copy of every page (`prerender.ts`) is in the document
    // until React replaces it, and is no visit to the Awards page.
    // Nor are a closing window's copies, on their way to the launcher.
    if (this.closest(".prerender") || inGenie(this)) return;
    const update = this.build();
    update();
    this.stop = subscribeAwards(update);
    unlock("cabinet");
  }

  disconnectedCallback() {
    this.stop?.();
    this.stop = null;
  }

  /** Lays the page out once; what it returns redraws it from the store. */
  private build(): () => void {
    const updates: ((state: AwardState) => void)[] = [];
    // Each group's title with how many of it are earned, on the right.
    const section = (title: string, awards: Award[]) => {
      const head = el("div", "aw-head");
      const total = el("span", "aw-total");
      head.append(el("h3", "aw-section", title), total);
      const list = el("ul", "aw-grid");
      for (const award of awards) {
        const { li, update } = card(award);
        list.append(li);
        updates.push(update);
      }
      updates.push((state) => {
        const earned = awards.filter((a) => state.unlocked[a.id] !== undefined).length;
        total.textContent = `${earned} / ${awards.length}`;
      });
      return [head, list];
    };
    const { progress: counted, single } = awardSections();
    this.replaceChildren(...section("Progress", counted), ...section("Unlocks", single));
    return () => {
      const state = awardState();
      for (const update of updates) update(state);
    };
  }
}

if (!customElements.get("award-list")) customElements.define("award-list", AwardList);

/**
 * The figlet package and its three fonts, imported only by `figlet`'s first
 * run so they stay out of the first screen's bundle.
 */

import figlet from "figlet";
import isometric from "figlet/importable-fonts/Small Isometric1.js";
import shadow from "figlet/importable-fonts/ANSI Shadow.js";
import standard from "figlet/importable-fonts/Standard.js";
import { FIGLET_FONTS, type FigletFont } from "../../../utils/figlet";

const DATA: Record<FigletFont, string> = { standard, shadow, isometric };
for (const [font, name] of Object.entries(FIGLET_FONTS)) figlet.parseFont(name, DATA[font as FigletFont]);

/** `text` in `font`, one string a row, wrapped between words at figlet's 80 columns. */
export function renderFiglet(font: FigletFont, text: string): string[] {
  const rows = figlet.textSync(text, { font: FIGLET_FONTS[font], width: 80, whitespaceBreak: true }).split("\n");
  while (rows.length && !rows[rows.length - 1].trim()) rows.pop();
  return rows;
}

/**
 * `figlet`'s command line, pure: `figlet [--font] <text…>`, with three fonts
 * as different as they come. The fonts themselves load only when the command
 * first runs (`apps/kitty/programs/figletRender.ts`).
 */

/** The font each flag names, as the figlet package calls it. */
export const FIGLET_FONTS = {
  standard: "Standard",
  shadow: "ANSI Shadow",
  isometric: "Small Isometric1",
} as const;

export type FigletFont = keyof typeof FIGLET_FONTS;

export type FigletCall = { font: FigletFont; text: string } | { error: string[] };

export const FIGLET_USAGE = `Usage: figlet [${Object.keys(FIGLET_FONTS)
  .map((f) => `--${f}`)
  .join(" | ")}] <text>`;

/** The font and text of `figlet`'s arguments; `standard` unless a flag says otherwise. */
export function parseFiglet(args: readonly string[]): FigletCall {
  let font: FigletFont = "standard";
  const words: string[] = [];
  for (const arg of args) {
    if (!arg.startsWith("--")) {
      words.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (!(name in FIGLET_FONTS)) return { error: [`figlet: unknown font '${name}'`, FIGLET_USAGE] };
    font = name as FigletFont;
  }
  const text = words.join(" ");
  return text.trim() ? { font, text } : { error: [FIGLET_USAGE] };
}

/** "Hello, World!" in any case, spacing or punctuation: the award's words. */
export function isHelloWorld(text: string): boolean {
  return text.toLowerCase().replace(/[^a-z]+/g, " ").trim() === "hello world";
}

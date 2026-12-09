/**
 * kitty's shell, as data: how a typed line splits into words, where a path
 * typed at a prompt lands in the open folder, what Tab completes it to, and
 * what the built-in commands print.
 *
 * The open folder is the home directory, as it is in jīzǐ: `~` is the root
 * of the tree, `~/projects` a folder in it, and `/home/tom` the same place
 * spelled out. A path is stored the way the explorer shows it
 * (`projects/Homelab.md`, `""` for home), so it can go straight to
 * `fileManager.ts` and to the other apps' payloads.
 *
 * The built-in commands' output is in `shellCommands.ts`, and `git`'s in
 * `shellGit.ts`.
 *
 * Kept free of React and of the virtual modules, like `fileManager.ts`: every
 * function takes the tree it should read, so the tests can hand it one.
 */

import { type FileNode, type TreeNode } from "../services/types";
import { findEntry, listDir } from "./fileManager";

/** The name in the prompt — the bar says tom@box. */
export const USER = "tom";
export const HOST = "box";
/** Where `~` is, for `pwd` and for a path typed out in full. */
export const HOME = `/home/${USER}`;

/** The colours output is drawn in: kitty's ANSI palette, and the theme's. */
export type Tone = "red" | "green" | "yellow" | "blue" | "magenta" | "cyan" | "primary" | "dim" | "bold";

export interface Segment {
  text: string;
  tone?: Tone;
  bold?: boolean;
  underline?: boolean;
}

/** One line of output. An empty array is a blank line. */
export type Line = Segment[];

/** A line in one colour, or none. */
export function line(text: string, tone?: Tone): Line {
  return [{ text, tone }];
}

/**
 * Splits a command line into words the way a shell does: whitespace
 * separates them, single quotes keep everything, double quotes keep all but a
 * backslash escape, and a backslash outside quotes escapes the next character.
 * An unclosed quote runs to the end of the line rather than failing.
 */
export function tokenize(input: string): string[] {
  const words: string[] = [];
  let word = "";
  let inWord = false;
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quote === "'") {
      if (c === "'") quote = null;
      else word += c;
    } else if (quote === '"') {
      if (c === '"') quote = null;
      else if (c === "\\" && i + 1 < input.length) word += input[++i];
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      inWord = true;
    } else if (c === "\\" && i + 1 < input.length) {
      word += input[++i];
      inWord = true;
    } else if (/\s/.test(c)) {
      if (inWord) words.push(word);
      word = "";
      inWord = false;
    } else {
      word += c;
      inWord = true;
    }
  }
  if (inWord) words.push(word);
  return words;
}

/** A word as it has to be typed to come back out of `tokenize` unchanged. */
export function quote(word: string): string {
  if (word === "") return "''";
  return /[\s'"\\]/.test(word) ? `'${word.replace(/'/g, `'\\''`)}'` : word;
}

/**
 * Where `input`, typed in `cwd`, points: a path in the tree (`""` is home),
 * or `null` when nothing is there. `~`, `~/…`, `/home/tom/…`, `.` and `..`
 * all work; `..` above home stays at home, since the open folder is the whole
 * filesystem a visitor can see.
 */
export function resolvePath(tree: TreeNode[], cwd: string, input: string): string | null {
  const path = joinPath(cwd, input);
  if (path === "") return "";
  return findEntry(tree, path) ? path : null;
}

/** Where `input`, typed in `cwd`, would be, whether or not anything is there: where `curl -o` writes. */
export function joinPath(cwd: string, input: string): string {
  let rest = input;
  let parts: string[];
  if (rest === "~" || rest.startsWith("~/")) {
    parts = [];
    rest = rest.slice(1);
  } else if (rest === HOME || rest.startsWith(`${HOME}/`)) {
    parts = [];
    rest = rest.slice(HOME.length);
  } else if (rest.startsWith("/")) {
    parts = [];
  } else {
    parts = cwd ? cwd.split("/") : [];
  }

  for (const part of rest.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

/** Whether `path` is a folder: home, or a folder in the tree. */
export function isFolder(tree: TreeNode[], path: string): boolean {
  return path === "" || findEntry(tree, path)?.node.kind === "folder";
}

/**
 * The app a file opens in, by jīzǐ's rule and `open`'s: a page is for looking
 * at, so HTML goes to the browser, an image to imv, and the rest to $EDITOR.
 */
export function appFor(file: FileNode): "browser" | "imv" | "editor" {
  return file.type === "html" ? "browser" : file.type === "image" ? "imv" : "editor";
}

/** `pwd`: home spelled out, as a shell prints it. */
export function absolutePath(path: string): string {
  return path ? `${HOME}/${path}` : HOME;
}

/**
 * The prompt's directory, as Tom's starship config prints it: home is `~`,
 * and past three parts only the last three show, after `…/`
 * (`truncation_length = 3`, `truncation_symbol = "…/"`).
 */
export function promptPath(path: string): string {
  const parts = ["~", ...(path ? path.split("/") : [])];
  return parts.length > 3 ? `…/${parts.slice(-3).join("/")}` : parts.join("/");
}

/** The prompt's clock, starship's `%R`: `09:05`. */
export function promptTime(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

// ── The scrollback ────────────────────────────────────────────────────────

/**
 * The newest of `blocks` that fit in `limit` lines, oldest dropped first and
 * each dropped whole. The newest is kept even when it alone is longer, so the
 * command just run never vanishes. Returns the same array when all fit.
 */
export function trimScrollback<T extends { rows: number }>(blocks: T[], limit: number): T[] {
  let total = blocks.reduce((sum, b) => sum + b.rows, 0);
  let drop = 0;
  while (total > limit && drop < blocks.length - 1) total -= blocks[drop++].rows;
  return drop === 0 ? blocks : blocks.slice(drop);
}

// ── The window's payload ──────────────────────────────────────────────────

/**
 * A kitty window's payload is the command line of the program running in the
 * foreground — `btop`, `jizi projects/Homelab.md` — or `null` for the prompt.
 */
export function parseArg(arg: string | null): { program: string; args: string[] } | null {
  if (arg === null) return null;
  const [program, ...args] = tokenize(arg);
  return program ? { program, args } : null;
}

export function formatArg(program: string, args: readonly string[]): string {
  return [program, ...args].map(quote).join(" ");
}

// ── Tab completion ────────────────────────────────────────────────────────

/**
 * Where the word being typed starts: after the last whitespace that is not
 * escaped or inside quotes, and the quote it is still inside, if any.
 * Completion only ever works on the end of the line.
 */
function wordStart(input: string): { start: number; open: "'" | '"' | null } {
  let start = 0;
  let quoted: "'" | '"' | null = null;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === quoted) quoted = null;
    } else if (c === "'" || c === '"') quoted = c;
    else if (c === "\\") i++;
    else if (/\s/.test(c)) start = i + 1;
  }
  return { start, open: quoted };
}

/**
 * A completed name as it is typed: outside quotes its spaces and quotes are
 * escaped with backslashes; inside single quotes only a `'` needs leaving
 * (`'\''`), and inside double quotes only `"` and `\`, as `tokenize` reads
 * them. `done` closes the quote the word was typed in.
 */
function escapeWord(word: string, open: "'" | '"' | null = null, done = false): string {
  if (open === "'") return `'${word.replace(/'/g, `'\\''`)}${done ? "'" : ""}`;
  if (open === '"') return `"${word.replace(/(["\\])/g, "\\$1")}${done ? '"' : ""}`;
  return word.replace(/([\s'"\\])/g, "\\$1");
}

function commonPrefix(words: readonly string[]): string {
  if (words.length === 0) return "";
  let prefix = words[0];
  for (const w of words) while (!w.startsWith(prefix)) prefix = prefix.slice(0, -1);
  return prefix;
}

/**
 * What the word under the end of `input` could complete to: a command when it
 * is the first word, a path in the tree otherwise. `full` is what replaces the
 * word, before escaping; `name` is what a list of them shows.
 */
function candidatesFor(tree: TreeNode[], cwd: string, input: string, commands: readonly string[]) {
  const { start, open } = wordStart(input);
  const head = input.slice(0, start);
  const word = tokenize(input.slice(start))[0] ?? "";

  let candidates: { name: string; full: string; folder: boolean }[];
  if (tokenize(head).length === 0) {
    candidates = [...new Set(commands)]
      .filter((c) => c.startsWith(word))
      .sort()
      .map((c) => ({ name: c, full: c, folder: false }));
  } else {
    const dirPart = word.slice(0, word.lastIndexOf("/") + 1);
    const base = word.slice(dirPart.length);
    const dir = resolvePath(tree, cwd, dirPart || ".");
    const entries = dir !== null && isFolder(tree, dir) ? (listDir(tree, dir) ?? []) : [];
    candidates = entries
      .filter((e) => e.name.startsWith(base))
      .map((e) => {
        const folder = e.node.kind === "folder";
        const name = folder ? `${e.name}/` : e.name;
        return { name, full: dirPart + name, folder };
      });
  }
  return { head, word, open, candidates };
}

/**
 * What Tab does to `input`: the first word completes to a command, any
 * other to a path in the tree, folders ending in `/` so the next Tab goes in.
 * `line` is the new input; `options` the candidates to show when there is
 * more than one, as a shell lists them under the prompt.
 */
export function complete(
  tree: TreeNode[],
  cwd: string,
  input: string,
  commands: readonly string[],
): { line: string; options: string[] } {
  const { head, word, open, candidates } = candidatesFor(tree, cwd, input, commands);
  if (candidates.length === 1) {
    const [only] = candidates;
    // A folder keeps its quote open, so the next Tab can go in.
    return { line: head + escapeWord(only.full, open, !only.folder) + (only.folder ? "" : " "), options: [] };
  }
  const prefix = commonPrefix(candidates.map((c) => c.full));
  return {
    line: prefix.length > word.length ? head + escapeWord(prefix, open) : input,
    options: candidates.map((c) => c.name),
  };
}

/**
 * The grey suggestion after the cursor, as zsh-autosuggestions makes it with
 * Tom's `ZSH_AUTOSUGGEST_STRATEGY=(history completion)`: the newest line in the
 * history that starts with what is typed, or else the first thing the last
 * word completes to. It is the whole line, or `null` when there is nothing to
 * add — and on an empty line, where zsh suggests nothing either.
 */
export function suggest(
  tree: TreeNode[],
  cwd: string,
  input: string,
  history: readonly string[],
  commands: readonly string[],
): string | null {
  if (!input.trim()) return null;
  const continues = (line: string) => line.length > input.length && line.startsWith(input);
  const recalled = history.findLast(continues);
  if (recalled) return recalled;
  const { head, open, candidates } = candidatesFor(tree, cwd, input, commands);
  const completed = candidates.length ? head + escapeWord(candidates[0].full, open) : null;
  return completed && continues(completed) ? completed : null;
}

/**
 * A typed line coloured as zsh-syntax-highlighting colours it in Tom's
 * config: the command blue when there is one by that name, red while there is
 * not — so it turns blue the moment it is spelled right. The rest is as typed.
 */
export function highlight(input: string, commands: readonly string[]): Line {
  const match = /^(\s*)(\S+)([\s\S]*)$/.exec(input);
  if (!match) return [{ text: input }];
  const [, lead, word, rest] = match;
  const known = commands.includes(tokenize(word)[0] ?? "");
  return [{ text: lead }, { text: word, tone: known ? "blue" : "red" }, { text: rest }];
}

/**
 * What a command printed, and whether it failed — the prompt turns red after
 * a failure, as starship's does on a non-zero exit status.
 */
export interface Result {
  lines: Line[];
  failed: boolean;
}

/** The first entry of a folder, where jīzǐ puts its cursor on going in. */
export function firstEntry(tree: TreeNode[], folder: string): string | null {
  return listDir(tree, folder)?.[0]?.path ?? null;
}

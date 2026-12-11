/**
 * What kitty's built-in commands print — `ls`, `file`, `cat`, `cd`, `cp`/`mv`,
 * `uname`, `date`, `history`, `help` and `man` — as lines of coloured
 * segments. Pure, like `shell.ts`: each takes the tree and the directory it
 * runs in.
 */

import { type FileType, type TreeNode } from "../services/types";
import { type Entry, baseName, findEntry, listDir } from "./fileManager";
import {
  HOST,
  USER,
  type Line,
  type Result,
  type Segment,
  type Tone,
  isFolder,
  joinPath,
  line,
  promptTime,
  resolvePath,
} from "./shell";

/**
 * The Nerd Font icon eza puts before a name. A folder is closed, or open
 * when there is nothing in it; a README gets its own, as eza gives one; an
 * image is a picture, an SVG its own mark; a type it has no icon for gets
 * the plain file.
 */
const FILE_ICONS: Partial<Record<FileType, string>> = { md: "\uF48A", html: "\uF13B", image: "\uF1C5" };
const SVG_ICON = "\u{F0559}";
const TEXT_ICON = "\uF15C";
const FOLDER_ICON = "\uE5FF";
const EMPTY_FOLDER_ICON = "\uF115";
const README_ICON = "\u{F00BA}";
const FILE_ICON = "\uF15B";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A size as eza writes it: bytes, then decimal kilo- and megabytes, one place below ten. */
export function formatSize(bytes: number): string {
  if (bytes < 1000) return String(bytes);
  let value = bytes;
  let unit = "";
  for (const u of ["k", "M", "G"]) {
    value /= 1000;
    unit = u;
    if (value < 1000) break;
  }
  return `${value < 9.95 ? value.toFixed(1) : Math.round(value)}${unit}`;
}

/** A date as eza writes it: the time this year, the year before that. */
export function formatModified(date: Date, now: Date): string {
  const day = String(date.getDate()).padStart(2);
  const tail = date.getFullYear() === now.getFullYear() ? promptTime(date) : ` ${date.getFullYear()}`;
  return `${day} ${MONTHS[date.getMonth()]} ${tail}`;
}

/** A file's last change, or a folder's: the newest of everything in it. */
function modified(node: TreeNode): number | undefined {
  if (node.kind === "file") return node.modified ? Date.parse(node.modified) : undefined;
  const times = node.children.map(modified).filter((t) => t !== undefined);
  return times.length ? Math.max(...times) : undefined;
}

/** Who owns an entry: the visitor what they added, root the site's own. */
function owner(node: TreeNode): string {
  return node.added ? USER : "root";
}

/**
 * `drwxr-xr-x` in eza's colours: the owner's bits bold, every unset bit dim.
 * The site's own folders are root's and sticky, as `/tmp` is: anyone may add
 * to them, but only an entry's owner may remove or rename it (`fileStore.ts`).
 */
function permissions(node: TreeNode): Segment[] {
  const tones: Record<string, Tone> = { r: "yellow", w: "red", x: "green", t: "magenta", "-": "dim" };
  const folder = node.kind === "folder";
  const bits = !folder ? "rw-r--r--" : node.added ? "rwxr-xr-x" : "rwxrwxrwt";
  return [
    folder ? { text: "d", tone: "blue", bold: true } : { text: "." },
    ...[...bits].map((c, i) => ({ text: c, tone: tones[c], bold: i < 3 || c === "-" })),
  ];
}

/** The icon and the name: a folder blue, a README underlined, as eza marks it. */
function name(entry: Entry, label: string): Segment[] {
  const { node } = entry;
  if (node.kind === "folder") {
    const icon = node.children.length ? FOLDER_ICON : EMPTY_FOLDER_ICON;
    return [{ text: `${icon} `, tone: "blue" }, { text: label, tone: "blue", bold: true }];
  }
  if (/^readme\b/i.test(node.name)) {
    return [{ text: `${README_ICON} `, tone: "yellow" }, { text: label, tone: "yellow", bold: true, underline: true }];
  }
  // eza paints an image, icon and name, in magenta, the name bold.
  if (node.type === "image") {
    const icon = /\.svg$/i.test(node.name) ? SVG_ICON : FILE_ICONS.image;
    return [{ text: `${icon} `, tone: "magenta" }, { text: label, tone: "magenta", bold: true }];
  }
  const icon = /\.txt$/i.test(node.name) ? TEXT_ICON : (FILE_ICONS[node.type] ?? FILE_ICON);
  return [{ text: `${icon} ` }, { text: label }];
}

/**
 * Entries as Tom's `ls` alias lists them — `eza --long --header --icons
 * --group-directories-first` — each as `[entry, what to call it]`. Its users
 * are Tom and root, and it has no git column: the open folder is not a
 * repository.
 */
function table(rows: readonly [Entry, string][], now: Date): Line[] {
  const encoder = new TextEncoder();
  const cells = rows.map(([entry, label]) => {
    const { node } = entry;
    const time = modified(node);
    return {
      entry,
      label,
      // A hotlinked image's size is the server's to know, and a folder has none.
      size:
        node.kind === "file" && (node.size !== undefined || !node.src)
          ? formatSize(node.size ?? encoder.encode(node.content).length)
          : "-",
      date: time === undefined ? "-" : formatModified(new Date(time), now),
    };
  });
  const sizeWidth = Math.max(4, ...cells.map((c) => c.size.length));
  const userWidth = Math.max(4, ...cells.map((c) => owner(c.entry.node).length));
  const dateWidth = Math.max(13, ...cells.map((c) => c.date.length));
  const header: Line = [
    { text: "Permissions", underline: true },
    { text: " ".repeat(sizeWidth - 3) },
    { text: "Size", underline: true },
    { text: " " },
    { text: "User", underline: true },
    { text: " ".repeat(userWidth - 3) },
    { text: "Date Modified", underline: true },
    { text: " ".repeat(dateWidth - 12) },
    { text: "Name", underline: true },
  ];
  return [
    header,
    ...cells.map(({ entry, label, size, date }): Line => [
      ...permissions(entry.node),
      // Ten characters under an eleven-character heading.
      { text: "  " },
      {
        text: size.padStart(sizeWidth),
        tone: size === "-" ? "dim" : "green",
        // eza bolds a size with a unit, and a folder's dash.
        bold: /\D$/.test(size),
      },
      { text: " " },
      // eza paints you yellow, and anyone else plain.
      entry.node.added
        ? { text: USER.padEnd(userWidth), tone: "yellow", bold: true }
        : { text: owner(entry.node).padEnd(userWidth) },
      { text: " " },
      { text: date.padEnd(dateWidth), tone: "blue" },
      { text: " " },
      ...name(entry, label),
    ]),
  ];
}

/** Folders first, each group in the explorer's order. */
function foldersFirst(entries: readonly Entry[]): Entry[] {
  return [...entries.filter((e) => e.node.kind === "folder"), ...entries.filter((e) => e.node.kind !== "folder")];
}

/**
 * `ls [path…]`, the long listing Tom's alias makes of it. Flags are accepted
 * and ignored: there are no dotfiles, and the listing is always long.
 */
export function ls(tree: TreeNode[], cwd: string, args: readonly string[], now = new Date()): Result {
  const targets = args.filter((a) => !a.startsWith("-"));
  if (targets.length === 0) targets.push(".");
  const out: Line[] = [];
  let failed = false;
  const files: [Entry, string][] = [];
  const folders: { name: string; entries: Entry[] }[] = [];

  for (const target of targets) {
    const path = resolvePath(tree, cwd, target);
    if (path === null) {
      out.push(line(`ls: cannot access '${target}': No such file or directory`));
      failed = true;
    } else if (isFolder(tree, path)) {
      folders.push({ name: target, entries: listDir(tree, path) ?? [] });
    } else {
      files.push([findEntry(tree, path)!, target]);
    }
  }

  if (files.length) out.push(...table(files, now));
  for (const folder of folders) {
    if (targets.length > 1) {
      if (out.length) out.push([]);
      out.push(line(`${folder.name}:`));
    }
    if (folder.entries.length) out.push(...table(foldersFirst(folder.entries).map((e) => [e, e.name]), now));
  }
  return { lines: out, failed };
}

/**
 * What `file` calls each extension, in libmagic's own words (Tom's file
 * 5.48) where it has a name for the type. The real one reads the contents;
 * this one goes by the name alone, so other text is plain `ASCII text` and
 * an extension it does not know is `data`.
 */
const FILE_KINDS: Record<string, string> = {
  png: "PNG image data",
  jpg: "JPEG image data",
  jpeg: "JPEG image data",
  gif: "GIF image data",
  webp: "RIFF (little-endian) data, Web/P image",
  avif: "ISO Media, AVIF Image",
  svg: "SVG Scalable Vector Graphics image",
  html: "HTML document, Unicode text, UTF-8 text",
  htm: "HTML document, Unicode text, UTF-8 text",
  json: "JSON text data",
  xml: "XML 1.0 document, ASCII text",
  sh: "POSIX shell script, ASCII text executable",
  py: "Python script, ASCII text executable",
  c: "C source, ASCII text",
  h: "C source, ASCII text",
  cpp: "C++ source, ASCII text",
  java: "Java source, ASCII text",
};

const TEXT_EXTENSIONS = ["md", "markdown", "txt", "css", "js", "jsx", "ts", "tsx", "yaml", "yml", "toml", "rs", "go", "rb", "php", "sql", "vue", "svelte"];

/** What `file` says of an entry: `directory`, `empty`, or its extension's kind. */
export function fileKind(node: TreeNode): string {
  if (node.kind === "folder") return "directory";
  if (node.size === 0 || (node.size === undefined && !node.src && node.content === "")) return "empty";
  const dot = node.name.lastIndexOf(".");
  const ext = dot > 0 ? node.name.slice(dot + 1).toLowerCase() : "";
  return FILE_KINDS[ext] ?? (TEXT_EXTENSIONS.includes(ext) ? "ASCII text" : "data");
}

const FILE_USAGE = [
  "Usage: file [-bcCdEhikLlNnprsSvzZ0] [--apple] [--extension] [--mime-encoding]",
  "            [--mime-type] [-e <testname>] [-F <separator>]  [-f <namefile>]",
  "            [-m <magicfiles>] [-P <parameter=value>] [--exclude-quiet]",
  "            <file> ...",
  "       file -C [-m <magicfiles>]",
  "       file [--help]",
];

/**
 * `file name…`: what each one is, by its name (`fileKind`), the kinds lined
 * up after the longest name as `file` lines them up. `-b` leaves the names
 * out. A missing one is said so in its row, and is not a failure, as with the
 * real one.
 */
export function file(tree: TreeNode[], cwd: string, args: readonly string[]): Result {
  const brief = args.some((a) => a === "--brief" || /^-[a-z]*b/.test(a));
  const targets = args.filter((a) => !a.startsWith("-"));
  if (targets.length === 0) return { lines: FILE_USAGE.map((l) => line(l)), failed: true };
  const width = Math.max(...targets.map((t) => t.length + 1));
  return {
    lines: targets.map((target) => {
      const path = resolvePath(tree, cwd, target);
      const node = path === null ? null : path === "" ? null : findEntry(tree, path)?.node;
      const kind =
        path === "" ? "directory" : node ? fileKind(node) : `cannot open \`${target}' (No such file or directory)`;
      return line(brief ? kind : `${`${target}:`.padEnd(width)} ${kind}`);
    }),
    failed: false,
  };
}

/** `cat file…`: the raw text, as jīzǐ's preview shows it. */
export function cat(tree: TreeNode[], cwd: string, args: readonly string[]): Result {
  if (args.length === 0) return { lines: [line("cat: missing file operand")], failed: true };
  const out: Line[] = [];
  let failed = false;
  for (const target of args) {
    const path = resolvePath(tree, cwd, target);
    const entry = path === null || path === "" ? null : findEntry(tree, path);
    if (path === null) out.push(line(`cat: ${target}: No such file or directory`));
    else if (!entry || entry.node.kind === "folder") out.push(line(`cat: ${target}: Is a directory`));
    else if (entry.node.type === "image") out.push(line(`cat: ${target}: binary file, try icat`));
    else {
      const text = entry.node.content.replace(/\n$/, "");
      out.push(...text.split("\n").map((l) => line(l)));
      continue;
    }
    failed = true;
  }
  return { lines: out, failed };
}

/** `cd`'s answer: the new directory, or the error zsh prints. */
export function cd(tree: TreeNode[], cwd: string, args: readonly string[]): { cwd: string } | { error: Line[] } {
  if (args.length > 1) return { error: [line("cd: too many arguments")] };
  const target = args[0] ?? "~";
  const path = resolvePath(tree, cwd, target);
  if (path === null) return { error: [line(`cd: no such file or directory: ${target}`)] };
  if (!isFolder(tree, path)) return { error: [line(`cd: not a directory: ${target}`)] };
  return { cwd: path };
}

/**
 * Where something called `name` lands when sent to `dest`, as `cp`, `mv` and
 * `curl` read it: inside `dest`, under its own name, when `dest` is a folder
 * or ends in `/`; otherwise at `dest`, under that name. `shown` is the place
 * as the messages name it, from what was typed.
 */
export function destination(
  tree: TreeNode[],
  cwd: string,
  name: string,
  dest: string,
): { path: string; shown: string; into: boolean } {
  const at = joinPath(cwd, dest);
  const into = dest.endsWith("/") || isFolder(tree, at);
  if (!into) return { path: at, shown: dest, into };
  return { path: at ? `${at}/${name}` : name, shown: `${dest.replace(/\/+$/, "")}/${name}`, into };
}

/** One thing `cp` or `mv` is to do: tree paths, and the words its messages use for them. */
export interface Transfer {
  from: string;
  to: string;
  source: string;
  target: string;
  folder: boolean;
}

/**
 * What `cp` or `mv` was asked to do, as coreutils reads its operands: the
 * last is where everything goes, and with more than one source it has to be
 * a folder. Flags are accepted and ignored — a folder needs no `-r`. Each
 * source is checked here, before anything is done: that it exists, that it
 * is not its own target, and that a folder is not going inside itself.
 */
export function transfers(
  command: "cp" | "mv",
  tree: TreeNode[],
  cwd: string,
  args: readonly string[],
): { transfers: Transfer[]; errors: Line[] } {
  const operands = args.filter((a) => !a.startsWith("-") || a === "-");
  if (operands.length === 0) return { transfers: [], errors: [line(`${command}: missing file operand`)] };
  if (operands.length === 1) {
    return { transfers: [], errors: [line(`${command}: missing destination file operand after '${operands[0]}'`)] };
  }
  const dest = operands[operands.length - 1];
  const sources = operands.slice(0, -1);
  if (dest === "") {
    const what = command === "cp" ? "cannot create regular file" : "cannot move";
    return {
      transfers: [],
      errors: sources.map((source) =>
        line(command === "cp" ? `cp: ${what} '': No such file or directory` : `mv: ${what} '${source}' to '': No such file or directory`),
      ),
    };
  }
  if (sources.length > 1 && !isFolder(tree, joinPath(cwd, dest))) {
    return { transfers: [], errors: [line(`${command}: target '${dest}' is not a directory`)] };
  }

  const out: Transfer[] = [];
  const errors: Line[] = [];
  for (const source of sources) {
    const from = resolvePath(tree, cwd, source);
    if (from === null) {
      errors.push(line(`${command}: cannot stat '${source}': No such file or directory`));
      continue;
    }
    const { path: to, shown: target } = destination(tree, cwd, baseName(from), dest);
    const folder = isFolder(tree, from);
    if (to === from) errors.push(line(`${command}: '${source}' and '${target}' are the same file`));
    else if (folder && (from === "" || to.startsWith(`${from}/`))) {
      errors.push(
        line(
          command === "cp"
            ? `cp: cannot copy a directory, '${source}', into itself, '${target}'`
            : `mv: cannot move '${source}' to a subdirectory of itself, '${target}'`,
        ),
      );
    } else out.push({ from, to, source, target, folder });
  }
  return { transfers: out, errors };
}

/** `uname`, and `uname -a`. */
export function uname(args: readonly string[]): Line[] {
  return args.some((a) => a === "-a" || a === "--all")
    ? [line(`Linux ${HOST} 6.17.9-arch1-1 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`)]
    : [line("Linux")];
}

/** `date`, laid out the way coreutils prints it: `Fri Nov 27 14:03:11 CET 2026`. */
export function date(now: Date): Line[] {
  const pad = (n: number) => String(n).padStart(2, "0");
  const weekday = now.toLocaleString("en-US", { weekday: "short" });
  const month = now.toLocaleString("en-US", { month: "short" });
  const zone =
    new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")?.value ?? "";
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return [line(`${weekday} ${month} ${String(now.getDate()).padStart(2, " ")} ${time} ${zone} ${now.getFullYear()}`)];
}

/** `history`: every line typed in this window, numbered from 1. */
export function history(lines: readonly string[]): Line[] {
  return lines.map((l, i) => [{ text: String(i + 1).padStart(5, " "), tone: "dim" }, { text: `  ${l}` }]);
}

/** The groups `help` lists commands under, in its order. */
export const SECTIONS = ["Files", "Viewing", "System", "Shell"] as const;
export type Section = (typeof SECTIONS)[number];

/** What `help` needs to know about a command. */
export interface CommandInfo {
  name: string;
  aliases?: readonly string[];
  summary: string;
  section: Section;
  /** Marked with a `*` and set in bold in `help`: the commands worth trying first. */
  featured?: boolean;
  /** Left out of `help`, Tab completion and the Nerd award: an easter egg like `sl`. */
  hidden?: boolean;
}

/** The line under `help`'s list: the keys the shell answers to. */
export const HELP_FOOTER =
  "Tab completes · → or Tab takes the grey suggestion · ↑ ↓ history · Ctrl+L clears · q quits btop and jizi";

/**
 * What `help` lists: the visible commands under their section, in the
 * sections' order, sorted by name in each. A section with none is left out.
 */
export function helpSections(
  commands: readonly CommandInfo[],
): { section: Section; commands: CommandInfo[] }[] {
  const sorted = commands.filter((c) => !c.hidden).sort((a, b) => a.name.localeCompare(b.name));
  return SECTIONS.map((section) => ({ section, commands: sorted.filter((c) => c.section === section) })).filter(
    (s) => s.commands.length > 0,
  );
}

/**
 * `help` as plain lines: every command and what it does, straight from the
 * registry, so a command cannot be added without being listed. Grouped by
 * section, sorted by name in each, the summaries lined up across all of them.
 * Kitty draws the same sections as blocks (`HelpBlocks`).
 */
export function help(commands: readonly CommandInfo[]): Line[] {
  const width = Math.max(...commands.filter((c) => !c.hidden).map((c) => c.name.length));
  const row = (c: CommandInfo): Line => [
    { text: c.featured ? "* " : "  ", tone: "primary", bold: c.featured },
    { text: c.name.padEnd(width), tone: "primary", bold: c.featured },
    { text: "  ", tone: "primary" },
    { text: c.summary },
    ...(c.aliases?.length ? [{ text: ` (also ${c.aliases.join(", ")})`, tone: "dim" as const }] : []),
  ];
  return [
    ...helpSections(commands).flatMap(({ section, commands: listed }) => [
      line(`${section}:`, "bold"),
      ...listed.map(row),
      [],
    ]),
    line(HELP_FOOTER, "dim"),
  ];
}

/** One command's manual: the parts of a man page worth having in a terminal this small. */
export interface Manual {
  /** One line per way of calling it. */
  synopsis: readonly string[];
  /** A few short lines, wrapped by hand. */
  description: readonly string[];
  /** A flag, key or argument and what it does, under `heading` ("OPTIONS" by default). */
  options?: readonly (readonly [string, string])[];
  heading?: string;
  examples?: readonly string[];
}

/**
 * `man <command>…`: each command's page, set out as man does — NAME,
 * SYNOPSIS, DESCRIPTION, then its options and examples. The names and
 * summaries come from the registry, so only what a command adds is in its
 * `Manual`. An alias finds its command's page.
 */
export function man(
  commands: readonly CommandInfo[],
  manuals: Readonly<Record<string, Manual>>,
  args: readonly string[],
): Result {
  const names = args.filter((a) => !a.startsWith("-"));
  if (names.length === 0) {
    return { lines: [line("What manual page do you want?"), line("For example, try 'man man'.")], failed: true };
  }
  const lines: Line[] = [];
  let failed = false;
  for (const name of names) {
    const command = commands.find((c) => c.name === name || c.aliases?.includes(name));
    const page = command && manuals[command.name];
    if (!command || !page) {
      lines.push(line(`No manual entry for ${name}`));
      failed = true;
      continue;
    }
    if (lines.length) lines.push([]);
    const indent = "    ";
    const section = (title: string, body: Line[]) => lines.push(line(title, "bold"), ...body, []);
    section("NAME", [[{ text: `${indent}${command.name}`, tone: "primary" }, { text: ` - ${command.summary}` }]]);
    section("SYNOPSIS", page.synopsis.map((text) => [{ text: indent + text, tone: "primary" as const }]));
    section("DESCRIPTION", page.description.map((text) => line(indent + text)));
    if (page.options?.length) {
      const width = Math.max(...page.options.map(([flag]) => flag.length));
      section(
        page.heading ?? "OPTIONS",
        page.options.map(([flag, text]) => [
          { text: indent + flag.padEnd(width), tone: "primary" as const },
          { text: `  ${text}` },
        ]),
      );
    }
    if (page.examples?.length) section("EXAMPLES", page.examples.map((text) => line(indent + text, "dim")));
    if (command.aliases?.length) section("ALIASES", [line(indent + command.aliases.join(", "), "dim")]);
    lines.pop(); // The blank line after the last section.
  }
  return { lines, failed };
}

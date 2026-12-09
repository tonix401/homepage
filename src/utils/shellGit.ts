/**
 * kitty's `git`: `log` and `status` over the site's own history, as the
 * Source Control panel has it, and git's own answers to anything else.
 */

// `import type`, not `{ type … }`: the latter still loads the module, and
// this one runs git at build time, which a browser cannot.
import type { Commit } from "../services/gitLog";
import { type Line, type Result, line } from "./shell";
import { MONTHS } from "./shellCommands";

/** What `git` reads: the site's own history, as the Source Control panel has it. */
export interface Repo {
  /** Newest first. */
  commits: readonly Commit[];
  /** The checked-out branch, or null on a detached HEAD. */
  branch: string | null;
}

/** The subcommands `git` answers, as `git help` lists them. */
const GIT_COMMANDS = [
  { name: "log", summary: "Show commit logs" },
  { name: "status", summary: "Show the working tree status" },
  { name: "help", summary: "Display help information about Git" },
];

function gitUsage(): Line[] {
  const width = Math.max(...GIT_COMMANDS.map((c) => c.name.length)) + 3;
  return [
    line("usage: git [-h | --help] <command> [<args>]"),
    [],
    line("These are common Git commands used in various situations:"),
    [],
    ...GIT_COMMANDS.map((c) => line(`   ${c.name.padEnd(width)}${c.summary}`)),
  ];
}

/**
 * git's edit distance (`levenshtein.c`), with its weights for a mistyped
 * command: a swap of two letters is free, a substitution costs 2, an
 * insertion 1 and a deletion 3.
 */
export function gitDistance(typed: string, candidate: string): number {
  const [w, s, a, d] = [0, 2, 1, 3];
  let row0: number[] = [];
  let row1 = Array.from({ length: candidate.length + 1 }, (_, j) => j * a);
  for (let i = 0; i < typed.length; i++) {
    const row2 = [(i + 1) * d];
    for (let j = 0; j < candidate.length; j++) {
      let cost = row1[j] + s * Number(typed[i] !== candidate[j]);
      if (i > 0 && j > 0 && typed[i - 1] === candidate[j] && typed[i] === candidate[j - 1])
        cost = Math.min(cost, row0[j - 1] + w);
      row2[j + 1] = Math.min(cost, row1[j + 1] + d, row2[j] + a);
    }
    row0 = row1;
    row1 = row2;
  }
  return row1[candidate.length];
}

/**
 * What git suggests for a command it doesn't have (`help_unknown_cmd`): the
 * ones that start with what was typed, then every one tied for the smallest
 * distance — or none, when even the closest is 7 or more away.
 */
function similarGitCommands(typed: string): string[] {
  const scored = GIT_COMMANDS.map((c) => ({
    name: c.name,
    score: c.name.startsWith(typed) ? 0 : gitDistance(typed, c.name) + 1,
  })).sort((x, y) => x.score - y.score || x.name.localeCompare(y.name));
  const prefixes = scored.filter((c) => c.score === 0).length;
  // Prefix matches with everything are too ambiguous to suggest.
  if (prefixes === scored.length) return [];
  const best = scored[prefixes].score;
  return best < 7 ? scored.filter((c) => c.score <= best).map((c) => c.name) : [];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** `%cI`'s date the way `git log` prints it, in the commit's own zone: `Fri Nov 7 16:38:12 2026 +0100`. */
export function gitDate(iso: string): string {
  const match = /^(\d+)-(\d+)-(\d+)T(\d+:\d+:\d+)(?:([+-])(\d+):(\d+)|Z)$/.exec(iso);
  if (!match) return iso;
  const [, year, month, day, time, sign = "+", hours = "00", minutes = "00"] = match;
  const weekday = WEEKDAYS[new Date(Date.UTC(+year, +month - 1, +day)).getUTCDay()];
  return `${weekday} ${MONTHS[+month - 1]} ${+day} ${time} ${year} ${sign}${hours}${minutes}`;
}

/** `git log`: every commit with its subject, the newest marked as HEAD. */
function gitLog({ commits, branch }: Repo): Line[] {
  return commits.flatMap((commit, i): Line[] => {
    const head: Line =
      i > 0
        ? []
        : branch
          ? [
              { text: " (", tone: "yellow" },
              { text: "HEAD -> ", tone: "cyan", bold: true },
              { text: branch, tone: "green", bold: true },
              { text: ")", tone: "yellow" },
            ]
          : [
              { text: " (", tone: "yellow" },
              { text: "HEAD", tone: "cyan", bold: true },
              { text: ")", tone: "yellow" },
            ];
    return [
      ...(i > 0 ? [[]] : []),
      [{ text: `commit ${commit.hash}`, tone: "yellow" }, ...head],
      line(`Author: ${commit.author}`),
      line(`Date:   ${gitDate(commit.date)}`),
      [],
      line(`    ${commit.subject}`),
    ];
  });
}

/** `git status`: the checkout is always clean, and level with origin. */
function gitStatus({ commits, branch }: Repo): Line[] {
  return [
    ...(branch
      ? [line(`On branch ${branch}`), line(`Your branch is up to date with 'origin/${branch}'.`)]
      : [line(`HEAD detached at ${commits[0]?.hash.slice(0, 7) ?? "HEAD"}`, "red")]),
    [],
    line("nothing to commit, working tree clean"),
  ];
}

/**
 * `git`: `log`, `status` and `help` (`-h`, `--help`); anything else gets
 * git's own answer to a command it doesn't have, with its suggestions.
 */
export function git(args: readonly string[], repo: Repo): Result {
  const command = args[0];
  // A bare `git` prints the usage, and exits 1.
  if (command === undefined) return { lines: gitUsage(), failed: true };
  if (command === "help" || command === "--help" || command === "-h") return { lines: gitUsage(), failed: false };
  if (command === "log") return { lines: gitLog(repo), failed: false };
  if (command === "status") return { lines: gitStatus(repo), failed: false };
  if (command.startsWith("-")) {
    return { lines: [line(`unknown option: ${command}`), line("usage: git [-h | --help] <command> [<args>]")], failed: true };
  }
  const similar = similarGitCommands(command);
  return {
    lines: [
      line(`git: '${command}' is not a git command. See 'git --help'.`),
      ...(similar.length
        ? [
            [],
            line(similar.length === 1 ? "The most similar command is" : "The most similar commands are"),
            ...similar.map((name) => line(`\t${name}`)),
          ]
        : []),
    ],
    failed: true,
  };
}

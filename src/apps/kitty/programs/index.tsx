/**
 * Every command kitty's shell knows. `help` lists them under their
 * `section`, sorted by name, so the order here does not matter.
 *
 * Adding a command is an entry here: `help` and Tab completion read this
 * list, so nothing else has to know about it. The built-ins print lines that
 * `src/utils/shell.ts` works out; fastfetch prints a live element; btop and
 * jīzǐ take the window over. See the Apps section of CLAUDE.md.
 */

import { branch, commits } from "virtual:git-log";
import { cursorAt, findEntry } from "../../../utils/fileManager";
import { copyEntry, getTree, makeFolder, moveEntry, removeEntry } from "../../../utils/fileStore";
import { parseCurl } from "../../../utils/curl";
import { isHelloWorld, parseFiglet } from "../../../utils/figlet";
import { unlock } from "../../../utils/awardStore";
import { ROOT_WIPE_MS, isRootWipe, rootWipeLines } from "../../../utils/rmRoot";
import { formatUptime } from "../../../utils/browserInfo";
import { sessionStart } from "../../../utils/sessionStart";
import {
  HOST,
  USER,
  absolutePath,
  appFor,
  firstEntry,
  formatArg,
  isFolder,
  joinPath,
  line,
  resolvePath,
} from "../../../utils/shell";
import {
  cat,
  cd,
  date,
  file,
  history,
  ls,
  man,
  transfers,
  uname,
} from "../../../utils/shellCommands";
import { git } from "../../../utils/shellGit";
import { HelpBlocks } from "../HelpBlocks";
import { BtopScreen } from "./btop";
import { CurlOutput } from "./curl";
import { curl, printed } from "./download";
import { Donut } from "./donut";
import { Fastfetch } from "./fastfetch";
import { JiziScreen } from "./jizi";
import { SlScreen } from "./sl";
import { MANUALS } from "./manuals";
import { type Program } from "./types";

/** The entry under jīzǐ's cursor for its stored argument, as its panes show it. */
function jiziCursor(args: string[]) {
  const { entries, index } = cursorAt(getTree(), args[0] ?? null);
  return entries[index];
}

/** The image a word names, or why it does not, as `icat` and imv need one. */
function imageAt(cwd: string, target: string) {
  const path = resolvePath(getTree(), cwd, target);
  const node = path === null ? null : findEntry(getTree(), path)?.node;
  if (!node) return { error: "No such file or directory" };
  if (node.kind === "folder" || path === null) return { error: "Is a directory" };
  if (node.type !== "image") return { error: "Unrecognized image format" };
  return { file: node };
}

/**
 * `rm -rf /`: a bar that removes the French language pack over seven
 * seconds, then the window closes. Ctrl+C stops it with the window kept.
 */
function wipeRoot(wait: (job: Promise<unknown>) => void, signal: AbortSignal, close: () => void) {
  const out = printed();
  const start = performance.now();
  out.set(rootWipeLines(0));
  wait(
    new Promise<void>((resolve, reject) => {
      const tick = window.setInterval(() => {
        const elapsed = performance.now() - start;
        out.set(rootWipeLines(elapsed));
        if (elapsed < ROOT_WIPE_MS) return;
        window.clearInterval(tick);
        // Long enough to read the goodbye.
        window.setTimeout(() => (signal.aborted ? reject(signal.reason) : (resolve(), unlock("rm-root"), close())), 800);
      }, 100);
      signal.addEventListener("abort", () => {
        window.clearInterval(tick);
        reject(signal.reason);
      });
    }),
  );
  return <CurlOutput out={out} />;
}

export const PROGRAMS: readonly Program[] = [
  {
    name: "help",
    summary: "list every command",
    section: "Shell",
    run: ({ commands }) => <HelpBlocks commands={commands} />,
  },
  {
    name: "ls",
    aliases: ["dir"],
    summary: "list a folder",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      const result = ls(getTree(), cwd, args);
      if (result.failed) fail();
      return result.lines;
    },
  },
  {
    name: "cd",
    summary: "change the working folder",
    section: "Files",
    run: ({ cwd, args, cd: go, fail }) => {
      const result = cd(getTree(), cwd, args);
      if ("error" in result) {
        fail();
        return result.error;
      }
      go(result.cwd);
    },
  },
  {
    name: "pwd",
    summary: "print the working folder",
    section: "Files",
    run: ({ cwd }) => [line(absolutePath(cwd))],
  },
  {
    name: "cat",
    summary: "print the content of a file",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      const result = cat(getTree(), cwd, args);
      if (result.failed) fail();
      return result.lines;
    },
  },
  {
    name: "file",
    summary: "print the file type of a file",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      const result = file(getTree(), cwd, args);
      if (result.failed) fail();
      return result.lines;
    },
  },
  {
    name: "man",
    summary: "a command's manual: man <command>",
    section: "Shell",
    run: ({ commands, args, fail }) => {
      const result = man(commands, MANUALS, args);
      if (result.failed) fail();
      return result.lines;
    },
  },
  {
    name: "echo",
    summary: "print its arguments",
    section: "Shell",
    run: ({ args }) => [line(args.join(" "))],
  },
  {
    name: "open",
    summary: "open a file in its app, a folder in jizi",
    section: "Viewing",
    run: ({ cwd, args, open, fail }) => {
      if (args.length === 0) {
        fail();
        return [line("open: missing file operand")];
      }
      for (const target of args) {
        const path = resolvePath(getTree(), cwd, target);
        if (path === null) {
          fail();
          return [line(`open: ${target}: No such file or directory`)];
        }
        if (isFolder(getTree(), path)) {
          open("kitty", formatArg("jizi", [firstEntry(getTree(), path) ?? path]));
        } else {
          // jīzǐ's rule: each file to the app for its type.
          const node = findEntry(getTree(), path)?.node;
          if (node?.kind === "file") open(appFor(node), path);
        }
      }
    },
  },
  {
    name: "code",
    aliases: ["codium"],
    summary: "open a file in Codium",
    section: "Viewing",
    run: ({ cwd, args, open, fail }) => {
      if (args.length === 0) return open("editor", null);
      const path = resolvePath(getTree(), cwd, args[0]);
      const error =
        path === null ? "No such file or directory" : isFolder(getTree(), path) ? "Is a directory" : null;
      if (error || path === null) {
        fail();
        return [line(`code: ${args[0]}: ${error}`)];
      }
      open("editor", path);
    },
  },
  {
    name: "curl",
    featured: true,
    summary: "download a URL: curl <url> [name | folder/ | folder/name]",
    section: "Files",
    run: ({ cwd, args, signal, wait, fail }) => {
      const parsed = parseCurl(getTree(), cwd, args);
      if ("help" in parsed) return parsed.help;
      if ("error" in parsed) {
        fail();
        return parsed.error;
      }
      const out = printed();
      wait(
        curl(parsed.url, parsed.path, signal, out).then((ok) => {
          if (!ok) fail();
        }),
      );
      return <CurlOutput out={out} />;
    },
  },
  {
    name: "mkdir",
    summary: "make a folder and any missing above it: mkdir <path/name>",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      // No options: a folder's missing parents are always made.
      const option = args.find((a) => a.length > 1 && a.startsWith("-"));
      if (option) {
        fail();
        return [line(`mkdir: invalid option -- '${option.replace(/^-+/, "")[0]}'`)];
      }
      if (args.length === 0) {
        fail();
        return [line("mkdir: missing operand")];
      }
      const out = [];
      for (const target of args) {
        const error = target === "" ? "No such file or directory" : makeFolder(joinPath(cwd, target));
        if (error) out.push(line(`mkdir: cannot create directory '${target}': ${error}`));
      }
      if (out.length) fail();
      return out;
    },
  },
  {
    name: "cp",
    summary: "copy files or folders: cp <from…> <to>",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      const planned = transfers("cp", getTree(), cwd, args);
      const out = [...planned.errors];
      for (const t of planned.transfers) {
        const error = copyEntry(t.from, t.to);
        if (error) out.push(line(`cp: cannot create ${t.folder ? "directory" : "regular file"} '${t.target}': ${error}`));
      }
      if (out.length) fail();
      return out;
    },
  },
  {
    name: "mv",
    summary: "move or rename a file: mv <from…> <to>",
    section: "Files",
    run: ({ cwd, args, fail }) => {
      const planned = transfers("mv", getTree(), cwd, args);
      const out = [...planned.errors];
      for (const t of planned.transfers) {
        // The site's own files are root's, in sticky folders; only yours move.
        const error = moveEntry(t.from, t.to);
        if (error) out.push(line(`mv: cannot move '${t.source}' to '${t.target}': ${error}`));
      }
      if (out.length) fail();
      return out;
    },
  },
  {
    name: "rm",
    summary: "remove files or folders",
    section: "Files",
    run: ({ cwd, args, fail, wait, signal, close }) => {
      if (isRootWipe(args)) return wipeRoot(wait, signal, close);
      // A folder needs no -r; -f still quiets a missing operand.
      const force = args.some((a) => a === "--force" || /^-[a-z]*f/.test(a));
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) {
        if (force) return;
        fail();
        return [line("rm: missing operand")];
      }
      const out = [];
      for (const target of targets) {
        if (/(^|\/)\.\.?\/*$/.test(target)) {
          out.push(line(`rm: refusing to remove '.' or '..' directory: skipping '${target}'`));
          continue;
        }
        const path = resolvePath(getTree(), cwd, target);
        // The site's own files are root's, in sticky folders; only yours go.
        const error = path === null ? "No such file or directory" : removeEntry(path);
        if (error && !(force && path === null)) out.push(line(`rm: cannot remove '${target}': ${error}`));
      }
      if (out.length) fail();
      return out;
    },
  },
  {
    name: "icat",
    summary: "draw an image here: icat <image…>",
    section: "Viewing",
    run: ({ cwd, args, fail }) => {
      const targets = args.filter((a) => !a.startsWith("-"));
      if (targets.length === 0) {
        fail();
        return [line("Usage: icat <image>...")];
      }
      const shown = targets.map((target) => ({ target, ...imageAt(cwd, target) }));
      if (shown.some((s) => "error" in s)) fail();
      return (
        <>
          {shown.map((s) =>
            "file" in s && s.file ? (
              <img key={s.target} className="kitty-icat" src={s.file.src} alt={s.file.name} referrerPolicy="no-referrer" />
            ) : (
              <div key={s.target} className="kitty-line">{`icat: ${s.target}: ${s.error}`}</div>
            ),
          )}
        </>
      );
    },
  },
  {
    name: "imv",
    summary: "view an image (← → step, d overlay, q quit)",
    section: "Viewing",
    run: ({ cwd, args, open, fail }) => {
      const target = args.find((a) => !a.startsWith("-"));
      if (target === undefined) return open("imv", null);
      const found = imageAt(cwd, target);
      if ("error" in found) {
        fail();
        return [line(`imv: ${target}: ${found.error}`)];
      }
      open("imv", found.file.path);
    },
  },
  {
    name: "git",
    featured: true,
    summary: "this site's history: log, status, help",
    section: "System",
    run: ({ args, fail }) => {
      const result = git(args, { commits, branch });
      if (result.failed) fail();
      return result.lines;
    },
  },
  {
    name: "whoami",
    summary: "print the user name",
    section: "System",
    run: () => [line(USER)],
  },
  {
    name: "hostname",
    summary: "print the machine's name",
    section: "System",
    run: () => [line(HOST)],
  },
  {
    name: "uname",
    summary: "print the system name (-a: all of it)",
    section: "System",
    run: ({ args }) => uname(args),
  },
  {
    name: "date",
    summary: "print the date and time",
    section: "System",
    run: () => date(new Date()),
  },
  {
    name: "uptime",
    summary: "how long this tab has been open",
    section: "System",
    // Since this tab's session began, as fastfetch and btop count it.
    run: () => [line(`up ${formatUptime(Date.now() - sessionStart())}`)],
  },
  {
    name: "history",
    summary: "every command typed in this window",
    section: "Shell",
    run: ({ history: lines }) => history(lines),
  },
  {
    name: "clear",
    summary: "clear the screen (Ctrl+L)",
    section: "Shell",
    run: ({ clear }) => clear(),
  },
  {
    name: "exit",
    summary: "close the window",
    section: "Shell",
    run: ({ close }) => close(),
  },
  {
    name: "fullscreen",
    summary: "toggle the browser's fullscreen mode",
    section: "Shell",
    // Runs inside the Enter keypress, which is the user gesture the browser
    // asks for. A refusal rejects, which `wait` turns into a red prompt.
    run: ({ wait, fail }) => {
      if (!document.fullscreenEnabled) {
        fail();
        return [line("fullscreen: this browser does not allow it")];
      }
      wait(document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());
    },
  },
  {
    name: "fastfetch",
    featured: true,
    aliases: ["neofetch", "ff"],
    summary: "this browser's system info",
    section: "System",
    run: () => <Fastfetch />,
  },
  {
    name: "btop",
    aliases: ["top", "htop"],
    summary: "the desktop's windows as processes",
    section: "System",
    Screen: BtopScreen,
    // It takes no arguments, so none survive a reload.
    normalizeArgs: () => [],
  },
  {
    name: "donut",
    summary: "print a spinning ASCII donut",
    section: "Viewing",
    run: () => {
      unlock("donut");
      return <Donut />;
    },
  },
  {
    name: "figlet",
    featured: true,
    summary: "big letters: figlet [--standard | --shadow | --isometric] <text>",
    section: "Viewing",
    run: ({ args, wait, fail }) => {
      const call = parseFiglet(args);
      if ("error" in call) {
        fail();
        return call.error.map((text) => line(text));
      }
      const out = printed();
      wait(
        import("./figletRender").then(({ renderFiglet }) => {
          out.set(renderFiglet(call.font, call.text).map((row) => line(row)));
          if (isHelloWorld(call.text)) unlock("hello-world");
        }),
      );
      return <CurlOutput out={out} />;
    },
  },
  {
    name: "sl",
    hidden: true,
    summary: "a steam locomotive, for when you meant ls",
    section: "Viewing",
    Screen: SlScreen,
    // A train that was passing when the page reloaded has gone.
    normalizeArgs: () => null,
  },
  {
    name: "jizi",
    aliases: ["yazi", "ranger"],
    summary: "a yazi-style file manager",
    section: "Viewing",
    Screen: JiziScreen,
    // `jizi projects` opens inside projects, on its first row; `jizi notes.md`
    // with the cursor on that file; a bare `jizi` inside the working folder.
    launch: (args, cwd) => {
      const path = resolvePath(getTree(), cwd, args[0] ?? ".") ?? cwd;
      if (!isFolder(getTree(), path)) return [path];
      const first = firstEntry(getTree(), path);
      return first ? [first] : path ? [path] : [];
    },
    // A path that has left the tree puts the cursor back at the top of home.
    normalizeArgs: (args) => (args[0] && findEntry(getTree(), args[0]) ? [args[0]] : []),
    // The entry under the cursor, the way the editor and the browser name the
    // file they show. No argument is the cursor on the first row of home, so
    // that row is named too.
    title: (args) => {
      const name = jiziCursor(args)?.name;
      return name ? `${name} — jīzǐ` : "jīzǐ";
    },
  },
];

/** The program a typed name runs, by its name or an alias. */
export function findProgram(name: string): Program | undefined {
  return PROGRAMS.find((p) => p.name === name || p.aliases?.includes(name));
}

/** Every name a command can be typed as, for Tab. */
export const COMMAND_NAMES: readonly string[] = PROGRAMS.filter((p) => !p.hidden).flatMap((p) => [
  p.name,
  ...(p.aliases ?? []),
]);

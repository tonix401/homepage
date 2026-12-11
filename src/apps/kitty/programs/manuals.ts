/**
 * The manual of every command kitty runs, for `man`. Short on purpose: what
 * it does, how it is called, the options that exist. Only what the command
 * really does here is in them — most of the real flags are not.
 *
 * A command's NAME line and aliases come from `PROGRAMS`, and a test fails
 * for a command with no page, so adding one means writing its manual here.
 */

import { type Manual } from "../../../utils/shellCommands";

export const MANUALS: Readonly<Record<string, Manual>> = {
  help: {
    synopsis: ["help"],
    description: ["Lists every command by section, with what it does.", "man <command> says more."],
  },
  man: {
    synopsis: ["man <command>…"],
    description: ["Prints the manual of each command named, by its name or an alias."],
    examples: ["man ls", "man curl jizi"],
  },
  ls: {
    synopsis: ["ls [path…]"],
    description: [
      "Lists a folder in the long format, folders first, or a file's own line.",
      "Flags are accepted and ignored: there are no dotfiles.",
    ],
    examples: ["ls projects", "ls ~"],
  },
  cd: {
    synopsis: ["cd [path]"],
    description: ["Changes the working folder. Without a path it goes to ~.", "`..` goes up."],
  },
  pwd: {
    synopsis: ["pwd"],
    description: ["Prints the working folder."],
  },
  cat: {
    synopsis: ["cat <file>…"],
    description: ["Prints the content of each file."],
    examples: ["cat 00#README.md"],
  },
  file: {
    synopsis: ["file [-b] <path>…"],
    description: ["Says what kind of file each path is, from its name."],
    options: [["-b, --brief", "leave the file name off"]],
  },
  echo: {
    synopsis: ["echo [text…]"],
    description: ["Prints its arguments."],
  },
  open: {
    synopsis: ["open <path>…"],
    description: ["Opens each file in the app for its type, and a folder in jizi."],
    examples: ["open projects", "open photo.png"],
  },
  code: {
    synopsis: ["code [file]"],
    description: ["Opens a file in Codium. Without one, opens Codium on its default page."],
  },
  curl: {
    synopsis: ["curl <url> [<name> | <folder>/ | <folder>/<name>]"],
    description: [
      "Downloads a URL into the working folder under its own name, or under",
      "the name and into the folder given. The folder has to exist.",
      "Images and text only; the file stays for as long as this tab's desktop.",
      "Ctrl+C stops it.",
    ],
    examples: ["curl example.com/cat.png", "curl example.com/cat.png pics/"],
  },
  mkdir: {
    synopsis: ["mkdir <path>…"],
    description: ["Makes each folder, and any missing above it."],
  },
  cp: {
    synopsis: ["cp <from>… <to>"],
    description: [
      "Copies files or folders into <to>, or to that name for a single file.",
      "The site's own files can be copied; the copy is yours.",
    ],
  },
  mv: {
    synopsis: ["mv <from>… <to>"],
    description: ["Moves or renames files and folders you added. The site's own files stay."],
  },
  rm: {
    synopsis: ["rm [-f] <path>…"],
    description: ["Removes files and folders you added; a folder needs no -r.", "The site's own files stay."],
    options: [["-f, --force", "no complaint about a missing path"]],
  },
  icat: {
    synopsis: ["icat <image>…"],
    description: ["Draws each image in the scrollback."],
  },
  imv: {
    synopsis: ["imv [image]"],
    description: ["Views an image on black, with the others in its folder a key away."],
    heading: "KEYS",
    options: [
      ["← →", "previous, next image"],
      ["+ -", "zoom"],
      ["Ctrl+R", "rotate 90° clockwise"],
      ["d", "overlay"],
      ["q", "quit"],
    ],
  },
  git: {
    synopsis: ["git log", "git status", "git help"],
    description: ["Shows this site's own history: every commit of the repo it is built from."],
  },
  whoami: {
    synopsis: ["whoami"],
    description: ["Prints the user name."],
  },
  hostname: {
    synopsis: ["hostname"],
    description: ["Prints the machine's name."],
  },
  uname: {
    synopsis: ["uname [-a]"],
    description: ["Prints the system name; with -a, the kernel and the rest of it."],
    options: [["-a, --all", "everything"]],
  },
  date: {
    synopsis: ["date"],
    description: ["Prints the date and time."],
  },
  uptime: {
    synopsis: ["uptime"],
    description: ["Says how long this tab has been open."],
  },
  history: {
    synopsis: ["history"],
    description: ["Lists every command typed in this window. ↑ and ↓ walk through them."],
  },
  clear: {
    synopsis: ["clear"],
    description: ["Clears the screen. Ctrl+L does the same."],
  },
  exit: {
    synopsis: ["exit"],
    description: ["Closes this window."],
  },
  fullscreen: {
    synopsis: ["fullscreen"],
    description: ["Puts the browser in fullscreen, or takes it out again. Esc leaves it too."],
  },
  fastfetch: {
    synopsis: ["fastfetch"],
    description: [
      "Prints the NixOS logo beside what this page can tell about your browser.",
      "Nothing is asked for, and nothing leaves the page.",
    ],
  },
  btop: {
    synopsis: ["btop"],
    description: ["Shows the desktop's windows as a process tree, with the tab's real load and memory."],
    heading: "KEYS",
    options: [
      ["j k", "move"],
      ["h l", "fold, unfold"],
      ["g G", "top, bottom"],
      ["q", "quit"],
    ],
  },
  donut: {
    synopsis: ["donut"],
    description: ["Prints a spinning ASCII donut. It turns while it is on screen."],
  },
  figlet: {
    synopsis: ["figlet [--standard | --shadow | --isometric] <text>"],
    description: ["Prints <text> in big letters, in one of three fonts.", "Wraps between words at 80 columns."],
  },
  sl: {
    synopsis: ["sl"],
    description: [
      "A steam locomotive drives across the screen.",
      "It cures the habit of typing sl for ls.",
      "The train is Toyoda Masashi's sl (1993).",
    ],
  },
  jizi: {
    synopsis: ["jizi [path]"],
    description: ["A file manager of three panes: the parent, the folder, a preview.", "Starts in the working folder, or on <path>."],
    heading: "KEYS",
    options: [
      ["j k", "down, up"],
      ["h l", "parent, enter"],
      ["g G", "first, last"],
      ["q", "quit"],
    ],
  },
};

## kitty

kitty is a terminal with a small shell over this site's files. Your home folder `~` (`/home/tom`) is the site's folder. A new window greets you with `help`, the list of every command.

Type `help` for every command, and `man <command>` for its manual.

---

#### The prompt

- It is my real [starship](https://starship.rs) prompt: user, folder, shell, time, and a red cross after a command that failed.
- The command is **blue** while it names a command and **red** while it does not, like zsh-syntax-highlighting.
- A **grey suggestion** follows the cursor, from your history or the completions, like zsh-autosuggestions.

| Key | Action |
| --- | --- |
| Enter | run the command |
| ↑ / ↓ | walk through the history |
| Tab | take the suggestion, or complete |
| → / End | take the suggestion |
| Ctrl+C | stop a running command (when nothing is selected) |
| Ctrl+L | clear the screen |
| Ctrl+D | close the window, on an empty line |

---

#### Files

| Command | What it does |
| --- | --- |
| `ls [path…]` | lists a folder in eza's long format, with icons. Alias `dir` |
| `cd [path]` | changes the folder. No path goes to `~`, `..` goes up |
| `pwd` | prints the folder |
| `cat <file>…` | prints a file |
| `file [-b] <path>…` | says what kind of file it is |
| `curl <url> [name \| folder/ \| folder/name]` | downloads an image or text file into this tab |
| `mkdir <path>…` | makes folders, and any missing above them |
| `cp <from>… <to>` | copies files or folders. A copy of the site's files is yours |
| `mv <from>… <to>` | moves or renames what you added |
| `rm [-f] <path>…` | removes what you added. Folders need no `-r` |

The site's own files belong to root, so `mv` and `rm` refuse them. What you add stays as long as this tab's desktop does, and every app sees it.

You can also **drop files** on the terminal. Each one is added as if you had typed `curl`.

#### Viewing

| Command | What it does |
| --- | --- |
| `open <path>…` | opens a file in its app: HTML in Chromium, an image in imv, the rest in Codium. A folder opens in jīzǐ |
| `code [file]` | opens a file in Codium. Alias `codium` |
| `icat <image>…` | draws an image in the terminal |
| `imv [image]` | opens an image in imv |
| `jizi [path]` | the jīzǐ file manager. Aliases `yazi`, `ranger` |
| `donut` | a spinning ASCII donut |

#### System

| Command | What it does |
| --- | --- |
| `fastfetch` | the NixOS logo, turning in 3D, beside what this page can tell about your browser. Aliases `neofetch`, `ff` |
| `btop` | the desktop's windows as processes. Aliases `top`, `htop` |
| `git log` / `git status` / `git help` | this site's own history |
| `whoami`, `hostname`, `uname [-a]` | who and where you are |
| `date`, `uptime` | the time, and how long this tab has been open |

#### Shell

| Command | What it does |
| --- | --- |
| `help` | lists every command by section |
| `man <command>…` | a command's manual |
| `echo [text…]` | prints its arguments |
| `history` | every command typed in this window |
| `clear` | clears the screen |
| `exit` | closes the window |

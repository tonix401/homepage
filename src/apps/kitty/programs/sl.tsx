/**
 * sl, for the visitor who meant `ls`: the D51 steam locomotive and its coal
 * car drive across the window from right to left, then the prompt comes
 * back. Like the real one it takes the screen over and has no keys; the
 * window's quit button still works.
 *
 * The train, its six wheel patterns and the smoke are Toyoda Masashi's sl
 * (https://github.com/mtoyoda/sl), drawn the way it draws them: into a
 * character grid the size of the window, never cleared, one column further
 * left every 40 ms. Its licence asks for the notice in every copy:
 *
 *   Copyright 1993,1998,2014 Toyoda Masashi (mtoyoda@acm.org)
 *
 *   Everyone is permitted to do anything on this program including copying,
 *   modifying, and improving, unless you try to pretend that you wrote it.
 *   i.e., the above copyright notice has to appear in all copies.
 *   THE AUTHOR DISCLAIMS ANY RESPONSIBILITY WITH REGARD TO THIS SOFTWARE.
 *
 * It is not in `help` or Tab completion, so typing it is the typo it rewards.
 * With reduced motion the train stands in the middle for a moment instead.
 */

import { useEffect, useRef } from "react";
import { unlock } from "../../../utils/awardStore";
import { type ScreenProps } from "./types";
import "./Sl.css";

const D51_BODY = [
  "      ====        ________                ___________ ",
  "  _D _|  |_______/        \\__I_I_____===__|_________| ",
  "   |(_)---  |   H\\________/ |   |        =|___ ___|   ",
  "   /     |  |   H  |  |     |   |         ||_| |_||   ",
  "  |      |  |   H  |__--------------------| [___] |   ",
  "  | ________|___H__/__|_____/[][]~\\_______|       |   ",
  "  |/ |   |-----------I_____I [][] []  D   |=======|__ ",
];

const D51_WHEELS = [
  [
    "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ",
    " |/-=|___|=    ||    ||    ||    |_____/~\\___/        ",
    "  \\_/      \\O=====O=====O=====O_/      \\_/            ",
  ],
  [
    "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ",
    " |/-=|___|=O=====O=====O=====O   |_____/~\\___/        ",
    "  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            ",
  ],
  [
    "__/ =| o |=-O=====O=====O=====O \\ ____Y___________|__ ",
    " |/-=|___|=    ||    ||    ||    |_____/~\\___/        ",
    "  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            ",
  ],
  [
    "__/ =| o |=-~O=====O=====O=====O\\ ____Y___________|__ ",
    " |/-=|___|=    ||    ||    ||    |_____/~\\___/        ",
    "  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            ",
  ],
  [
    "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ",
    " |/-=|___|=   O=====O=====O=====O|_____/~\\___/        ",
    "  \\_/      \\__/  \\__/  \\__/  \\__/      \\_/            ",
  ],
  [
    "__/ =| o |=-~~\\  /~~\\  /~~\\  /~~\\ ____Y___________|__ ",
    " |/-=|___|=    ||    ||    ||    |_____/~\\___/        ",
    "  \\_/      \\_O=====O=====O=====O/      \\_/            ",
  ],
];

/** The bottom row, all blanks: it wipes what the train leaves behind. */
const D51_DEL = " ".repeat(54);

const COAL = [
  "                              ",
  "                              ",
  "    _________________         ",
  "   _|                \\_____A  ",
  " =|                        |  ",
  " -|                        |  ",
  "__|________________________|_ ",
  "|__________________________|_ ",
  "   |_D__D__D_|  |_D__D__D_|   ",
  "    \\_/   \\_/    \\_/   \\_/    ",
  "                              ",
];

const D51_HEIGHT = 10;
const D51_FUNNEL = 7;
/** The engine and one coal car. */
const D51_LENGTH = 54 + 29;

/** Each puff grows, shrinks and drifts up and back: two kinds, alternating. */
const SMOKE = [
  ["(   )", "(    )", "(    )", "(   )", "(  )", "(  )", "( )", "( )", "()", "()", "O", "O", "O", "O", "O", " "],
  ["(@@@)", "(@@@@)", "(@@@@)", "(@@@)", "(@@)", "(@@)", "(@)", "(@)", "@@", "@@", "@", "@", "@", "@", "@", " "],
];
const SMOKE_DY = [2, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const SMOKE_DX = [-2, -1, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3];

/** sl's frame time, `usleep(40000)`. */
const TICK_MS = 40;
/** How long a reduced-motion train stands still, in ms. */
const PARKED_MS = 2500;

interface Puff {
  y: number;
  x: number;
  pattern: number;
  kind: number;
}

/** A terminal screen of `cols` × `lines` cells, written to like curses. */
class Grid {
  private cells: string[][];
  constructor(cols: number, lines: number) {
    this.cells = Array.from({ length: lines }, () => new Array<string>(cols).fill(" "));
  }

  /** `mvaddstr`, clipped at every edge as sl's `my_mvaddstr` is. */
  put(y: number, x: number, text: string) {
    const row = this.cells[y];
    if (!row) return;
    for (let i = 0; i < text.length; i++) {
      if (x + i >= 0 && x + i < row.length) row[x + i] = text[i];
    }
  }

  toString() {
    return this.cells.map((row) => row.join("")).join("\n");
  }
}

/** The train drawn with its front at column `x`, as sl's `add_D51`. */
function drawD51(grid: Grid, y: number, x: number) {
  const wheels = D51_WHEELS[(((D51_LENGTH + x) % 6) + 6) % 6];
  const rows = [...D51_BODY, ...wheels, D51_DEL];
  for (let i = 0; i <= D51_HEIGHT; i++) {
    grid.put(y + i, x, rows[i]);
    grid.put(y + i, x + 53, COAL[i]);
  }
}

/** sl's `add_smoke`: every fourth column, the puffs move on and a new one leaves the funnel. */
function drawSmoke(grid: Grid, puffs: Puff[], y: number, x: number) {
  if (x % 4 !== 0) return;
  for (const puff of puffs) {
    grid.put(puff.y, puff.x, " ".repeat(SMOKE[puff.kind][puff.pattern].length));
    puff.y -= SMOKE_DY[puff.pattern];
    puff.x += SMOKE_DX[puff.pattern];
    if (puff.pattern < SMOKE_DY.length - 1) puff.pattern++;
    grid.put(puff.y, puff.x, SMOKE[puff.kind][puff.pattern]);
  }
  const kind = puffs.length % 2;
  grid.put(y, x, SMOKE[kind][0]);
  puffs.push({ y, x, pattern: 0, kind });
}

export function SlScreen({ exit }: ScreenProps) {
  const screen = useRef<HTMLPreElement>(null);
  const cell = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    unlock("sl");
    const pre = screen.current;
    const probe = cell.current?.getBoundingClientRect();
    if (!pre || !probe?.width) return;
    const cols = Math.floor(pre.clientWidth / probe.width);
    const lines = Math.floor(pre.clientHeight / probe.height);
    const top = Math.floor(lines / 2) - 5;
    const grid = new Grid(cols, lines);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawD51(grid, top, Math.floor((cols - D51_LENGTH) / 2));
      pre.textContent = grid.toString();
      const done = window.setTimeout(exit, PARKED_MS);
      return () => window.clearTimeout(done);
    }

    const puffs: Puff[] = [];
    let x = cols - 1;
    const tick = window.setInterval(() => {
      if (x < -D51_LENGTH) {
        window.clearInterval(tick);
        exit();
        return;
      }
      drawD51(grid, top, x);
      drawSmoke(grid, puffs, top - 1, x + D51_FUNNEL);
      pre.textContent = grid.toString();
      x--;
    }, TICK_MS);
    return () => window.clearInterval(tick);
  }, [exit]);

  return (
    <div className="sl">
      <span className="sl-cell" ref={cell} aria-hidden="true">
        M
      </span>
      <pre className="sl-screen" ref={screen} aria-label="A steam locomotive drives past" />
    </div>
  );
}

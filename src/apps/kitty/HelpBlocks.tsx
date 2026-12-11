/**
 * `help` as blocks: one box per section, set in a grid that takes as many
 * columns as the window has room for, three at most. The text version is
 * `help()` in `utils/shellCommands.ts`; both read `helpSections`.
 */

import { type CSSProperties } from "react";
import { HELP_FOOTER, helpSections, type CommandInfo } from "../../utils/shellCommands";

/** How a command is written in its row: a star for a featured one, then the name. */
const label = (c: CommandInfo) => (c.featured ? "* " : "") + c.name;
const aliasesOf = (c: CommandInfo) => (c.aliases?.length ? ` (also ${c.aliases.join(", ")})` : "");

export function HelpBlocks({ commands }: { commands: readonly CommandInfo[] }) {
  return (
    <>
      <div className="kitty-help">
        {helpSections(commands).map(({ section, commands: listed }) => {
          // Rows never wrap, so a block is as wide as its longest row; the
          // font is monospace, so counting characters is exact.
          const nameWidth = Math.max(...listed.map((c) => label(c).length));
          const rowWidth = Math.max(...listed.map((c) => nameWidth + 1 + c.summary.length + aliasesOf(c).length));
          return (
            <section
              key={section}
              className="kitty-help-block"
              style={{ "--help-name": `${nameWidth}ch`, "--help-row": `${rowWidth}ch` } as CSSProperties}
            >
              <h3 className="kitty-help-title kitty-bold">{section}</h3>
              <dl className="kitty-help-list">
                {listed.map((c) => (
                  <div key={c.name} className="kitty-help-row">
                    <dt className={`kitty-primary${c.featured ? " kitty-bold" : ""}`}>{label(c)}</dt>
                    <dd>
                      {c.summary}
                      {c.aliases?.length ? <span className="kitty-dim">{aliasesOf(c)}</span> : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          );
        })}
      </div>
      <div className="kitty-line kitty-dim">{HELP_FOOTER}</div>
    </>
  );
}

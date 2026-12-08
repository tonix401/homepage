/**
 * The Public view: what is in `public/`, as a tree. Every file links to the
 * URL the site serves it at, in a new tab, since the open folder cannot show
 * most of them (images, video, fonts).
 */
import { useState } from "react";
import { entries } from "virtual:public-folder";
import type { PublicEntry } from "../services/publicFolder";
import chevronRightIcon from "@vscode/codicons/src/icons/chevron-right.svg";
import "./Explorer.css";

interface PublicFolderProps {
  title: string;
}

function Entry({ entry, depth }: { entry: PublicEntry; depth: number }) {
  const [open, setOpen] = useState(false);
  const indent = { paddingLeft: `${depth * 12 + 4}px` };

  if (!entry.children) {
    return (
      <li>
        <a
          className="vscode-file-item"
          style={indent}
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          title={entry.url}
        >
          <i className="codicon codicon-file-media" aria-hidden="true" />
          <span className="vscode-file-name">{entry.name}</span>
        </a>
      </li>
    );
  }
  return (
    <>
      <li className="vscode-folder-item" style={indent} onClick={() => setOpen((o) => !o)}>
        <img src={chevronRightIcon} alt="" className={`vscode-caret${open ? " vscode-caret--open" : ""}`} />
        <span className="vscode-file-name">{entry.name}</span>
      </li>
      {open &&
        entry.children.map((child) => <Entry key={child.name} entry={child} depth={depth + 1} />)}
    </>
  );
}

export function PublicFolder({ title }: PublicFolderProps) {
  return (
    <div className="vscode-explorer">
      <div className="vscode-explorer-heading">{title}</div>
      <ul className="vscode-file-list">
        {entries.map((entry) => (
          <Entry key={entry.name} entry={entry} depth={0} />
        ))}
      </ul>
    </div>
  );
}

#!/usr/bin/env node
/**
 * Checks every link the site shows and exits 1 if one is broken. The Links
 * workflow runs it on every push and once a week, since sites go away without
 * a commit here.
 *
 *   internal  links between the open folder's pages must land on a page in the
 *             folder (the build checks these too, the same way: `findBrokenLinks`)
 *   external  http(s) links in those pages, and the GitHub links in the homelab
 *             diagram (`repo:` in src/components/infra-diagram.ts), must answer
 *
 * An external link is broken when its site answers 404 or 410. Any other trouble
 * (a timeout, 403 for robots, 429, a 5xx) is printed as a warning and does not
 * fail the check: it says more about the site that day than about the link.
 * `mailto:` and absolute paths like `/rss.xml` are not fetched.
 *
 * `-i` / `--internal` skips the external links, for working offline.
 */

import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_FOLDER_PATH, collectFileEntries, readConfiguredTree } from "../src/services/FilesConverterService.ts";
import { findBrokenLinks, findLinks, type PageSource } from "../src/services/linkCheck.ts";
import { type TreeNode } from "../src/services/types.ts";
import { configuration } from "../vscode_website.config.ts";

const DIAGRAM = "src/components/infra-diagram.ts";
const { values } = parseArgs({ options: { internal: { type: "boolean", short: "i" } } });

const pages: PageSource[] = [];
const known = new Set<string>();
const walk = (nodes: TreeNode[]): void => {
  for (const node of nodes) {
    if (node.kind === "folder") walk(node.children);
    else {
      known.add(node.path);
      if (node.type === "md" || node.type === "html") pages.push(node);
    }
  }
};
walk(readConfiguredTree(configuration));
const diskPath = new Map(
  collectFileEntries(resolve(configuration.folderPath ?? DEFAULT_FOLDER_PATH)).map((e) => [e.path, relative(process.cwd(), e.absPath)]),
);

// In a workflow, a problem is also an annotation on the line it is on.
const ci = process.env.GITHUB_ACTIONS === "true";
const report = (level: "error" | "warning", file: string, line: number, message: string): void => {
  console.log(`${level === "error" ? "broken " : "warning"} | ${file}:${line} | ${message}`);
  if (ci) console.log(`::${level} file=${file},line=${line}::${message}`);
};

let broken = 0;
for (const link of findBrokenLinks(pages, known)) {
  broken++;
  report("error", diskPath.get(link.from) ?? link.from, link.line, `${link.href} is not a page in the folder`);
}

if (!values.internal) {
  // Each address once, with every place it is written.
  const places = new Map<string, { file: string; line: number }[]>();
  const add = (url: string, file: string, line: number): void => {
    places.set(url, [...(places.get(url) ?? []), { file, line }]);
  };
  for (const page of pages)
    for (const { href, line } of findLinks(page.path, page.content))
      if (/^https?:\/\//i.test(href)) add(href, diskPath.get(page.path) ?? page.path, line);
  readFileSync(DIAGRAM, "utf-8").split("\n").forEach((text, i) => {
    for (const m of text.matchAll(/\brepo: "(https?:\/\/[^"]+)"/g)) add(m[1], DIAGRAM, i + 1);
  });

  // Some sites answer a bare HEAD or an unknown client with an error, so this
  // is a GET that looks like a browser. A failure, a 404 included (a site
  // sometimes answers one by mistake), gets one more try a second later.
  const fetchStatus = async (url: string): Promise<number | string> => {
    for (let attempt = 0; ; attempt++) {
      if (attempt > 0) await new Promise((wait) => setTimeout(wait, 1000));
      try {
        const res = await fetch(url, {
          redirect: "follow",
          signal: AbortSignal.timeout(20_000),
          headers: { "user-agent": "Mozilla/5.0 (link check; +https://tomweise.dev)" },
        });
        await res.body?.cancel();
        if (res.status < 400 || attempt === 1) return res.status;
      } catch (error) {
        if (attempt === 1) return error instanceof Error ? error.message : String(error);
      }
    }
  };
  const urls = [...places.keys()];
  const results = new Map<string, number | string>();
  // A few at a time, so no site sees a burst.
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let url = urls.shift(); url !== undefined; url = urls.shift()) results.set(url, await fetchStatus(url));
    }),
  );
  for (const [url, status] of results) {
    if (typeof status === "number" && status < 400) continue;
    const gone = status === 404 || status === 410;
    if (gone) broken++;
    // One report per address, on its first place; the others are named in it.
    const [first, ...rest] = places.get(url)!;
    const also = rest.length ? ` (also ${rest.map((p) => `${p.file}:${p.line}`).join(", ")})` : "";
    report(gone ? "error" : "warning", first.file, first.line, `${url} answered ${status}${also}`);
  }
  console.log(`\n${places.size} external addresses checked`);
}

console.log(broken === 0 ? "No broken links." : `${broken} broken link${broken === 1 ? "" : "s"}.`);
process.exitCode = broken === 0 ? 0 : 1;

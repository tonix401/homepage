import { type Plugin } from "vite";
import { type PALETTES } from "../themes/palettes.ts";
import { findBrokenLinks } from "./linkCheck.ts";
import { execFileSync } from "child_process";
import { readdirSync, readFileSync, existsSync, statSync } from "fs";
import { resolve, extname, relative } from "path";
import {
  type BuiltinPanel,
  type CustomActivity,
  type FileType,
  type MenuItem,
  type TreeNode,
} from "./types.ts";
import {
  KNOWN_PLACEHOLDERS,
  detectUnknownPlaceholders,
  resolveConfigSearchBarText,
  transformHtml,
} from "../utils/pluginHelpers.ts";
import { langHintToFileType } from "../utils/fileTypes.ts";
import { prerenderTree } from "./prerender.ts";

export type { FileNode, FolderNode, MenuItem, TreeNode } from "./types.ts";

export interface CustomActivityConfig {
  name: string;
  iconPath: string;
  title: string;
  text?: string;
  textFile?: string;
  /** Draw one of the app's own panels instead of `text` — e.g. the commits. */
  panel?: BuiltinPanel;
}

export interface OpenFolderPluginOptions {
  folderPath?: string;
  searchBarText?: string;
  rootFolderName?: string;
  websiteTitle?: string;
  faviconPath?: string;
  activities?: CustomActivityConfig[];
  menuItems?: MenuItem[];
  collapsedFolders?: string[];
  /**
   * Folders whose entries are listed last sort prefix first, as the explorer
   * shows their paths, e.g. "blog": the newest post can take the next number
   * and still come out on top. Their subfolders keep the normal order.
   */
  reversedFolders?: string[];
  /**
   * The file every window opens on when it is given none, as the explorer
   * shows its path (no sort prefixes), e.g. "README.md". Where the folder's
   * sort order puts it in the tree is unaffected. Unset, the first file.
   */
  defaultFile?: string;
  /**
   * The colour theme a first visit sees. A theme the visitor picked themselves
   * wins. Unset, the site's own default.
   */
  defaultTheme?: (typeof PALETTES)[number]["id"];
}

const fileTypeToShikiLang: Partial<Record<FileType, string>> = {
  html: "@shikijs/langs/html",
  css: "@shikijs/langs/css",
  js: "@shikijs/langs/javascript",
  ts: "@shikijs/langs/typescript",
  tsx: "@shikijs/langs/typescript",
  jsx: "@shikijs/langs/javascript",
  md: "@shikijs/langs/markdown",
  py: "@shikijs/langs/python",
  json: "@shikijs/langs/json",
  yaml: "@shikijs/langs/yaml",
  rs: "@shikijs/langs/rust",
  go: "@shikijs/langs/go",
  sh: "@shikijs/langs/bash",
  php: "@shikijs/langs/php",
  rb: "@shikijs/langs/ruby",
  c: "@shikijs/langs/c",
  cpp: "@shikijs/langs/cpp",
  java: "@shikijs/langs/java",
  sql: "@shikijs/langs/sql",
  xml: "@shikijs/langs/xml",
  toml: "@shikijs/langs/toml",
  vue: "@shikijs/langs/html",
};

function collectFileTypes(nodes: TreeNode[]): Set<FileType> {
  const types = new Set<FileType>();
  for (const node of nodes) {
    if (node.kind === "file") {
      types.add(node.type);
      if (node.type === "md") {
        for (const lang of collectMdCodeFenceLangs(node.content))
          types.add(lang);
      }
    } else {
      for (const t of collectFileTypes(node.children)) types.add(t);
    }
  }
  return types;
}

function getFileType(fileName: string): FileType {
  return langHintToFileType(extname(fileName).slice(1));
}

export function collectMdCodeFenceLangs(content: string): FileType[] {
  const result: FileType[] = [];
  const seen = new Set<FileType>();
  const fence = /^`{3,}(\w+)/gm;
  let match;
  while ((match = fence.exec(content)) !== null) {
    const type = langHintToFileType(match[1]);
    if (type !== "unsupported" && !seen.has(type)) {
      seen.add(type);
      result.push(type);
    }
  }
  return result;
}

const SORT_PREFIX = /^\d+#/;
const FOLDER_STATE_PREFIX = /^(co|ex)#/;

function stripSortPrefix(name: string): string {
  return name.replace(SORT_PREFIX, "");
}

// A "co#"/"ex#" prefix on the folder itself is more specific than the
// collapsedFolders config, so it wins; without one, explicitOpen is undefined
// and the config decides.
function parseFolderName(name: string): {
  displayName: string;
  explicitOpen?: boolean;
} {
  const withoutOrder = stripSortPrefix(name);
  if (withoutOrder.startsWith("co#")) {
    return { displayName: withoutOrder.slice(3), explicitOpen: false };
  }
  if (withoutOrder.startsWith("ex#")) {
    return { displayName: withoutOrder.slice(3), explicitOpen: true };
  }
  return { displayName: withoutOrder };
}

export function normalizeFolderPath(path: string): string {
  return path.replace(/^\/+|\/+$/g, "");
}

export function collectFolderPaths(
  dirPath: string,
  prefix: string = "",
): string[] {
  const results: string[] = [];
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const { displayName } = parseFolderName(entry.name);
    const path = prefix ? `${prefix}/${displayName}` : displayName;
    results.push(path);
    results.push(...collectFolderPaths(resolve(dirPath, entry.name), path));
  }
  return results;
}

/**
 * Every file path in the folder, spelled the way the explorer shows it — sort
 * prefixes stripped — so it can be compared against a configured `menuItems`
 * file. Contents are not read; this walk is for validation only.
 */
export function collectFilePaths(
  dirPath: string,
  prefix: string = "",
): string[] {
  return collectFileEntries(dirPath, prefix).map((entry) => entry.path);
}

/** Like `collectFilePaths`, with where each file is on disk. */
export function collectFileEntries(
  dirPath: string,
  prefix: string = "",
): { path: string; absPath: string }[] {
  const results: { path: string; absPath: string }[] = [];
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const { displayName } = parseFolderName(entry.name);
      const path = prefix ? `${prefix}/${displayName}` : displayName;
      results.push(...collectFileEntries(resolve(dirPath, entry.name), path));
    } else {
      const displayName = stripSortPrefix(entry.name);
      results.push({
        path: prefix ? `${prefix}/${displayName}` : displayName,
        absPath: resolve(dirPath, entry.name),
      });
    }
  }
  return results;
}

function findExtensionlessFiles(
  dirPath: string,
  relPath: string = "",
): string[] {
  const results: string[] = [];
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const entryRel = relPath ? `${relPath}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results.push(
        ...findExtensionlessFiles(resolve(dirPath, entry.name), entryRel),
      );
    } else {
      const displayName = stripSortPrefix(entry.name);
      if (!displayName.startsWith(".") && extname(displayName) === "") {
        results.push(entryRel);
      }
    }
  }
  return results;
}

function findMalformedPrefixes(
  dirPath: string,
  relPath: string = "",
): string[] {
  const results: string[] = [];
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const entryRel = relPath ? `${relPath}/${entry.name}` : entry.name;
    if (
      /^\w+#/.test(entry.name) &&
      !SORT_PREFIX.test(entry.name) &&
      !FOLDER_STATE_PREFIX.test(entry.name)
    ) {
      results.push(entryRel);
    }
    if (entry.isDirectory()) {
      results.push(
        ...findMalformedPrefixes(resolve(dirPath, entry.name), entryRel),
      );
    }
  }
  return results;
}

function findInvalidFolderStatePrefixOrder(
  dirPath: string,
  relPath: string = "",
): string[] {
  const results: string[] = [];
  let entries;
  try {
    entries = readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const entry of entries) {
    const entryRel = relPath ? `${relPath}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (/^(co|ex)#\d+#/.test(entry.name)) {
        results.push(entryRel);
      }
      results.push(
        ...findInvalidFolderStatePrefixOrder(
          resolve(dirPath, entry.name),
          entryRel,
        ),
      );
    }
  }
  return results;
}

function folderStatePrefixError(invalid: string[]): string {
  return (
    `Folder state prefixes must come after the numeric sort prefix, if present.\n` +
    `  Use "001#co#folder" or "001#ex#folder" (or omit the number).\n` +
    `  Invalid folder names:\n` +
    invalid.map((p) => `  ${p}`).join("\n")
  );
}

/** Where the plugin reads from when `folderPath` is not set. */
export const DEFAULT_FOLDER_PATH = "./src/open_folder";

/** The tree the app receives for these options, for the scripts that inspect it. */
export function readConfiguredTree(options: OpenFolderPluginOptions): TreeNode[] {
  return readTree(resolve(options.folderPath ?? DEFAULT_FOLDER_PATH), folderSettings(options));
}

/** Which folders start collapsed and which list in reverse, by the paths the explorer shows. */
export interface FolderSettings {
  collapsed: ReadonlySet<string>;
  reversed: ReadonlySet<string>;
}

function folderSettings(options: OpenFolderPluginOptions): FolderSettings {
  return {
    collapsed: new Set((options.collapsedFolders ?? []).map(normalizeFolderPath)),
    reversed: new Set((options.reversedFolders ?? []).map(normalizeFolderPath)),
  };
}

/**
 * When each file under `dirPath` was last committed, keyed by its absolute
 * path: one `git log` for the whole folder, newest commit first, so a path's
 * first appearance is its latest change. Empty outside a checkout; CI checks
 * out the full history, so the deployed dates are complete.
 */
export function commitDates(dirPath: string): Map<string, string> {
  const dates = new Map<string, string>();
  let log: string;
  try {
    log = execFileSync("git", ["-c", "core.quotePath=false", "log", "--format=%x00%cI", "--name-only", "--relative"], {
      cwd: dirPath,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return dates;
  }
  for (const record of log.split("\0")) {
    const [date, ...paths] = record.split("\n").filter(Boolean);
    for (const path of paths) {
      const abs = resolve(dirPath, path);
      if (!dates.has(abs)) dates.set(abs, date);
    }
  }
  return dates;
}

export function readTree(
  dirPath: string,
  folders: FolderSettings,
  prefix: string = "",
  dates: ReadonlyMap<string, string> = commitDates(dirPath),
): TreeNode[] {
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    if (folders.reversed.has(prefix)) entries.reverse();
    const nodes: TreeNode[] = [];

    for (const entry of entries) {
      const fullPath = resolve(dirPath, entry.name);

      if (entry.isDirectory()) {
        const { displayName: folderName, explicitOpen } = parseFolderName(
          entry.name,
        );
        const folderPath = prefix ? `${prefix}/${folderName}` : folderName;
        nodes.push({
          kind: "folder",
          name: folderName,
          defaultOpen: explicitOpen ?? !folders.collapsed.has(folderPath),
          children: readTree(fullPath, folders, folderPath, dates),
        });
      } else {
        const displayName = stripSortPrefix(entry.name);
        const entryPath = prefix ? `${prefix}/${displayName}` : displayName;
        const type = getFileType(entry.name);
        nodes.push({
          kind: "file",
          name: displayName,
          path: entryPath,
          type,
          content: readFileSync(fullPath, "utf-8"),
          modified: dates.get(fullPath) ?? statSync(fullPath).mtime.toISOString(),
        });
      }
    }

    return nodes;
  } catch (error) {
    console.error(
      `Error reading ${dirPath}:`,
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

function resolveActivityText(
  activity: CustomActivityConfig,
  root: string,
): CustomActivity {
  const text =
    activity.textFile !== undefined
      ? readFileSync(resolve(root, activity.textFile), "utf-8")
      : (activity.text ?? "");
  return {
    name: activity.name,
    iconPath: activity.iconPath,
    title: activity.title,
    text,
    ...(activity.panel !== undefined && { panel: activity.panel }),
  };
}

/** The plugin's options with its defaults filled in. */
function withDefaults(options: OpenFolderPluginOptions) {
  return {
    ...options,
    folderPath: options.folderPath ?? DEFAULT_FOLDER_PATH,
    searchBarText: options.searchBarText ?? "Search files by name (⌘P)",
    rootFolderName: options.rootFolderName ?? "WEBSITE",
    activities: options.activities ?? [],
    menuItems: options.menuItems ?? [],
  };
}

/** One finding of `checkOptions`. */
export type OptionProblem =
  | { level: "warning"; message: string }
  | { level: "error"; message: string | Error };

const warning = (message: string): OptionProblem => ({ level: "warning", message });
const error = (message: string | Error): OptionProblem => ({ level: "error", message });

/**
 * What is wrong with the options and the open folder, in the order the build
 * reports it. An error fails the build, so the checks stop at the first one
 * (`return yield`): the later ones may assume what it found missing.
 */
export function* checkOptions(options: OpenFolderPluginOptions): Generator<OptionProblem, void> {
  const { folderPath, searchBarText, rootFolderName, faviconPath, activities, menuItems, defaultFile } =
    withDefaults(options);
  const folders = folderSettings(options);

  const absFolder = resolve(folderPath);

  if (!existsSync(absFolder)) {
    return yield error(
      `folderPath "${folderPath}" does not exist.\n` +
        `  This path resolves to: ${absFolder}\n` +
        `  Fix: Create that directory, or update folderPath in vite.config.ts to point at an existing folder.`,
    );
  } else if (!statSync(absFolder).isDirectory()) {
    return yield error(
      `folderPath "${folderPath}" points to a file, not a folder.\n` +
        `  This path resolves to: ${absFolder}\n` +
        `  Fix: Update folderPath in vite.config.ts to point at a directory, not a file.`,
    );
  }

  if (rootFolderName.trim() === "") {
    yield warning(
      `rootFolderName is an empty string.\n` +
        `  The explorer sidebar will show the root folder with no label.\n` +
        `  Fix: Set it to a non-empty string, e.g. rootFolderName: "MY PROJECT".\n` +
        `  Or remove the option entirely — it defaults to "WEBSITE".`,
    );
  }

  if (searchBarText.trim() === "") {
    yield warning(
      `searchBarText is an empty string.\n` +
        `  The search bar will appear with no placeholder text.\n` +
        `  Fix: Set it to a non-empty string, e.g. searchBarText: "Search files (⌘P)".\n` +
        `  Or remove the option entirely — it defaults to "Search files by name (⌘P)".`,
    );
  }

  const unknownPlaceholders = detectUnknownPlaceholders(searchBarText);
  if (unknownPlaceholders.length > 0) {
    yield warning(
      `searchBarText contains unknown placeholder(s): ${unknownPlaceholders.join(", ")}\n` +
        `  These will appear as-is in the search bar instead of being replaced.\n` +
        `  Fix: Use only known placeholders: ${KNOWN_PLACEHOLDERS.join(", ")}`,
    );
  }

  if (
    faviconPath !== undefined &&
    !faviconPath.startsWith("/") &&
    !/^https?:\/\//.test(faviconPath)
  ) {
    yield warning(
      `faviconPath "${faviconPath}" is a relative path, which may not resolve correctly in the browser.\n` +
        `  Fix: Use a root-relative path starting with "/", e.g. "/favicon.svg".\n` +
        `  Or use a full URL starting with "https://".`,
    );
  }

  for (const activity of activities) {
    const label = activity.name.trim() || "(unnamed activity)";

    if (activity.name.trim() === "") {
      yield warning(
        `An activity has an empty "name".\n` +
          `  The tooltip and accessibility label will be blank.\n` +
          `  Fix: Set "name" to a non-empty string, e.g. name: "Search".`,
      );
    }

    if (activity.iconPath.trim() === "") {
      yield warning(
        `Activity "${label}" has an empty "iconPath".\n` +
          `  No icon will be shown in the activity bar.\n` +
          `  Fix: Set "iconPath" to a codicon name (e.g. "search") or an image path.`,
      );
    }

    if (activity.title.trim() === "") {
      yield warning(
        `Activity "${label}" has an empty "title".\n` +
          `  The panel header will be blank.\n` +
          `  Fix: Set "title" to a non-empty string, e.g. title: "SEARCH".`,
      );
    }

    if (
      activity.panel !== undefined &&
      (activity.text !== undefined || activity.textFile !== undefined)
    ) {
      yield warning(
        `Activity "${label}" specifies "panel" and also "text" or "textFile".\n` +
          `  The built-in panel is drawn and the text is ignored. Remove one of them.`,
      );
    }

    if (
      activity.panel === undefined &&
      activity.text === undefined &&
      activity.textFile === undefined
    ) {
      yield warning(
        `Activity "${label}" specifies neither "text" nor "textFile".\n` +
          `  The panel body will be empty.\n` +
          `  Fix: Add "text" with an inline Markdown string, or "textFile" with a path to a .md file.`,
      );
    }

    if (activity.text !== undefined && activity.textFile !== undefined) {
      yield warning(
        `Activity "${label}" specifies both "text" and "textFile".\n` +
          `  "textFile" will take precedence. Remove one of them.`,
      );
    }

    if (activity.textFile !== undefined) {
      const absTextFile = resolve(activity.textFile);
      if (!existsSync(absTextFile)) {
        return yield error(
          `Activity "${label}" textFile "${activity.textFile}" does not exist.\n` +
            `  This path resolves to: ${absTextFile}\n` +
            `  Fix: Create the file or correct the path.`,
        );
      }
    }
  }

  const fileEntries = collectFileEntries(absFolder);
  const treeFiles = new Set(fileEntries.map((entry) => entry.path));

  for (const item of menuItems) {
    const itemLabel = item.label.trim() || "(unnamed menu item)";

    if (item.label.trim() === "") {
      yield warning(
        `A menu item has an empty "label".\n` +
          `  It will appear as a blank gap in the menu bar.\n` +
          `  Fix: Set "label" to a non-empty string, e.g. label: "Home".`,
      );
    }

    if (item.file !== undefined && item.url !== undefined) {
      yield warning(
        `Menu item "${itemLabel}" sets both "file" and "url".\n` +
          `  "url" will take precedence. Remove one of them.`,
      );
    }

    if (item.file === undefined && item.url === undefined) {
      yield warning(
        `Menu item "${itemLabel}" sets neither "file" nor "url".\n` +
          `  It will render as plain text instead of something to click.\n` +
          `  Fix: Add "file" with a path in the open folder, "file: null" for` +
          ` the default page, or "url" for a link off the site.`,
      );
    }

    if (
      item.file !== undefined &&
      item.file !== null &&
      !treeFiles.has(item.file)
    ) {
      return yield error(
        `Menu item "${itemLabel}" points at "${item.file}", which is not in the open folder.\n` +
          `  The editor would fall back to the default file and the browser would show its not-found page.\n` +
          `  Fix: Use the path as the explorer shows it (no sort prefixes), e.g. "legal/imprint.html".`,
      );
    }
  }

  if (defaultFile !== undefined && !treeFiles.has(defaultFile)) {
    return yield error(
      `defaultFile "${defaultFile}" is not in the open folder.\n` +
        `  Windows with no file set will open on the first file instead.\n` +
        `  Fix: Use the path as the explorer shows it (no sort prefixes), e.g. "README.md".`,
    );
  }

  for (const [option, paths] of [
    ["collapsedFolders", folders.collapsed],
    ["reversedFolders", folders.reversed],
  ] as const) {
    if (paths.size === 0) continue;
    const existing = new Set(collectFolderPaths(absFolder));
    const unknown = [...paths].filter((p) => !existing.has(p));
    if (unknown.length > 0) {
      return yield error(
        `${option} lists folder(s) that do not exist:\n` +
          unknown.map((p) => `  ${p}`).join("\n") +
          "\n" +
          `  These entries have no effect.\n` +
          `  Fix: Use the path as the explorer shows it, without sort or state prefixes, e.g. "work experience" or "projects/demos".`,
      );
    }
  }

  const brokenLinks = findBrokenLinks(
    fileEntries.map(({ path, absPath }) => ({
      path,
      content: path.endsWith(".md") || path.endsWith(".html") ? readFileSync(absPath, "utf-8") : "",
    })),
    treeFiles,
  );
  if (brokenLinks.length > 0) {
    const diskPath = new Map(fileEntries.map((e) => [e.path, relative(process.cwd(), e.absPath)]));
    const failure = new Error(`${brokenLinks.length} broken link${brokenLinks.length === 1 ? "" : "s"} in the open folder`);
    // The details as the stack, which is what the dev server prints: they stay
    // readable, and each `at file:line` is a clickable location in a terminal.
    failure.stack =
      `${failure.name}: ${failure.message}\n\n` +
      brokenLinks
        .map((l) => `The link on line ${l.line} of ${diskPath.get(l.from)} points to a file that does not exist: ${l.href}`)
        .join("\n") +
      "\n\n" +
      `Fix:\n` +
      ` - Make sure the link is correct\n` +
      ` - Paths are relative to the file the link is in ("../" goes up a folder)\n` +
      ` - Leave out the sort prefixes ("projects/Homelab.md", not "10#projects/Homelab.md").\n\n`
    return yield error(failure);
  }

  const extensionless = findExtensionlessFiles(absFolder);
  if (extensionless.length > 0) {
    yield warning(
      `The following files have no extension and will be shown as plain text without syntax highlighting:\n` +
        extensionless.map((p) => `  ${p}`).join("\n") +
        "\n" +
        `  Fix: Add an extension that matches the file's content, e.g. rename "LICENCE" to "LICENCE.md".`,
    );
  }

  const malformed = findMalformedPrefixes(absFolder);
  if (malformed.length > 0) {
    yield warning(
      `The following files/folders have a malformed sort prefix (expected digits only before "#"):\n` +
        malformed.map((p) => `  ${p}`).join("\n") +
        "\n" +
        `  Fix: Use only digits before "#", e.g. rename "0a2#file.md" to "002#file.md".`,
    );
  }

  const invalidFolderState = findInvalidFolderStatePrefixOrder(absFolder);
  if (invalidFolderState.length > 0) {
    return yield error(folderStatePrefixError(invalidFolderState));
  }
}

export function openFolderPlugin(
  options: OpenFolderPluginOptions = {},
): Plugin {
  const {
    folderPath,
    searchBarText,
    rootFolderName,
    websiteTitle,
    faviconPath,
    activities,
    menuItems,
    defaultFile,
    defaultTheme,
  } = withDefaults(options);

  const folders = folderSettings(options);

  const filesModuleId = "virtual:open-folder-files";
  const langsModuleId = "virtual:open-folder-langs";
  const configModuleId = "virtual:open-folder-config";
  const resolvedFilesId = "\0" + filesModuleId;
  const resolvedLangsId = "\0" + langsModuleId;
  const resolvedConfigId = "\0" + configModuleId;

  // Read once and kept until the watcher sees the folder change: the files
  // and langs modules and the prerendered page all come from the same read,
  // each of which walks the folder and runs `git log`.
  let cachedTree: TreeNode[] | undefined;
  const currentTree = () => (cachedTree ??= readTree(resolve(folderPath), folders));

  return {
    name: "vite-plugin-open-folder",

    buildStart() {
      cachedTree = undefined;
      for (const problem of checkOptions(options)) {
        if (problem.level === "error") this.error(problem.message);
        this.warn(problem.message);
      }
    },

    resolveId(id) {
      if (id === filesModuleId) return resolvedFilesId;
      if (id === langsModuleId) return resolvedLangsId;
      if (id === configModuleId) return resolvedConfigId;
    },

    // Only the three virtual modules are ours; the filter keeps the folder
    // scan from running for every other module in the build.
    load: {
      filter: { id: /^\0virtual:open-folder-(files|langs|config)$/ },
      handler(id) {
        // buildStart checked this once; in the dev server a folder renamed
        // since then reaches only this.
        const invalidFolderState = findInvalidFolderStatePrefixOrder(resolve(folderPath));
        if (invalidFolderState.length > 0) {
          throw new Error(folderStatePrefixError(invalidFolderState));
        }

        if (id === resolvedFilesId) {
          return `export default ${JSON.stringify(currentTree())};`;
        }

        if (id === resolvedLangsId) {
          const types = collectFileTypes(currentTree());
          const pkgs = [...new Set(
            [...types]
              .map((t) => fileTypeToShikiLang[t])
              .filter((p): p is string => p !== undefined),
          )];
          const imports = pkgs
            .map((pkg) => `  import(${JSON.stringify(pkg)})`)
            .join(",\n");
          return `export default [\n${imports}\n];`;
        }

        if (id === resolvedConfigId) {
          const resolvedSearchBarText = resolveConfigSearchBarText(
            searchBarText,
            rootFolderName,
            websiteTitle,
          );
          return [
            `export const searchBarText = ${JSON.stringify(resolvedSearchBarText)};`,
            `export const rootFolderName = ${JSON.stringify(rootFolderName)};`,
            `export const activities = ${JSON.stringify(activities.map((a) => resolveActivityText(a, process.cwd())))};`,
            `export const menuItems = ${JSON.stringify(menuItems)};`,
            `export const defaultFile = ${JSON.stringify(defaultFile ?? null)};`,
            `export const defaultTheme = ${JSON.stringify(defaultTheme ?? null)};`,
          ].join("\n");
        }
      },
    },

    configureServer(server) {
      const absFolder = resolve(folderPath);
      const absTextFiles = activities
        .filter((a) => a.textFile !== undefined)
        .map((a) => resolve(a.textFile!));

      server.watcher.add(absFolder);
      for (const f of absTextFiles) server.watcher.add(f);

      server.watcher.on("all", (_event, changedPath) => {
        const inFolder = changedPath.startsWith(absFolder);
        const isTextFile = absTextFiles.includes(changedPath);
        if (!inFolder && !isTextFile) return;
        if (inFolder) cachedTree = undefined;

        const ids = inFolder
          ? [resolvedFilesId, resolvedLangsId, resolvedConfigId]
          : [resolvedConfigId];

        for (const id of ids) {
          const mod = server.moduleGraph.getModuleById(id);
          if (mod) server.moduleGraph.invalidateModule(mod);
        }

        server.ws.send({ type: "full-reload" });
      });
    },

    transformIndexHtml(html) {
      const content = prerenderTree(currentTree(), websiteTitle ?? rootFolderName);
      return transformHtml(html, websiteTitle, faviconPath).replace(
        '<div id="root"></div>',
        `<div id="root">${content}</div>`,
      );
    },
  };
}

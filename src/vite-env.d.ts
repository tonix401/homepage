/// <reference types="vite/client" />

declare module "virtual:open-folder-files" {
  import { type TreeNode } from "./services/types";
  const tree: TreeNode[];
  export default tree;
}

declare module "virtual:open-folder-langs" {
  import type { LanguageInput } from "@shikijs/types";
  const langs: LanguageInput[];
  export default langs;
}

declare module "virtual:git-log" {
  import { type Commit } from "./services/gitLog";
  /** Every commit, newest first. */
  export const commits: Commit[];
  /** The checked-out branch, or null on a detached HEAD. */
  export const branch: string | null;
  /** The repository on GitHub, from the `origin` remote, or null. */
  export const repoUrl: string | null;
}

declare module "virtual:public-folder" {
  import { type PublicEntry } from "./services/publicFolder";
  /** What is in `public/`: folders first, then files. */
  export const entries: PublicEntry[];
}

declare module "virtual:media-sizes" {
  import { type Size } from "./utils/mediaSize";
  /** Every picture and video in `public/` whose size the build could read, by URL. */
  export const sizes: Record<string, Size>;
}

declare module "virtual:open-folder-config" {
  import { type CustomActivity, type MenuItem } from "./services/types";
  export const searchBarText: string;
  export const rootFolderName: string;
  export const activities: CustomActivity[];
  export const menuItems: MenuItem[];
  /** The path windows open on when given none, or null for the first file. */
  export const defaultFile: string | null;
  /** The theme a first visit sees, or null for the site default; validated by `resolveDefaultTheme`. */
  export const defaultTheme: string | null;
}

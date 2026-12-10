import { type OpenFolderPluginOptions } from "./src/services/FilesConverterService.ts";
import { type RssOptions } from "./src/services/rss.ts";
import { type SeoOptions } from "./src/services/seo.ts";

export const configuration: OpenFolderPluginOptions = {
  folderPath: "./open_folder",
  rootFolderName: "TOM WEISE",
  searchBarText: "$website_title - $open_file",
  websiteTitle: "Tom Weise",
  faviconPath: "/general/blue_dot.svg",
  collapsedFolders: ["documentation"],
  reversedFolders: ["blog", "projects"], // newest first: a new entry takes the next number
  defaultFile: "README.md", // Opens first
  defaultTheme: "teal", // what a first visit sees; the editor completes the theme ids
  menuItems: [
    { label: "Github", url: "https://github.com/tonix401" },
    { label: "Projects", file: "projects/Arch Desktop.md" },
    { label: "Imprint", file: "legal/imprint.html" },
    { label: "Privacy Policy", file: "legal/privacy.html" },
  ],
  activities: [
    {
      name: "Search", // The tooltip text for the activity button
      iconPath: "search", // The icon for the activity button (can be a codicon name or a file path)
      title: "SEARCH", // The title displayed in the panel header when this activity is active
      panel: "search", // Searches every file's contents, like VSCode's Search view
    },
    {
      name: "Source Control",
      iconPath: "source-control",
      title: "SOURCE CONTROL",
      panel: "source-control", // The site's own latest commits, read from git at build time
    },
    {
      name: "Run and Debug",
      iconPath: "debug-alt",
      title: "RUN AND DEBUG",
      panel: "run-and-debug", // Starts Eruda, a DevTools drawn inside the page
    },
    {
      name: "Public",
      iconPath: "folder",
      title: "PUBLIC",
      panel: "public-folder", // What is in public/, each file linking to where the site serves it
    },
    {
      name: "Extensions",
      iconPath: "extensions",
      title: "EXTENSIONS",
      textFile: "./activities/extensions.md",
    },
  ],
};

/** What search engines and link previews are told; see src/services/seo.ts. */
export const seo: SeoOptions = {
  title: "Tom Weise",
  pageTitle: "Tom Weise – Web Developer & Informatics Student Portfolio",
  description:
    "Tom Weise, web developer and informatics student at DHBW Lörrach. Explore my projects in a NixOS desktop in your browser.",
  themeColor: "#081011",
  touchIcon: "apple-touch-icon.png",
  image: "og-image.png",
  imageAlt: "A kitty terminal on the site's NixOS desktop, showing fastfetch-style system info",
  locale: "en_US",
  contentDir: "./open_folder",
  person: {
    name: "Tom Weise",
    jobTitle: "Web Developer",
    worksFor: { "@type": "Organization", name: "eschbach GmbH", url: "https://www.eschbach.com/" },
    affiliation: { "@type": "CollegeOrUniversity", name: "DHBW Lörrach", url: "https://dhbw-loerrach.de/" },
    knowsAbout: ["TypeScript", "React", "Vite", "C#", "Entity Framework", "Docker", "NixOS", "Arch Linux"],
    knowsLanguage: ["de", "en", "ja", "zh"],
    sameAs: ["https://github.com/tonix401"],
  },
};

/** The blog's feed; see src/services/rss.ts. */
export const rss: RssOptions = {
  title: "Tom Weise",
  description: "Posts from Tom Weise's site.",
  folder: "blog",
};

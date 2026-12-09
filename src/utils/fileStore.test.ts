import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type FileNode, type TreeNode } from "../services/types";
import { MAX_FILE_BYTES, MAX_TAB_BYTES } from "./fileFilter";
import { findEntry } from "./fileManager";

// The site as the build read it: one file of root's at the top, one folder of root's.
vi.mock("virtual:open-folder-files", () => ({
  default: [
    { kind: "file", name: "README.md", path: "README.md", type: "md", content: "# Home" },
    {
      kind: "folder",
      name: "projects",
      children: [{ kind: "file", name: "Homelab.md", path: "projects/Homelab.md", type: "md", content: "lab" }],
    },
  ] satisfies TreeNode[],
}));

type Store = typeof import("./fileStore");

const text = (s: string) => new TextEncoder().encode(s);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

/** The `sessionStorage` one tab keeps its id in. */
function tabStorage(): Pick<Storage, "getItem" | "setItem"> {
  const map = new Map<string, string>();
  return { getItem: (key) => map.get(key) ?? null, setItem: (key, value) => void map.set(key, value) };
}

/** A fresh copy of the module, as a page load gets: in a tab with this storage. */
async function load(storage = tabStorage()): Promise<Store> {
  vi.stubGlobal("window", { sessionStorage: storage });
  vi.resetModules();
  return import("./fileStore");
}

const node = (store: Store, path: string) => findEntry(store.getTree(), path)?.node;

/** Every path IndexedDB holds for any tab, once the writes so far have landed. */
async function storedPaths(): Promise<string[]> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("homepage-files", 1);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const files = await new Promise<{ path: string }[]>((resolve) => {
    const req = db.transaction("files").objectStore("files").getAll();
    req.onsuccess = () => resolve(req.result);
  });
  db.close();
  return files.map((f) => f.path).sort();
}

let store: Store;

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("IDBKeyRange", IDBKeyRange);
  store = await load();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the tree", () => {
  it("starts as the site was built", () => {
    expect(store.getTree().map((n) => n.name)).toEqual(["README.md", "projects"]);
  });

  it("is a new array after a change, and tells each subscriber until it leaves", () => {
    const before = store.getTree();
    const listener = vi.fn();
    const leave = store.subscribe(listener);
    store.addFile("notes.txt", text("hi"));
    expect(store.getTree()).not.toBe(before);
    expect(listener).toHaveBeenCalledTimes(1);
    leave();
    store.addFile("more.txt", text("hi"));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("addFile", () => {
  it("adds text where its path says, marked as the visitor's", () => {
    const result = store.addFile("projects/notes.md", text("# Notes"));
    expect(result).toMatchObject({ file: { path: "projects/notes.md", type: "md", content: "# Notes", added: true, size: 7 } });
    expect(node(store, "projects/notes.md")).toMatchObject({ added: true, content: "# Notes" });
  });

  it("shows an image from a blob URL of its bytes", () => {
    const result = store.addFile("cat.png", PNG) as { file: FileNode };
    expect(result.file).toMatchObject({ type: "image", content: "" });
    expect(result.file.src).toMatch(/^blob:/);
  });

  it("refuses a missing folder, root's file, a folder and a web page", () => {
    expect(store.addFile("nowhere/a.txt", text("x"))).toEqual({ error: "No such file or directory" });
    expect(store.addFile("README.md", text("x"))).toEqual({ error: "Permission denied" });
    expect(store.addFile("projects", text("x"))).toEqual({ error: "Is a directory" });
    expect(store.addFile("page.html", text("x"))).toMatchObject({ error: expect.stringMatching(/Web pages/) });
    expect(store.getTree().map((n) => n.name)).toEqual(["README.md", "projects"]);
  });

  it("replaces a file the visitor added, and frees the old image's blob URL", () => {
    const revoke = vi.spyOn(URL, "revokeObjectURL");
    const first = store.addFile("cat.png", PNG) as { file: FileNode };
    store.addFile("cat.png", text("now text"));
    expect(revoke).toHaveBeenCalledWith(first.file.src);
    expect(node(store, "cat.png")).toMatchObject({ type: "unsupported", content: "now text" });
  });

  it("holds 50 MB per tab, counting a replaced file only once", () => {
    const tenMb = new Uint8Array(MAX_FILE_BYTES).fill(0x61);
    for (let i = 0; i < MAX_TAB_BYTES / MAX_FILE_BYTES; i++) {
      expect(store.addFile(`f${i}.txt`, tenMb)).toHaveProperty("file");
    }
    expect(store.addFile("one-more.txt", text("x"))).toEqual({ error: "No space left on device (50 MB per tab)" });
    expect(store.addFile("f0.txt", tenMb)).toHaveProperty("file");
  });
});

describe("addLink", () => {
  it("adds an image that loads from its own server", () => {
    const result = store.addLink("projects/remote.png", "https://example.com/a.png");
    expect(result).toMatchObject({ file: { type: "image", src: "https://example.com/a.png", added: true } });
    expect(store.addLink("README.md", "https://example.com/a.png")).toEqual({ error: "Permission denied" });
  });
});

describe("makeFolder", () => {
  it("makes every missing folder on the way, as mkdir -p does", () => {
    expect(store.makeFolder("projects/a/b")).toBeNull();
    expect(node(store, "projects/a")).toMatchObject({ kind: "folder", added: true });
    expect(node(store, "projects/a/b")).toMatchObject({ kind: "folder", added: true });
  });

  it("refuses a path that is taken, or that runs through a file", () => {
    expect(store.makeFolder("projects")).toBe("File exists");
    expect(store.makeFolder("README.md")).toBe("File exists");
    expect(store.makeFolder("README.md/inside")).toBe("Not a directory");
    expect(store.makeFolder("")).toBe("File exists");
  });
});

describe("removeEntry", () => {
  it("removes an added folder with everything in it", () => {
    store.makeFolder("tmp/deep");
    store.addFile("tmp/deep/a.txt", text("a"));
    expect(store.removeEntry("tmp")).toBeNull();
    expect(node(store, "tmp")).toBeUndefined();
    expect(store.addFile("tmp/deep/a.txt", text("a"))).toEqual({ error: "No such file or directory" });
  });

  it("answers as Linux does for home, root's entries and nothing", () => {
    expect(store.removeEntry("")).toBe("Permission denied");
    expect(store.removeEntry("README.md")).toBe("Operation not permitted");
    expect(store.removeEntry("projects")).toBe("Operation not permitted");
    expect(store.removeEntry("missing")).toBe("No such file or directory");
  });

  it("does not take a sibling that only starts with the same name", () => {
    store.addFile("a.txt", text("a"));
    store.addFile("a.txt.bak", text("b"));
    store.removeEntry("a.txt");
    expect(node(store, "a.txt.bak")).toMatchObject({ content: "b" });
  });
});

describe("copyEntry", () => {
  it("copies one of the site's files as the visitor's text", () => {
    expect(store.copyEntry("README.md", "copy.md")).toBeNull();
    expect(node(store, "copy.md")).toMatchObject({ added: true, content: "# Home", size: 6 });
    expect(node(store, "README.md")).not.toHaveProperty("added");
  });

  it("copies a folder with everything in it, and an added image with its bytes", () => {
    store.addFile("cat.png", PNG);
    expect(store.copyEntry("projects", "backup")).toBeNull();
    expect(node(store, "backup/Homelab.md")).toMatchObject({ added: true, content: "lab" });
    expect(store.copyEntry("cat.png", "backup/cat.png")).toBeNull();
    expect((node(store, "backup/cat.png") as FileNode).src).toMatch(/^blob:/);
  });

  it("needs the source, and a free place for a folder", () => {
    expect(store.copyEntry("missing", "x")).toBe("No such file or directory");
    expect(store.copyEntry("projects", "README.md")).toBe("File exists");
    expect(store.copyEntry("projects", "no/where")).toBe("No such file or directory");
    expect(store.copyEntry("README.md", "projects/Homelab.md")).toBe("Permission denied");
  });

  it("counts the copy against the tab's 50 MB", () => {
    const tenMb = new Uint8Array(MAX_FILE_BYTES).fill(0x61);
    for (let i = 0; i < MAX_TAB_BYTES / MAX_FILE_BYTES; i++) store.addFile(`f${i}.txt`, tenMb);
    expect(store.copyEntry("f0.txt", "f9.txt")).toBe("No space left on device (50 MB per tab)");
  });
});

describe("moveEntry", () => {
  it("renames an added file", () => {
    store.addFile("a.txt", text("a"));
    expect(store.moveEntry("a.txt", "projects/b.txt")).toBeNull();
    expect(node(store, "a.txt")).toBeUndefined();
    expect(node(store, "projects/b.txt")).toMatchObject({ content: "a" });
  });

  it("moves an added folder with everything in it", () => {
    store.makeFolder("tmp/deep");
    store.addFile("tmp/deep/a.txt", text("a"));
    expect(store.moveEntry("tmp", "projects/tmp")).toBeNull();
    expect(node(store, "projects/tmp/deep/a.txt")).toMatchObject({ content: "a" });
    expect(node(store, "tmp")).toBeUndefined();
  });

  it("leaves root's entries where they are, and refuses to write over them", () => {
    store.addFile("a.txt", text("a"));
    expect(store.moveEntry("README.md", "b.md")).toBe("Operation not permitted");
    expect(store.moveEntry("a.txt", "README.md")).toBe("Operation not permitted");
    expect(store.moveEntry("missing", "b.md")).toBe("No such file or directory");
  });
});

describe("persistence", () => {
  it("brings a tab's files back after a reload", async () => {
    const tab = tabStorage();
    store = await load(tab);
    store.makeFolder("tmp");
    store.addFile("tmp/a.txt", text("kept"));
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["tmp", "tmp/a.txt"]));

    const reloaded = await load(tab);
    expect(node(reloaded, "tmp/a.txt")).toBeUndefined();
    await reloaded.loadAddedFiles();
    expect(node(reloaded, "tmp/a.txt")).toMatchObject({ content: "kept", added: true });
  });

  it("forgets what was removed or moved", async () => {
    const tab = tabStorage();
    store = await load(tab);
    store.addFile("a.txt", text("a"));
    store.addFile("b.txt", text("b"));
    store.removeEntry("a.txt");
    store.moveEntry("b.txt", "c.txt");
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["c.txt"]));
  });

  it("does not show one tab's files in another", async () => {
    store.addFile("mine.txt", text("a"));
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["mine.txt"]));
    const other = await load(tabStorage());
    await other.loadAddedFiles();
    expect(node(other, "mine.txt")).toBeUndefined();
  });

  it("lets a file the site has since been built with win over an added one", async () => {
    const tab = tabStorage();
    store = await load(tab);
    store.addFile("projects/Homelab.md", text("x")); // refused: root's
    store.addFile("projects/new.md", text("mine"));
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["projects/new.md"]));
    const reloaded = await load(tab);
    await reloaded.loadAddedFiles();
    expect(node(reloaded, "projects/Homelab.md")).toMatchObject({ content: "lab" });
    expect(node(reloaded, "projects/new.md")).toMatchObject({ content: "mine" });
  });

  it("prunes the files of a tab not seen for a week, and keeps a recent one's", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    store = await load(tabStorage());
    store.addFile("old.txt", text("a"));
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["old.txt"]));

    vi.setSystemTime(Date.now() + 6 * 24 * 60 * 60 * 1000);
    const recent = await load(tabStorage());
    recent.addFile("recent.txt", text("b"));
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["old.txt", "recent.txt"]));

    vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const later = await load(tabStorage());
    await later.loadAddedFiles();
    await vi.waitFor(async () => expect(await storedPaths()).toEqual(["recent.txt"]));
  });

  it("keeps working, in memory only, without IndexedDB or sessionStorage", async () => {
    vi.stubGlobal("indexedDB", undefined);
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: () => {
          throw new Error("blocked");
        },
      },
    });
    vi.resetModules();
    const bare: Store = await import("./fileStore");
    await expect(bare.loadAddedFiles()).resolves.toBeUndefined();
    expect(bare.addFile("a.txt", text("a"))).toHaveProperty("file");
  });
});

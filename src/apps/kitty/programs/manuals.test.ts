import { describe, expect, it, vi } from "vitest";

// The registry imports the build's virtual modules, which only Vite resolves.
vi.mock("virtual:git-log", () => ({ branch: "main", commits: [] }));
vi.mock("virtual:open-folder-files", () => ({ default: [] }));
vi.mock("virtual:open-folder-config", () => ({ defaultFile: null }));

const { PROGRAMS } = await import(".");
const { MANUALS } = await import("./manuals");

describe("manuals", () => {
  it("has a page for every command, and none for a command that is gone", () => {
    expect(Object.keys(MANUALS).sort()).toEqual(PROGRAMS.map((p) => p.name).sort());
  });
});

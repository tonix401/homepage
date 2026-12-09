import { describe, it, expect } from "vitest";
import { webStorage } from "./storage";

describe("webStorage", () => {
  it("is null where there is no window to reach it through", () => {
    expect(webStorage("localStorage")).toBeNull();
    expect(webStorage("sessionStorage")).toBeNull();
  });
});

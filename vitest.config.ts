import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // A Stryker run that fails leaves a copy of the repo here.
    exclude: [...configDefaults.exclude, ".stryker-tmp/**"],
  },
});

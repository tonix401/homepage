import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // A Stryker run that fails leaves a copy of the repo here.
    exclude: [...configDefaults.exclude, ".stryker-tmp/**"],
    // `npm run coverage`: the summary in the terminal, every file in coverage/index.html.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
      exclude: ["**/*.test.ts", "**/*.d.ts", "src/themes/palettes.ts"],
      reporter: ["text-summary", "html"],
    },
  },
});

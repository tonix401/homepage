import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // The browser smoke test takes ~15 s, so it runs on its own: `npm run test:smoke`.
    exclude: [...configDefaults.exclude, ".stryker-tmp/**", "scripts/smoke.test.ts"],
    // `npm run coverage`: the summary in the terminal, every file in coverage/index.html.
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
      exclude: ["**/*.test.ts", "**/*.d.ts", "src/themes/palettes.ts"],
      reporter: ["text-summary", "html"],
    },
  },
});

import { configDefaults, defineConfig } from "vitest/config";

/**
 * The suite as Stryker runs it for every mutant. The SEO integration test
 * builds the site with Vite's own copy of the modules, which Stryker's
 * instrumented ones never reach, so it would only cost time and kill nothing.
 * The browser smoke test is left out of `npm test` already, and for the same reason.
 */
export default defineConfig({
  test: {
    environment: "node",
    exclude: [...configDefaults.exclude, "src/services/seo.integration.test.ts", "scripts/smoke.test.ts"],
  },
});

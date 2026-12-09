import { defineConfig } from "vitest/config";

/** `npm run test:smoke`: only the browser smoke test, which `npm test` leaves out. */
export default defineConfig({
  test: {
    environment: "node",
    include: ["scripts/smoke.test.ts"],
  },
});

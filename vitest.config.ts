import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/stores/user.ts"],
      reporter: ["text", "json"],
      reportsDirectory: "coverage/unit",
    },
  },
});

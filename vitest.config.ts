import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: [
        "src/domain/**/*.ts",
        "src/simulation/**/*.ts",
        "src/intelligence/**/*.ts",
        "src/ai/**/*.ts",
        "src/app/api/**/*.ts",
      ],
      exclude: [
        "src/domain/**/index.ts",
        "src/simulation/**/index.ts",
        "src/intelligence/**/index.ts",
        "src/ai/**/index.ts",
        "src/app/api/_lib/index.ts",
        "**/*.d.ts",
      ],
      thresholds: {
        lines: 90,
        statements: 90,
        functions: 90,
        branches: 85,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

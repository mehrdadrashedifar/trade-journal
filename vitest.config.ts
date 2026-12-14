import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/lib/**/*.ts"],
      exclude: [
        "src/lib/utils.ts",
        "src/lib/nav.ts",
        "src/lib/generated/**",
        // Query layer needs the Next.js runtime and a live database.
        "src/lib/queries/**",
      ],
    },
  },
});
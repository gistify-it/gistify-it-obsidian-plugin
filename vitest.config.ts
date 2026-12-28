import { defineConfig } from "vitest/config";

export default defineConfig({
  // The real package is types only, so tests get a small stand-in.
  resolve: { alias: { obsidian: "/test/obsidian.ts" } },
});

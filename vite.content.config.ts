import { resolve } from "node:path";
import { defineConfig } from "vite";

// Second build pass: the content script as a single IIFE file (MV3 content
// scripts cannot be ES modules). Runs after the main build with emptyOutDir off.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: {
      entry: resolve(__dirname, "src/content/index.ts"),
      formats: ["iife"],
      name: "SlopDetector",
      fileName: () => "content.js",
    },
    target: "chrome110",
    minify: false,
  },
});

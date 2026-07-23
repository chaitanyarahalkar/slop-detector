import { resolve } from "node:path";
import { defineConfig } from "vite";

// Main build: background service worker (ESM) + popup/options HTML entries.
// The content script needs IIFE output, which rollup can't mix with code-split
// ESM entries in one pass, so it gets its own config (vite.content.config.ts).
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/index.ts"),
        popup: resolve(__dirname, "src/popup/popup.html"),
        options: resolve(__dirname, "src/options/options.html"),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
    target: "chrome110",
    minify: false,
  },
});

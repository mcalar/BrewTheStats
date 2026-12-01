import { defineConfig } from "vite";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/BrewTheStats/" : "/",
  build: {
    rollupOptions: {
      input: {
        workbench: resolve(fileURLToPath(new URL(".", import.meta.url)), "index.html"),
        guide: resolve(fileURLToPath(new URL(".", import.meta.url)), "guide.html"),
      },
    },
  },
});

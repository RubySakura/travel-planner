import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  plugins: [viteSingleFile()],
  publicDir: false,
  build: {
    target: "es2022",
    cssCodeSplit: false,
    assetsInlineLimit: Infinity,
    sourcemap: false,
  },
});

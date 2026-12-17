import { defineConfig } from "vitest/config";
import { readdirSync } from "node:fs";

const fonts = readdirSync(
  "node_modules/@excalidraw/excalidraw/dist/prod/fonts",
  { recursive: true, encoding: "utf8" },
)
  .map((name) => name.replaceAll("\\", "/"))
  .filter(
    (name) => name.endsWith(".woff2") && !/^(Assistant|Xiaolai)\//.test(name),
  );

export default defineConfig({
  base: "./",
  publicDir: ".assets",
  define: { __DRAWING_FONTS__: JSON.stringify(fonts) },
  build: {
    target: "es2022",
    license: { fileName: "THIRD-PARTY.md" },
    rollupOptions: {
      input: { studio: "index.html", "hass-excalidraw": "src/card.ts" },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "hass-excalidraw"
            ? "[name].js"
            : "assets/[name]-[hash].js",
      },
    },
    // Excalidraw and its optional tools are lazy chunks for the dashboard.
    chunkSizeWarningLimit: 3000,
  },
  test: { include: ["tests/**/*.test.ts"] },
});

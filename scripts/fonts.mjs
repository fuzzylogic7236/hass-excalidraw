import { cp, mkdir } from "node:fs/promises";

await mkdir(".assets", { recursive: true });
await cp(
  "node_modules/@excalidraw/excalidraw/dist/prod/fonts",
  ".assets/fonts",
  {
    recursive: true,
  },
);

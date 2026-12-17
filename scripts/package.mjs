import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipSync } from "fflate";

const folder = "hass-excalidraw/";
const archive = {};
for (const file of readdirSync("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!file.isFile()) continue;
  const path = join(file.parentPath, file.name);
  const entry = folder + path.slice("dist/".length).replaceAll("\\", "/");
  archive[entry] = readFileSync(path);
}
for (const entry of ["index.html", "hass-excalidraw.js", "THIRD-PARTY.md"]) {
  if (!archive[folder + entry]) throw new Error("Missing " + entry);
}
const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const destination = "hass-excalidraw-" + version + ".zip";
writeFileSync(destination, zipSync(archive));
console.log(
  "Created " + destination + " with " + Object.keys(archive).length + " files.",
);

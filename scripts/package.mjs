import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { zipSync } from "fflate";

const manifest = JSON.parse(readFileSync("hacs.json", "utf8"));
const { name } = JSON.parse(readFileSync("package.json", "utf8"));
if (
  !manifest.name ||
  manifest.filename !== name + ".js" ||
  manifest.homeassistant !== "2026.12.0" ||
  manifest.content_in_root ||
  manifest.zip_release
) {
  throw new Error("Expected a Marketplace dashboard manifest for " + name);
}

// Marketplace strips one enclosing directory on install. The same ZIP can
// also be extracted directly into www/ for a manual installation.
const folder = name + "/";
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
for (const entry of ["index.html", manifest.filename, "THIRD-PARTY.md"]) {
  if (!archive[folder + entry]) throw new Error("Missing " + entry);
}
for (const directory of ["assets/", "fonts/"]) {
  if (!Object.keys(archive).some((path) => path.startsWith(folder + directory)))
    throw new Error("Missing " + directory);
}
const maxBytes = 100 * 1024 * 1024;
const files = Object.values(archive);
if (
  files.length > 50_000 ||
  files.reduce((n, file) => n + file.length, 0) > maxBytes
)
  throw new Error("Build exceeds Home Assistant's archive limits");

// The release tag supplies the version. The ZIP must match the JS basename.
const destination = manifest.filename.replace(/\.js$/, ".zip");
const zip = zipSync(archive);
if (zip.length > maxBytes)
  throw new Error("ZIP exceeds Home Assistant's download limit");
writeFileSync(destination, zip);
console.log(
  "Created " + destination + " with " + Object.keys(archive).length + " files.",
);

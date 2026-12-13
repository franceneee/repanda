import { cp, mkdir, access } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("dist/", root);
await mkdir(output, { recursive: true });

// Only application assets belong in the public site. Exclude local backups,
// dependencies, tests, and development tools.
const assets = [
  "index.html",
  "styles.css",
  "app.js",
  "sw.js",
  "manifest.webmanifest",
  "icon.png",
  "icon-192.png",
  "icon-512.png",
  "db",
  "features",
  "models",
  "ui",
  "icons",
];
for (const asset of assets) {
  await access(new URL(asset, root));
  await cp(new URL(asset, root), new URL(asset, output), { recursive: true });
}
console.log("Static site ready in dist/");

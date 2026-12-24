// Generate a new cache name whenever the compiled application changes.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/site.webmanifest",
  "/favicon.svg",
  "/favicon-32.png",
  "/tripbudget-192.png",
  "/tripbudget-512.png",
  "/apple-touch-icon.png",
  "/serra.svg",
  "/goiania.webp",
  "/pirenopolis.webp",
  "/litoral.webp",
  ...readdirSync("dist/assets")
    .filter((n) => /\.(js|css|woff2|png|svg)$/.test(n))
    .map((n) => "/assets/" + n),
];
const worker = readFileSync("scripts/worker.js", "utf8");
const hash = createHash("sha256").update(worker);
for (const path of files)
  hash
    .update(path)
    .update(readFileSync(path === "/" ? "dist/index.html" : "dist" + path));
writeFileSync(
  "dist/sw.js",
  "const version=" +
    JSON.stringify(hash.digest("hex").slice(0, 20)) +
    ", files=" +
    JSON.stringify(files) +
    ";\n" +
    worker,
);

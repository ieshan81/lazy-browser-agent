import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, "..", "icons");
mkdirSync(outDir, { recursive: true });

// Minimal valid 16x16 purple PNG (base64)
const png16 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAFUlEQVQ4T2NkYGD4z0ABYBw1gGEAAK0BAQ8fJ8QAAAAASUVORK5CYII=",
  "base64",
);

for (const size of [16, 48, 128]) {
  writeFileSync(join(outDir, `icon${size}.png`), png16);
}

console.log("Icons written to icons/");

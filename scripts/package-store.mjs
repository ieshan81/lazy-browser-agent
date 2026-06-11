import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const dist = join(root, "dist");
const outDir = join(root, "release");
const zipPath = join(outDir, "lazy-browser-agent-v1.0.0.zip");

if (!existsSync(dist)) {
  console.error("Run npm run build first.");
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

if (process.platform === "win32") {
  if (existsSync(zipPath)) {
    execSync(`powershell -NoProfile -Command "Remove-Item -Force '${zipPath}'"`);
  }
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${dist}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: "inherit" },
  );
} else {
  execSync(`cd "${dist}" && zip -r "${zipPath}" .`, { stdio: "inherit" });
}

const manifest = JSON.parse(readFileSync(join(dist, "manifest.json"), "utf8"));
writeFileSync(
  join(outDir, "manifest-check.json"),
  JSON.stringify(
    {
      name: manifest.name,
      version: manifest.version,
      permissions: manifest.permissions,
      host_permissions: manifest.host_permissions,
    },
    null,
    2,
  ),
);

console.log(`\nStore package ready: ${zipPath}`);
console.log("Upload at: https://chrome.google.com/webstore/devconsole");

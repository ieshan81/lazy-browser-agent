import { defineManifest } from "@crxjs/vite-plugin";

export default defineManifest({
  manifest_version: 3,
  name: "LAZY Browser Agent",
  version: "1.0.0",
  description:
    "LAZY — Large Scale Autonomous Zero-effort Yielder. AI browser agent: describe tasks in plain English, DOM automation. Free with Ollama or BYOK.",
  permissions: [
    "activeTab",
    "tabs",
    "tabGroups",
    "scripting",
    "storage",
    "sidePanel",
    "debugger",
  ],
  host_permissions: [
    "<all_urls>",
    "http://127.0.0.1:11434/*",
    "http://localhost:11434/*",
  ],
  background: {
    service_worker: "src/background/index.ts",
    type: "module",
  },
  content_scripts: [
    {
      matches: ["<all_urls>"],
      js: ["src/content/index.ts"],
      run_at: "document_idle",
    },
  ],
  side_panel: {
    default_path: "src/sidepanel/index.html",
  },
  action: {
    default_title: "LAZY Browser Agent",
  },
  icons: {
    "16": "icons/icon16.png",
    "48": "icons/icon48.png",
    "128": "icons/icon128.png",
  },
});

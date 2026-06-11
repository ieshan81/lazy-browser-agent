export function getContentScriptFiles(): string[] {
  const manifest = chrome.runtime.getManifest();
  const files = manifest.content_scripts?.flatMap((entry) => entry.js ?? []) ?? [];
  if (!files.length) {
    throw new Error("No content script registered in manifest");
  }
  return files;
}

import type { Settings } from "./types";

const DEFAULT_SETTINGS: Settings = {
  provider: "ollama",
  apiKey: "",
  model: "llama3.1:8b",
  baseUrl: "http://127.0.0.1:11434",
};

export async function getSettings(): Promise<Settings> {
  const result = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SETTINGS, ...(result.settings as Partial<Settings>) };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ settings });
}

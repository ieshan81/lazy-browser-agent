import { defaultBaseUrl, defaultModel } from "../shared/llm";
import type { AgentStatus, ChatMessage, MessageType, Provider, Settings } from "../shared/types";

const chat = document.getElementById("chat")!;
const welcome = document.getElementById("welcome")!;
const taskInput = document.getElementById("task-input") as HTMLTextAreaElement;
const runBtn = document.getElementById("run-btn") as HTMLButtonElement;
const stopBtn = document.getElementById("stop-btn") as HTMLButtonElement;
const settingsBtn = document.getElementById("settings-btn")!;
const settingsPanel = document.getElementById("settings-panel")!;
const saveSettingsBtn = document.getElementById("save-settings") as HTMLButtonElement;
const providerSelect = document.getElementById("provider") as HTMLSelectElement;
const apiKeyLabel = document.getElementById("api-key-label")!;
const apiKeyInput = document.getElementById("api-key") as HTMLInputElement;
const baseUrlLabel = document.getElementById("base-url-label")!;
const baseUrlInput = document.getElementById("base-url") as HTMLInputElement;
const modelInput = document.getElementById("model") as HTMLInputElement;
const settingsHint = document.getElementById("settings-hint")!;
const statusBar = document.getElementById("status-bar")!;
const statusText = document.getElementById("status-text")!;

let messages: ChatMessage[] = [];

const MODEL_PLACEHOLDERS: Record<Provider, string> = {
  ollama: "llama3.1:8b",
  anthropic: "claude-sonnet-4-20250514",
  openai: "gpt-4o",
  gemini: "gemini-3.5-flash",
};

const API_KEY_PLACEHOLDERS: Record<Provider, string> = {
  ollama: "Not required",
  anthropic: "sk-ant-...",
  openai: "sk-...",
  gemini: "AIza...",
};

const SETTINGS_HINTS: Record<Provider, string> = {
  ollama:
    "100% free — runs locally via Ollama. Install from ollama.com, run `ollama serve`, then `ollama pull llama3.1:8b`. No API key needed.",
  anthropic: "Your key stays in local Chrome storage. Never sent anywhere except Anthropic.",
  openai: "Your key stays in local Chrome storage. Never sent anywhere except OpenAI.",
  gemini: "Your key stays in local Chrome storage. Never sent anywhere except Google.",
};

function updateProviderHints(): void {
  const provider = providerSelect.value as Provider;
  const isOllama = provider === "ollama";

  modelInput.placeholder = MODEL_PLACEHOLDERS[provider];
  apiKeyInput.placeholder = API_KEY_PLACEHOLDERS[provider];
  settingsHint.textContent = SETTINGS_HINTS[provider];

  apiKeyLabel.classList.toggle("hidden", isOllama);
  baseUrlLabel.classList.toggle("hidden", !isOllama);

  if (isOllama && !baseUrlInput.value) {
    baseUrlInput.placeholder = defaultBaseUrl("ollama") ?? "http://127.0.0.1:11434";
  }
}

function send<T>(message: MessageType): Promise<T> {
  return chrome.runtime.sendMessage(message);
}

function renderMessages(): void {
  const existingWelcome = document.getElementById("welcome");
  chat.querySelectorAll(".msg").forEach((el) => el.remove());

  if (!messages.length) {
    existingWelcome?.classList.remove("hidden");
    return;
  }

  existingWelcome?.classList.add("hidden");

  for (const msg of messages) {
    const div = document.createElement("div");
    div.className = `msg ${msg.role}`;
    div.textContent = msg.content;
    chat.appendChild(div);
  }
  chat.scrollTop = chat.scrollHeight;
}

function setStatus(status: AgentStatus): void {
  statusBar.className = "status";
  if (status.running) {
    statusBar.classList.add("running");
    const workspace = status.workspaceTabs
      ? ` · ${status.workspaceTabs} workspace tab${status.workspaceTabs === 1 ? "" : "s"}`
      : "";
    statusText.textContent = status.currentAction
      ? `Step ${status.step}/${status.maxSteps} — ${status.currentAction}${workspace}`
      : `Step ${status.step}/${status.maxSteps}${workspace}`;
    runBtn.disabled = true;
    stopBtn.classList.remove("hidden");
  } else {
    statusText.textContent = "Ready";
    runBtn.disabled = false;
    stopBtn.classList.add("hidden");
  }
}

async function loadSettings(): Promise<void> {
  const settings = await send<Settings>({ type: "GET_SETTINGS" });
  providerSelect.value = settings.provider;
  apiKeyInput.value = settings.apiKey;
  baseUrlInput.value = settings.baseUrl ?? "";
  modelInput.value = settings.model;
  updateProviderHints();
}

settingsBtn.addEventListener("click", () => {
  settingsPanel.classList.toggle("hidden");
});

providerSelect.addEventListener("change", updateProviderHints);

saveSettingsBtn.addEventListener("click", async () => {
  const provider = providerSelect.value as Provider;
  const settings: Settings = {
    provider,
    apiKey: apiKeyInput.value.trim(),
    model: modelInput.value.trim() || defaultModel(provider),
    baseUrl:
      provider === "ollama"
        ? baseUrlInput.value.trim() || defaultBaseUrl("ollama")
        : undefined,
  };
  await send({ type: "SAVE_SETTINGS", settings });
  settingsPanel.classList.add("hidden");
});

runBtn.addEventListener("click", async () => {
  const task = taskInput.value.trim();
  if (!task) return;

  messages = [];
  welcome.classList.add("hidden");
  renderMessages();
  await send({ type: "START_AGENT", task });
});

stopBtn.addEventListener("click", async () => {
  await send({ type: "STOP_AGENT" });
});

taskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    runBtn.click();
  }
});

chrome.runtime.onMessage.addListener((message: MessageType) => {
  if (message.type === "AGENT_UPDATE") {
    messages = message.messages;
    renderMessages();
    setStatus(message.status);
  }
  if (message.type === "AGENT_ERROR") {
    statusBar.classList.add("error");
    statusText.textContent = message.error;
    runBtn.disabled = false;
    stopBtn.classList.add("hidden");
  }
});

loadSettings();

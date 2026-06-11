# Install LAZY Browser Agent

**LAZY** — *Large Scale Autonomous Zero-effort Yielder*

## Option A — Download release (recommended)

1. Go to [Releases](https://github.com/ieshan81/lazy-browser-agent/releases/latest)
2. Download **`lazy-browser-agent-v1.0.0.zip`**
3. Unzip to a folder (e.g. `lazy-browser-agent/`)
4. Open Chrome → `chrome://extensions`
5. Enable **Developer mode** (top right)
6. Click **Load unpacked**
7. Select the **unzipped folder** (must contain `manifest.json`)

> The release zip is the built `dist/` contents. If you unzip and see a `dist` subfolder, load that folder instead.

## Option B — Build from source

```bash
git clone https://github.com/ieshan81/lazy-browser-agent.git
cd lazy-browser-agent
npm install
npm run build
```

Load the **`dist`** folder at `chrome://extensions` → Load unpacked.

## First run

1. Click the **LAZY** extension icon → side panel opens
2. Click **⚙ Settings**

### Free (Ollama — no API key)

```bash
# Install Ollama from https://ollama.com
ollama pull llama3.1:8b
```

- Provider: **Ollama — Free, local**
- Model: `llama3.1:8b`
- Save Settings

### Cloud (BYOK)

| Provider | Get a key |
|---|---|
| Anthropic | [console.anthropic.com](https://console.anthropic.com) |
| OpenAI | [platform.openai.com](https://platform.openai.com) |
| Gemini | [aistudio.google.com](https://aistudio.google.com/apikey) |

Paste your key, pick a model, Save Settings.

## Run a task

1. Open any normal webpage (not `chrome://` pages)
2. In the side panel, type e.g. **Like the video on this page**
3. Click **Run Agent**

LAZY creates a purple **"LAZY Agent"** tab group and only controls tabs inside it.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Add your API key" | Use Ollama (no key) or paste a cloud API key in Settings |
| "Cannot reach Ollama" | Run `ollama serve` and `ollama pull llama3.1:8b` |
| Content script error | Reload extension + refresh the webpage |
| Gemini 429 quota | Wait 1 min, use Ollama, or switch model |
| Chrome "automated test software" banner | Normal — CDP automation is active |

## Update

Download the latest release zip, unzip, and reload the extension at `chrome://extensions`.

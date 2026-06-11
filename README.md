# ⚡ LAZY Browser Agent

**LAZY** — *Large Scale Autonomous Zero-effort Yielder*

[![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)
[![Chrome MV3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/mv3/)
[![Ollama](https://img.shields.io/badge/Ollama-Free%20Local-black?logo=ollama)](https://ollama.com)
[![Release](https://img.shields.io/github/v/release/ieshan81/lazy-browser-agent?label=download)](https://github.com/ieshan81/lazy-browser-agent/releases/latest)

**AI browser automation in Chrome.** Describe a task in plain English — LAZY controls your browser with DOM tools, not expensive screenshots.

Like Claude Cowork, but **BYOK** or **100% free with Ollama**. Open source. Privacy-first.

<p align="center">
  <img src="docs/screenshots/welcome.png" alt="LAZY welcome screen" width="360" />
</p>

---

## ✨ Features

| Feature | Description |
|---|---|
| 🆓 **Free with Ollama** | Run locally — no API key, no quota, no subscription |
| 🔑 **BYOK cloud** | Anthropic Claude, OpenAI GPT, Google Gemini |
| 🎯 **Token-efficient** | `click_by_text`, `find_elements`, JS queries — no vision/screenshots |
| 🛡️ **Sandboxed workspace** | Only controls tabs in the "LAZY Agent" tab group |
| 🖱️ **Real browser control** | CDP mouse + keyboard via Chrome DevTools Protocol |
| 🎨 **Neumorphism UI** | Side panel chat with soft UI design |
| 🔒 **Privacy-first** | No telemetry, no LAZY servers, keys stay local |

## 📥 Install (30 seconds)

**[⬇ Download latest release](https://github.com/ieshan81/lazy-browser-agent/releases/latest)**

1. Download & unzip `lazy-browser-agent-v1.0.0.zip`
2. `chrome://extensions` → **Developer mode** → **Load unpacked**
3. Select the unzipped folder

Full guide: [docs/INSTALL.md](docs/INSTALL.md)

## 🚀 Quick start

```
Like the video on this page
Search Google for weather in NYC
Go to github.com and find trending repos
Fill in the email field with test@example.com
```

### Free mode (Ollama)

```bash
ollama pull llama3.1:8b
```

Settings → **Ollama — Free, local** → Run

### Cloud mode

Settings → pick provider → paste API key → Run

## 📸 Screenshots

<p align="center">
  <img src="docs/screenshots/welcome.png" alt="Welcome" width="280" />
  <img src="docs/screenshots/settings.png" alt="Settings" width="280" />
  <img src="docs/screenshots/agent-running.png" alt="Agent running" width="280" />
</p>

## 🏗️ Architecture

```
Side Panel (chat UI)
    ↕ chrome.runtime messages
Background Service Worker (agent loop + LLM)
    ↕ content script + CDP debugger
Page DOM (click, type, find_elements)
```

**Tool priority (cheapest first):**
1. `click_by_text` — one-shot click by label
2. `find_elements` — search by text/role
3. `run_javascript` — small JS queries
4. `get_page_snapshot` — last resort

## 🛠️ Build from source

```bash
git clone https://github.com/ieshan81/lazy-browser-agent.git
cd lazy-browser-agent
npm install
npm run build          # outputs dist/
npm run package:store  # outputs release/*.zip
```

## 📋 Permissions

| Permission | Why |
|---|---|
| `debugger` | CDP mouse & keyboard automation |
| `tabs` / `tabGroups` | Workspace sandbox |
| `scripting` | DOM interaction |
| `storage` | Local settings |
| `sidePanel` | Chat UI |

See [PRIVACY_POLICY.md](PRIVACY_POLICY.md) for data handling.

## ⭐ Star this repo

If LAZY saves you API credits or automates something annoying — **star the repo** so others can find it!

## 📄 License

[MIT](LICENSE) — free to use, modify, and distribute.

## 🔗 Links

- [Install guide](docs/INSTALL.md)
- [Privacy policy](PRIVACY_POLICY.md)
- [Releases](https://github.com/ieshan81/lazy-browser-agent/releases)
- [Report a bug](https://github.com/ieshan81/lazy-browser-agent/issues)

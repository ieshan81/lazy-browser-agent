# Chrome Web Store Listing — LAZY Browser Agent

**LAZY** — *Large Scale Autonomous Zero-effort Yielder*

## Name
LAZY Browser Agent

## Short description (max 132 chars)
AI browser agent — describe tasks in plain English. Free with Ollama or your own API key. DOM automation, no screenshots.

## Detailed description

**LAZY** — *Large Scale Autonomous Zero-effort Yielder*

LAZY is an AI browser automation agent that lives in Chrome's side panel.

Tell it what to do in plain English — like a video, search Google, fill a form — and it controls your browser using efficient DOM tools instead of expensive screenshots.

**Free option:** Connect to Ollama running on your PC. No API key, no quota, no subscription.

**Cloud option:** Bring your own key for Anthropic Claude, OpenAI GPT, or Google Gemini.

**Privacy-first:** Settings stay on your device. No LAZY accounts. No telemetry.

**Sandboxed workspace:** LAZY creates a "LAZY Agent" tab group and only controls tabs inside it — not your entire browser.

**Token-efficient:** Uses `click_by_text`, `find_elements`, and JavaScript queries instead of vision/screenshots to save API credits.

### Permissions explained
- Debugger: real mouse/keyboard control for automation
- All URLs: interact with pages you ask it to automate
- Tab groups: isolated workspace sandbox

## Category
Productivity

## Language
English

## Single purpose
Automate browser tasks inside a user-controlled workspace using an AI agent configured by the user.

## Permission justifications (for review form)

| Permission | Justification |
|---|---|
| debugger | Required for CDP mouse/keyboard automation |
| tabs / tabGroups | Create workspace sandbox and switch tabs |
| scripting | Inject DOM interaction content scripts |
| storage | Save user's LLM settings locally |
| sidePanel | Agent chat interface |
| host_permissions all_urls | Automate user-requested tasks on any website |
| localhost | Connect to local Ollama instance |

## Privacy policy URL
Host `store/PRIVACY_POLICY.md` on GitHub Pages or your website and paste the public URL in the developer dashboard.

## Screenshots needed
1. Side panel neumorphism UI with welcome state
2. Agent running a task (tool steps visible)
3. Settings panel with Ollama selected

Recommended size: 1280×800 or 640×400

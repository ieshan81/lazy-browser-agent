# LAZY Browser Agent — Privacy Policy

**Last updated:** June 11, 2026

## Summary

LAZY runs locally in your browser. We do not operate servers and do not collect your data.

## What LAZY stores locally

- Your LLM provider choice, model name, and API key (Chrome `storage.local` on your device)
- Ollama base URL if you use local mode

## What leaves your device

- **Cloud LLM providers** (Anthropic, OpenAI, Google Gemini): task text and compressed page/tool context are sent directly from your browser to the provider you configure, using your API key.
- **Ollama (local)**: requests go only to your machine (`127.0.0.1`). Nothing is sent to LAZY or third parties.

## What LAZY does NOT do

- No analytics or telemetry
- No accounts or login to LAZY
- No selling or sharing of user data
- No remote code execution from our servers

## Browser permissions

LAZY requests permissions to automate browser tabs inside a dedicated workspace tab group:

- **tabs / tabGroups / activeTab** — manage workspace tabs
- **scripting** — inject page interaction scripts
- **debugger** — mouse and keyboard control via Chrome DevTools Protocol
- **storage** — save settings locally
- **sidePanel** — chat UI
- **host_permissions** — interact with web pages you browse and connect to local Ollama

## Data deletion

Uninstall the extension or clear extension data in `chrome://extensions` → LAZY → Details → Clear data.

## Contact

Open an issue on the project repository or contact the developer listed on the Chrome Web Store listing.

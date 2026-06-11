import { isAgentRunning, startAgent, stopAgent } from "./agent";
import type { MessageType } from "../shared/types";
import { getSettings, saveSettings } from "../shared/storage";

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onMessage.addListener((message: MessageType, _sender, sendResponse) => {
  (async () => {
    switch (message.type) {
      case "GET_SETTINGS":
        sendResponse(await getSettings());
        break;

      case "SAVE_SETTINGS":
        await saveSettings(message.settings);
        sendResponse({ ok: true });
        break;

      case "START_AGENT":
        if (isAgentRunning()) {
          sendResponse({ error: "Agent already running" });
          return;
        }
        startAgent(message.task, (status, messages) => {
          chrome.runtime.sendMessage({
            type: "AGENT_UPDATE",
            status,
            messages,
          } satisfies MessageType);
        }).catch((err) => {
          chrome.runtime.sendMessage({
            type: "AGENT_ERROR",
            error: err instanceof Error ? err.message : String(err),
          } satisfies MessageType);
        });
        sendResponse({ ok: true });
        break;

      case "STOP_AGENT":
        stopAgent();
        sendResponse({ ok: true });
        break;

      default:
        break;
    }
  })();
  return true;
});

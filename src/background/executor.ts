import { clickAt, ensureDebugger, pressKey, typeText } from "../shared/cdp";
import { getContentScriptFiles } from "../shared/content-script";
import type { ContentRequest, PageSnapshot, ToolResult } from "../shared/types";
import {
  assertTabInWorkspace,
  getCurrentTabId,
  getWorkspaceTabs,
  setCurrentTabId,
} from "./workspace";

const INJECT_RETRIES = 8;
const INJECT_DELAY_MS = 400;

async function pingContentScript(tabId: number): Promise<boolean> {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: "PING" });
    return Boolean(response?.ok);
  } catch {
    return false;
  }
}

async function injectContentScript(tabId: number): Promise<void> {
  const files = getContentScriptFiles();
  await chrome.scripting.executeScript({
    target: { tabId },
    files,
  });
}

async function ensureContentScript(tabId: number): Promise<void> {
  // Manifest auto-injects on navigation — wait before manual fallback.
  for (let attempt = 0; attempt < 3; attempt++) {
    if (await pingContentScript(tabId)) return;
    await new Promise((r) => setTimeout(r, INJECT_DELAY_MS));
  }

  try {
    await injectContentScript(tabId);
  } catch (err) {
    if (await pingContentScript(tabId)) return;
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Cannot inject content script into tab ${tabId}: ${message}`);
  }

  for (let attempt = 0; attempt < INJECT_RETRIES; attempt++) {
    if (await pingContentScript(tabId)) return;
    await new Promise((r) => setTimeout(r, INJECT_DELAY_MS));
  }

  throw new Error(
    `Content script not responding on tab ${tabId}. Try refreshing the page.`,
  );
}

export async function executeInTab(
  tabId: number,
  request: ContentRequest,
): Promise<ToolResult> {
  await assertTabInWorkspace(tabId);
  await ensureContentScript(tabId);
  return chrome.tabs.sendMessage(tabId, {
    type: "CONTENT_EXECUTE",
    request,
  }) as Promise<ToolResult>;
}

export async function navigate(url: string, tabId?: number): Promise<ToolResult> {
  const targetId = tabId ?? getCurrentTabId();
  await assertTabInWorkspace(targetId);
  await chrome.tabs.update(targetId, { url });
  await waitForLoad(targetId);
  await ensureContentScript(targetId);
  setCurrentTabId(targetId);
  return { success: true, data: { url, tabId: targetId } };
}

async function waitForLoad(tabId: number, timeout = 15000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "complete") {
      await new Promise((r) => setTimeout(r, 500));
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

export async function getSnapshot(tabId?: number): Promise<ToolResult> {
  const targetId = tabId ?? getCurrentTabId();
  return executeInTab(targetId, { action: "snapshot" });
}

export async function cdpClickRef(
  tabId: number,
  ref: string,
): Promise<ToolResult> {
  const snapshot = (await executeInTab(tabId, { action: "snapshot" })) as ToolResult & {
    data?: PageSnapshot;
  };
  if (!snapshot.success || !snapshot.data) return snapshot;

  const el = snapshot.data.elements.find((e) => e.ref === ref);
  if (!el) return { success: false, error: `Ref ${ref} not found in snapshot` };

  await ensureDebugger(tabId);
  await clickAt(tabId, el.rect.x, el.rect.y);
  return { success: true, data: { clicked: ref, at: el.rect } };
}

export async function cdpTypeRef(
  tabId: number,
  ref: string,
  text: string,
  submit?: boolean,
): Promise<ToolResult> {
  const clickResult = await cdpClickRef(tabId, ref);
  if (!clickResult.success) return clickResult;

  await ensureDebugger(tabId);
  await pressKey(tabId, "Control", ["ctrl"]);
  await pressKey(tabId, "a", ["ctrl"]);
  await typeText(tabId, text);

  if (submit) {
    await pressKey(tabId, "Enter");
  }

  return { success: true, data: { typed: text.length, ref } };
}

export async function screenshot(tabId?: number): Promise<ToolResult> {
  const targetId = tabId ?? getCurrentTabId();
  await assertTabInWorkspace(targetId);
  const tab = await chrome.tabs.get(targetId);
  if (!tab.windowId) {
    return { success: false, error: "No window for tab" };
  }
  await chrome.tabs.update(targetId, { active: true });
  const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
    format: "png",
  });
  return { success: true, data: { screenshot: dataUrl, tabId: targetId } };
}

export async function listTabs(): Promise<ToolResult> {
  const tabs = await getWorkspaceTabs();
  return {
    success: true,
    data: tabs.map((t) => ({
      id: t.id,
      title: t.title,
      url: t.url,
      active: t.id === getCurrentTabId(),
    })),
  };
}

export async function switchTab(tabId: number): Promise<ToolResult> {
  await assertTabInWorkspace(tabId);
  await chrome.tabs.update(tabId, { active: true });
  setCurrentTabId(tabId);
  await ensureContentScript(tabId);
  return { success: true, data: { tabId } };
}

export function getActiveTabId(): Promise<number> {
  return Promise.resolve(getCurrentTabId());
}

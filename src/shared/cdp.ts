const attachedTabs = new Set<number>();

export async function ensureDebugger(tabId: number): Promise<void> {
  if (attachedTabs.has(tabId)) return;
  await chrome.debugger.attach({ tabId }, "1.3");
  attachedTabs.add(tabId);
}

export async function detachDebugger(tabId: number): Promise<void> {
  if (!attachedTabs.has(tabId)) return;
  try {
    await chrome.debugger.detach({ tabId });
  } catch {
    // tab may already be gone
  }
  attachedTabs.delete(tabId);
}

export async function cdpSend<T = unknown>(
  tabId: number,
  method: string,
  params?: Record<string, unknown>,
): Promise<T> {
  await ensureDebugger(tabId);
  const result = await chrome.debugger.sendCommand({ tabId }, method, params);
  return result as T;
}

export async function clickAt(
  tabId: number,
  x: number,
  y: number,
): Promise<void> {
  await cdpSend(tabId, "Input.dispatchMouseEvent", {
    type: "mousePressed",
    x,
    y,
    button: "left",
    clickCount: 1,
  });
  await cdpSend(tabId, "Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x,
    y,
    button: "left",
    clickCount: 1,
  });
}

const KEY_MAP: Record<string, { key: string; code: string; keyCode: number }> = {
  Enter: { key: "Enter", code: "Enter", keyCode: 13 },
  Tab: { key: "Tab", code: "Tab", keyCode: 9 },
  Escape: { key: "Escape", code: "Escape", keyCode: 27 },
  Backspace: { key: "Backspace", code: "Backspace", keyCode: 8 },
  Delete: { key: "Delete", code: "Delete", keyCode: 46 },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
  Space: { key: " ", code: "Space", keyCode: 32 },
};

export async function pressKey(
  tabId: number,
  key: string,
  modifiers: string[] = [],
): Promise<void> {
  const mapped = KEY_MAP[key] ?? {
    key: key.length === 1 ? key : key,
    code: key.length === 1 ? `Key${key.toUpperCase()}` : key,
    keyCode: key.charCodeAt(0),
  };

  const mod = modifiers.map((m) => m.toLowerCase());
  await cdpSend(tabId, "Input.dispatchKeyEvent", {
    type: "keyDown",
    key: mapped.key,
    code: mapped.code,
    windowsVirtualKeyCode: mapped.keyCode,
    nativeVirtualKeyCode: mapped.keyCode,
    altKey: mod.includes("alt"),
    ctrlKey: mod.includes("ctrl") || mod.includes("control"),
    shiftKey: mod.includes("shift"),
    metaKey: mod.includes("meta") || mod.includes("cmd") || mod.includes("command"),
  });
  await cdpSend(tabId, "Input.dispatchKeyEvent", {
    type: "keyUp",
    key: mapped.key,
    code: mapped.code,
    windowsVirtualKeyCode: mapped.keyCode,
    nativeVirtualKeyCode: mapped.keyCode,
    altKey: mod.includes("alt"),
    ctrlKey: mod.includes("ctrl") || mod.includes("control"),
    shiftKey: mod.includes("shift"),
    metaKey: mod.includes("meta") || mod.includes("cmd") || mod.includes("command"),
  });
}

export async function typeText(tabId: number, text: string): Promise<void> {
  for (const char of text) {
    await cdpSend(tabId, "Input.dispatchKeyEvent", {
      type: "char",
      text: char,
    });
  }
}

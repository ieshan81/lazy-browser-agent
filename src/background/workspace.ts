const WORKSPACE_TITLE = "LAZY Agent";

let workGroupId: number | null = null;
let currentTabId: number | null = null;

function isAgentPage(url?: string): boolean {
  if (!url) return true;
  return (
    url.startsWith("chrome://") ||
    url.startsWith("chrome-extension://") ||
    url.startsWith("edge://") ||
    url.startsWith("about:")
  );
}

export async function createWorkspace(): Promise<{
  groupId: number;
  tabId: number;
}> {
  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  let seedTab: chrome.tabs.Tab | undefined = activeTab;
  if (!seedTab?.id || isAgentPage(seedTab.url)) {
    const candidates = await chrome.tabs.query({ currentWindow: true });
    seedTab = candidates.find((t) => t.id && !isAgentPage(t.url));
  }

  if (!seedTab?.id) {
    seedTab = await chrome.tabs.create({ url: "https://www.google.com" });
  }

  if (!seedTab?.id) throw new Error("Could not create workspace tab");

  let groupId = seedTab.groupId;
  if (
    groupId === undefined ||
    groupId === chrome.tabGroups.TAB_GROUP_ID_NONE
  ) {
    groupId = await chrome.tabs.group({ tabIds: seedTab.id });
  }

  await chrome.tabGroups.update(groupId, {
    title: WORKSPACE_TITLE,
    color: "purple",
  });
  await chrome.tabs.update(seedTab.id, { active: true });

  workGroupId = groupId;
  currentTabId = seedTab.id;

  return { groupId, tabId: seedTab.id };
}

export function getWorkGroupId(): number | null {
  return workGroupId;
}

export function getCurrentTabId(): number {
  if (!currentTabId) throw new Error("No active workspace tab");
  return currentTabId;
}

export function setCurrentTabId(tabId: number): void {
  currentTabId = tabId;
}

export function clearWorkspace(): void {
  workGroupId = null;
  currentTabId = null;
}

export async function getWorkspaceTabs(): Promise<chrome.tabs.Tab[]> {
  if (workGroupId === null) {
    throw new Error("Agent workspace not initialized");
  }
  return chrome.tabs.query({ groupId: workGroupId });
}

export async function assertTabInWorkspace(tabId: number): Promise<void> {
  const tab = await chrome.tabs.get(tabId);
  if (workGroupId === null || tab.groupId !== workGroupId) {
    throw new Error(
      `Tab ${tabId} is outside the LAZY Agent workspace. Only tabs in the agent group can be controlled.`,
    );
  }
}

import {
  compressToolResultForLlm,
  pruneHistoryForLlm,
} from "../shared/compress-results";
import { callLlm } from "../shared/llm";
import { getSettings } from "../shared/storage";
import type {
  AgentStatus,
  ChatMessage,
  LlmHistoryEntry,
  LlmToolCall,
  ToolResult,
} from "../shared/types";
import {
  cdpClickRef,
  cdpTypeRef,
  executeInTab,
  getSnapshot,
  listTabs,
  navigate,
  switchTab,
} from "./executor";
import {
  clearWorkspace,
  createWorkspace,
  getWorkspaceTabs,
  setCurrentTabId,
} from "./workspace";

const MAX_STEPS = 30;

type BroadcastFn = (status: AgentStatus, messages: ChatMessage[]) => void;

let running = false;
let abortRequested = false;

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function runTool(
  tabId: number,
  call: LlmToolCall,
): Promise<{ result: ToolResult; finished?: string }> {
  const { name, input } = call;

  switch (name) {
    case "navigate":
      return { result: await navigate(String(input.url), tabId) };

    case "find_elements":
      return {
        result: await executeInTab(tabId, {
          action: "find_elements",
          text: input.text as string | undefined,
          role: input.role as string | undefined,
          selector: input.selector as string | undefined,
          limit: input.limit as number | undefined,
        }),
      };

    case "click_by_text":
      return {
        result: await executeInTab(tabId, {
          action: "click_by_text",
          text: String(input.text),
          tag: input.tag as string | undefined,
        }),
      };

    case "run_javascript":
      return {
        result: await executeInTab(tabId, {
          action: "evaluate",
          expression: String(input.expression),
        }),
      };

    case "get_page_info":
      return {
        result: await executeInTab(tabId, { action: "page_info" }),
      };

    case "get_page_snapshot":
      return { result: await getSnapshot(tabId) };

    case "click":
      return { result: await cdpClickRef(tabId, String(input.ref)) };

    case "type":
      return {
        result: await cdpTypeRef(
          tabId,
          String(input.ref),
          String(input.text),
          Boolean(input.submit),
        ),
      };

    case "press_key":
      return {
        result: await executeInTab(tabId, {
          action: "press_key",
          key: String(input.key),
          modifiers: (input.modifiers as string[]) ?? [],
        }),
      };

    case "scroll":
      return {
        result: await executeInTab(tabId, {
          action: "scroll",
          direction: input.direction as "up" | "down",
          amount: input.amount as number | undefined,
        }),
      };

    case "select_option":
      return {
        result: await executeInTab(tabId, {
          action: "select",
          ref: String(input.ref),
          value: String(input.value),
        }),
      };

    case "wait":
      return {
        result: await executeInTab(tabId, {
          action: "wait",
          ms: Number(input.ms) || 1000,
        }),
      };

    case "list_tabs":
      return { result: await listTabs() };

    case "switch_tab": {
      const result = await switchTab(Number(input.tabId));
      if (result.success) setCurrentTabId(Number(input.tabId));
      return { result };
    }

    case "finish":
      return {
        result: { success: true, data: { summary: input.summary } },
        finished: String(input.summary),
      };

    default:
      return { result: { success: false, error: `Unknown tool: ${name}` } };
  }
}

export async function startAgent(
  task: string,
  broadcast: BroadcastFn,
): Promise<void> {
  if (running) throw new Error("Agent already running");
  running = true;
  abortRequested = false;

  const settings = await getSettings();
  if (!settings.apiKey && settings.provider !== "ollama") {
    running = false;
    throw new Error("Add your API key in Settings first.");
  }

  const messages: ChatMessage[] = [
    {
      id: uid(),
      role: "user",
      content: task,
      timestamp: Date.now(),
    },
  ];

  const history: LlmHistoryEntry[] = [{ kind: "user", text: task }];

  const status: AgentStatus = { running: true, step: 0, maxSteps: MAX_STEPS };
  broadcast(status, messages);

  try {
    const { tabId } = await createWorkspace();
    status.workspaceTabs = (await getWorkspaceTabs()).length;
    broadcast(status, messages);

    for (let step = 0; step < MAX_STEPS; step++) {
      if (abortRequested) break;

      status.step = step + 1;
      broadcast(status, messages);

      const response = await callLlm(settings, pruneHistoryForLlm(history));

      if (response.text) {
        messages.push({
          id: uid(),
          role: "assistant",
          content: response.text,
          timestamp: Date.now(),
        });
        broadcast(status, messages);
      }

      if (!response.toolCalls.length) break;

      history.push({
        kind: "assistant",
        text: response.text,
        toolCalls: response.toolCalls,
        geminiModelContent: response.geminiModelContent,
      });

      const toolResultEntries: Array<{
        id: string;
        name: string;
        content: string;
      }> = [];

      for (const tc of response.toolCalls) {
        status.currentAction = tc.name;
        broadcast(status, messages);

        messages.push({
          id: uid(),
          role: "tool",
          content: `→ ${tc.name}(${JSON.stringify(tc.input)})`,
          toolName: tc.name,
          timestamp: Date.now(),
        });
        broadcast(status, messages);

        const { result, finished } = await runTool(tabId, tc);

        messages.push({
          id: uid(),
          role: "tool",
          content: result.success
            ? `✓ ${JSON.stringify(result.data).slice(0, 2000)}`
            : `✗ ${result.error}`,
          toolName: tc.name,
          timestamp: Date.now(),
        });
        broadcast(status, messages);

        const llmResult = compressToolResultForLlm(tc.name, result);
        toolResultEntries.push({
          id: tc.id,
          name: tc.name,
          content: JSON.stringify(llmResult),
        });

        if (finished) {
          messages.push({
            id: uid(),
            role: "assistant",
            content: finished,
            timestamp: Date.now(),
          });
          broadcast({ ...status, running: false }, messages);
          running = false;
          return;
        }
      }

      history.push({ kind: "tool_results", results: toolResultEntries });
    }

    status.running = false;
    status.currentAction = undefined;
    broadcast(status, messages);
  } catch (err) {
    status.running = false;
    messages.push({
      id: uid(),
      role: "assistant",
      content: `Error: ${err instanceof Error ? err.message : String(err)}`,
      timestamp: Date.now(),
    });
    broadcast(status, messages);
    throw err;
  } finally {
    clearWorkspace();
    running = false;
  }
}

export function stopAgent(): void {
  abortRequested = true;
  running = false;
}

export function isAgentRunning(): boolean {
  return running;
}

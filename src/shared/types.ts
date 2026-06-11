export type Provider = "anthropic" | "openai" | "gemini" | "ollama";

export interface Settings {
  provider: Provider;
  apiKey: string;
  model: string;
  /** Ollama server URL, e.g. http://127.0.0.1:11434 */
  baseUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  toolName?: string;
  timestamp: number;
}

export interface AgentStatus {
  running: boolean;
  step: number;
  maxSteps: number;
  currentAction?: string;
  workspaceTabs?: number;
}

export type ContentRequest =
  | { action: "snapshot" }
  | { action: "page_info" }
  | {
      action: "find_elements";
      text?: string;
      role?: string;
      selector?: string;
      limit?: number;
    }
  | { action: "click_by_text"; text: string; tag?: string }
  | { action: "click"; ref: string }
  | { action: "type"; ref: string; text: string; submit?: boolean }
  | { action: "scroll"; direction: "up" | "down"; amount?: number }
  | { action: "press_key"; key: string; modifiers?: string[] }
  | { action: "hover"; ref: string }
  | { action: "select"; ref: string; value: string }
  | { action: "wait"; ms: number }
  | { action: "evaluate"; expression: string };

export interface PageElement {
  ref: string;
  tag: string;
  role?: string;
  name: string;
  value?: string;
  placeholder?: string;
  href?: string;
  type?: string;
  checked?: boolean;
  disabled?: boolean;
  rect: { x: number; y: number; width: number; height: number };
}

export interface PageSnapshot {
  url: string;
  title: string;
  viewport: { width: number; height: number };
  scrollY: number;
  elements: PageElement[];
  textPreview: string;
}

export type ToolResult = {
  success: boolean;
  data?: unknown;
  error?: string;
};

export interface LlmToolCall {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

export interface GeminiModelContent {
  role: "model";
  parts: Array<Record<string, unknown>>;
}

export interface LlmResponse {
  text: string;
  toolCalls: LlmToolCall[];
  stopReason: "end_turn" | "tool_use" | "max_tokens";
  geminiModelContent?: GeminiModelContent;
}

export type LlmHistoryEntry =
  | { kind: "user"; text: string }
  | {
      kind: "assistant";
      text: string;
      toolCalls: LlmToolCall[];
      geminiModelContent?: GeminiModelContent;
    }
  | {
      kind: "tool_results";
      results: Array<{ id: string; name: string; content: string }>;
    };

export type MessageType =
  | { type: "GET_SETTINGS" }
  | { type: "SAVE_SETTINGS"; settings: Settings }
  | { type: "START_AGENT"; task: string }
  | { type: "STOP_AGENT" }
  | { type: "AGENT_UPDATE"; status: AgentStatus; messages: ChatMessage[] }
  | { type: "AGENT_ERROR"; error: string }
  | { type: "EXECUTE_TOOL"; tabId: number; request: ContentRequest }
  | { type: "TOOL_RESULT"; result: ToolResult };

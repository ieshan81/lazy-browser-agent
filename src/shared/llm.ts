import type {
  GeminiModelContent,
  LlmHistoryEntry,
  LlmResponse,
  Settings,
} from "./types";
import { BROWSER_TOOLS, SYSTEM_PROMPT } from "./tools";

const DEFAULT_MODELS: Record<Settings["provider"], string> = {
  anthropic: "claude-sonnet-4-20250514",
  openai: "gpt-4o",
  gemini: "gemini-3.5-flash",
  ollama: "llama3.1:8b",
};

const DEFAULT_BASE_URLS: Partial<Record<Settings["provider"], string>> = {
  ollama: "http://127.0.0.1:11434",
};

export function defaultBaseUrl(provider: Settings["provider"]): string | undefined {
  return DEFAULT_BASE_URLS[provider];
}

export function defaultModel(provider: Settings["provider"]): string {
  return DEFAULT_MODELS[provider];
}

function parseRetryDelaySeconds(errorText: string): number | null {
  const retryMatch = errorText.match(/retry in ([\d.]+)s/i);
  if (retryMatch) return Math.ceil(parseFloat(retryMatch[1]));

  try {
    const parsed = JSON.parse(errorText);
    const details = parsed?.error?.details ?? [];
    for (const detail of details) {
      if (detail["@type"]?.includes("RetryInfo") && detail.retryDelay) {
        const seconds = parseInt(String(detail.retryDelay).replace(/\D/g, ""), 10);
        if (seconds > 0) return seconds;
      }
    }
  } catch {
    // not JSON
  }
  return null;
}

async function fetchLlm(
  url: string,
  options: RequestInit,
  provider: string,
): Promise<Response> {
  const maxRetries = 3;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(url, options);

    if (response.status !== 429) return response;

    const errText = await response.text();
    if (attempt === maxRetries - 1) {
      throw new Error(`${provider} API error (429): ${errText}`);
    }

    const delay = parseRetryDelaySeconds(errText) ?? 30 + attempt * 10;
    await new Promise((r) => setTimeout(r, delay * 1000));
  }

  throw new Error(`${provider} API rate limit exceeded after retries`);
}

export async function callLlm(
  settings: Settings,
  history: LlmHistoryEntry[],
): Promise<LlmResponse> {
  switch (settings.provider) {
    case "anthropic":
      return callAnthropic(settings, history);
    case "openai":
      return callOpenAI(settings, history);
    case "gemini":
      return callGemini(settings, history);
    case "ollama":
      return callOllama(settings, history);
  }
}

function toAnthropicMessages(history: LlmHistoryEntry[]) {
  const messages: Array<{
    role: "user" | "assistant";
    content: string | unknown[];
  }> = [];

  for (const entry of history) {
    if (entry.kind === "user") {
      messages.push({ role: "user", content: entry.text });
    } else if (entry.kind === "assistant") {
      const content: unknown[] = [];
      if (entry.text) content.push({ type: "text", text: entry.text });
      for (const tc of entry.toolCalls) {
        content.push({
          type: "tool_use",
          id: tc.id,
          name: tc.name,
          input: tc.input,
        });
      }
      messages.push({ role: "assistant", content });
    } else if (entry.kind === "tool_results") {
      messages.push({
        role: "user",
        content: entry.results.map((r) => ({
          type: "tool_result",
          tool_use_id: r.id,
          content: r.content,
        })),
      });
    }
  }

  return messages;
}

async function callAnthropic(
  settings: Settings,
  history: LlmHistoryEntry[],
): Promise<LlmResponse> {
  const response = await fetchLlm("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": settings.apiKey,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: settings.model,
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      tools: BROWSER_TOOLS,
      messages: toAnthropicMessages(history),
    }),
  }, "Anthropic");

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Anthropic API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const textBlocks = (data.content ?? []).filter(
    (b: { type: string }) => b.type === "text",
  );
  const toolBlocks = (data.content ?? []).filter(
    (b: { type: string }) => b.type === "tool_use",
  );

  return {
    text: textBlocks.map((b: { text: string }) => b.text).join("\n"),
    toolCalls: toolBlocks.map(
      (b: { id: string; name: string; input: Record<string, unknown> }) => ({
        id: b.id,
        name: b.name,
        input: b.input,
      }),
    ),
    stopReason: data.stop_reason === "tool_use" ? "tool_use" : "end_turn",
  };
}

function toOpenAIMessages(history: LlmHistoryEntry[]) {
  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  for (const entry of history) {
    if (entry.kind === "user") {
      messages.push({ role: "user", content: entry.text });
    } else if (entry.kind === "assistant") {
      const msg: Record<string, unknown> = {
        role: "assistant",
        content: entry.text || null,
      };
      if (entry.toolCalls.length) {
        msg.tool_calls = entry.toolCalls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.input),
          },
        }));
      }
      messages.push(msg);
    } else if (entry.kind === "tool_results") {
      for (const r of entry.results) {
        messages.push({
          role: "tool",
          tool_call_id: r.id,
          content: r.content,
        });
      }
    }
  }

  return messages;
}

async function callOpenAI(
  settings: Settings,
  history: LlmHistoryEntry[],
): Promise<LlmResponse> {
  const openaiTools = BROWSER_TOOLS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema,
    },
  }));

  const response = await fetchLlm("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey}`,
    },
    body: JSON.stringify({
      model: settings.model,
      messages: toOpenAIMessages(history),
      tools: openaiTools,
      tool_choice: "auto",
    }),
  }, "OpenAI");

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const msg = data.choices[0].message;

  return {
    text: msg.content ?? "",
    toolCalls: (msg.tool_calls ?? []).map(
      (tc: {
        id: string;
        function: { name: string; arguments: string };
      }) => ({
        id: tc.id,
        name: tc.function.name,
        input: JSON.parse(tc.function.arguments || "{}"),
      }),
    ),
    stopReason: msg.tool_calls?.length ? "tool_use" : "end_turn",
  };
}

const GEMINI_TYPE_MAP: Record<string, string> = {
  object: "OBJECT",
  string: "STRING",
  number: "NUMBER",
  integer: "INTEGER",
  boolean: "BOOLEAN",
  array: "ARRAY",
};

function toGeminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  const rawType = schema.type ? String(schema.type).toLowerCase() : "object";
  result.type = GEMINI_TYPE_MAP[rawType] ?? rawType.toUpperCase();

  if (schema.description) result.description = schema.description;
  if (schema.enum) result.enum = schema.enum;
  if (schema.required) result.required = schema.required;

  if (schema.properties && typeof schema.properties === "object") {
    const props: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(
      schema.properties as Record<string, unknown>,
    )) {
      props[key] = toGeminiSchema(val as Record<string, unknown>);
    }
    result.properties = props;
  } else if (result.type === "OBJECT") {
    result.properties = {};
  }

  if (schema.items) {
    result.items = toGeminiSchema(schema.items as Record<string, unknown>);
  }

  return result;
}

function toGeminiContents(history: LlmHistoryEntry[]) {
  const contents: Array<{
    role: "user" | "model";
    parts: Array<Record<string, unknown>>;
  }> = [];

  for (const entry of history) {
    if (entry.kind === "user") {
      contents.push({ role: "user", parts: [{ text: entry.text }] });
    } else if (entry.kind === "assistant") {
      // Gemini 3+ requires exact model parts with thoughtSignature echoed back.
      if (entry.geminiModelContent) {
        contents.push(entry.geminiModelContent);
      } else {
        const parts: Array<Record<string, unknown>> = [];
        if (entry.text) parts.push({ text: entry.text });
        for (const tc of entry.toolCalls) {
          parts.push({
            functionCall: { id: tc.id, name: tc.name, args: tc.input },
          });
        }
        if (parts.length) contents.push({ role: "model", parts });
      }
    } else if (entry.kind === "tool_results") {
      contents.push({
        role: "user",
        parts: entry.results.map((r) => ({
          functionResponse: {
            id: r.id,
            name: r.name,
            response: JSON.parse(r.content),
          },
        })),
      });
    }
  }

  return contents;
}

async function callGemini(
  settings: Settings,
  history: LlmHistoryEntry[],
): Promise<LlmResponse> {
  const geminiTools = [
    {
      functionDeclarations: BROWSER_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: toGeminiSchema(
          t.input_schema as Record<string, unknown>,
        ),
      })),
    },
  ];

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;

  const response = await fetchLlm(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: toGeminiContents(history),
      tools: geminiTools,
      toolConfig: { functionCallingConfig: { mode: "AUTO" } },
      generationConfig: {
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
    }),
  }, "Gemini");

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const modelContent = data.candidates?.[0]?.content;
  const parts = (modelContent?.parts ?? []) as Array<Record<string, unknown>>;

  let text = "";
  const toolCalls: LlmResponse["toolCalls"] = [];

  for (const part of parts) {
    if (typeof part.text === "string") text += part.text;
    const functionCall = part.functionCall as
      | { id?: string; name: string; args?: Record<string, unknown> }
      | undefined;
    if (functionCall) {
      toolCalls.push({
        id:
          functionCall.id ??
          `gemini-${functionCall.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: functionCall.name,
        input: functionCall.args ?? {},
      });
    }
  }

  const geminiModelContent: GeminiModelContent | undefined = modelContent
    ? { role: "model", parts }
    : undefined;

  return {
    text,
    toolCalls,
    stopReason: toolCalls.length ? "tool_use" : "end_turn",
    geminiModelContent,
  };
}

function ollamaBaseUrl(settings: Settings): string {
  return (settings.baseUrl || defaultBaseUrl("ollama") || "http://127.0.0.1:11434").replace(
    /\/$/,
    "",
  );
}

async function callOllama(
  settings: Settings,
  history: LlmHistoryEntry[],
): Promise<LlmResponse> {
  const tools = BROWSER_TOOLS.map((t) => ({
    type: "function" as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: t.input_schema,
    },
  }));

  const url = `${ollamaBaseUrl(settings)}/api/chat`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: settings.model,
      messages: toOpenAIMessages(history),
      tools,
      stream: false,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    if (response.status === 0 || err.includes("Failed to fetch")) {
      throw new Error(
        "Cannot reach Ollama. Install from ollama.com, run `ollama serve`, then `ollama pull llama3.1:8b`.",
      );
    }
    throw new Error(`Ollama API error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const msg = data.message ?? {};

  const rawToolCalls = msg.tool_calls ?? [];
  const toolCalls = rawToolCalls.map(
    (
      tc: {
        id?: string;
        function: { name: string; arguments: Record<string, unknown> | string };
      },
      idx: number,
    ) => {
      const args = tc.function.arguments;
      return {
        id: tc.id ?? `ollama-${tc.function.name}-${idx}`,
        name: tc.function.name,
        input:
          typeof args === "string"
            ? (JSON.parse(args || "{}") as Record<string, unknown>)
            : (args ?? {}),
      };
    },
  );

  return {
    text: msg.content ?? "",
    toolCalls,
    stopReason: toolCalls.length ? "tool_use" : "end_turn",
  };
}

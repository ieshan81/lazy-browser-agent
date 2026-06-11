export const BROWSER_TOOLS = [
  {
    name: "find_elements",
    description:
      "CHEAPEST way to locate elements. Search by text, role, or CSS selector. Returns tiny matches with refs. Use this BEFORE full snapshot.",
    input_schema: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "Match button/link label or aria-label (e.g. 'like', 'search', 'submit').",
        },
        role: {
          type: "string",
          description: "ARIA role filter: button, link, textbox, etc.",
        },
        selector: {
          type: "string",
          description: "Optional CSS selector to narrow search.",
        },
        limit: { type: "number", description: "Max results. Default 6." },
      },
    },
  },
  {
    name: "click_by_text",
    description:
      "Click a button/link by its visible or aria label in ONE step. Best for 'like video', 'subscribe', 'sign in'. No snapshot needed.",
    input_schema: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description: "Label to match, e.g. 'like', 'Like this video', 'Search'.",
        },
        tag: {
          type: "string",
          description: "Optional tag filter: button, a, input.",
        },
      },
      required: ["text"],
    },
  },
  {
    name: "run_javascript",
    description:
      "Run read-only JS on the page and get a small JSON result. Use for checks like document.title or querySelector counts. Must return a value.",
    input_schema: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description:
            "JS expression that RETURNS data, e.g. `document.querySelector('h1')?.innerText`",
        },
      },
      required: ["expression"],
    },
  },
  {
    name: "get_page_info",
    description:
      "Lightweight page summary: URL, title, short text. Use before a full snapshot.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "navigate",
    description: "Navigate the active tab to a URL.",
    input_schema: {
      type: "object",
      properties: {
        url: { type: "string", description: "Full URL to open." },
      },
      required: ["url"],
    },
  },
  {
    name: "get_page_snapshot",
    description:
      "Full page snapshot with element refs. EXPENSIVE — only use if find_elements/click_by_text failed.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "click",
    description: "Click an element by its ref from find_elements or snapshot.",
    input_schema: {
      type: "object",
      properties: {
        ref: { type: "string", description: "Element ref, e.g. e12" },
      },
      required: ["ref"],
    },
  },
  {
    name: "type",
    description: "Type text into an input, textarea, or contenteditable element.",
    input_schema: {
      type: "object",
      properties: {
        ref: { type: "string" },
        text: { type: "string" },
        submit: {
          type: "boolean",
          description: "Press Enter after typing.",
        },
      },
      required: ["ref", "text"],
    },
  },
  {
    name: "press_key",
    description:
      "Press a keyboard key with optional modifiers (ctrl, alt, shift, meta).",
    input_schema: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "Key name: Enter, Tab, Escape, ArrowDown, etc.",
        },
        modifiers: {
          type: "array",
          items: { type: "string" },
        },
      },
      required: ["key"],
    },
  },
  {
    name: "scroll",
    description: "Scroll the page up or down.",
    input_schema: {
      type: "object",
      properties: {
        direction: { type: "string", enum: ["up", "down"] },
        amount: {
          type: "number",
          description: "Pixels to scroll. Default 600.",
        },
      },
      required: ["direction"],
    },
  },
  {
    name: "select_option",
    description: "Select an option in a <select> dropdown by value or label.",
    input_schema: {
      type: "object",
      properties: {
        ref: { type: "string" },
        value: { type: "string" },
      },
      required: ["ref", "value"],
    },
  },
  {
    name: "wait",
    description: "Wait for a number of milliseconds before the next action.",
    input_schema: {
      type: "object",
      properties: {
        ms: { type: "number" },
      },
      required: ["ms"],
    },
  },
  {
    name: "list_tabs",
    description:
      "List tabs in the LAZY Agent workspace group only (not all browser tabs).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "switch_tab",
    description:
      "Switch to a tab by its tab ID. Only tabs in the LAZY Agent workspace group are allowed.",
    input_schema: {
      type: "object",
      properties: {
        tabId: { type: "number" },
      },
      required: ["tabId"],
    },
  },
  {
    name: "finish",
    description: "Mark the task complete and return a summary to the user.",
    input_schema: {
      type: "object",
      properties: {
        summary: { type: "string" },
      },
      required: ["summary"],
    },
  },
] as const;

export const SYSTEM_PROMPT = `You are LAZY, an expert browser automation agent. You control the user's Chrome browser via DOM/JS tools — NOT screenshots or vision.

Workspace:
- You only operate inside the "LAZY Agent" Chrome tab group.
- list_tabs returns only workspace tabs.

Token efficiency (CRITICAL — follow this order):
1. click_by_text — one-shot click by label ("like", "subscribe", "search")
2. find_elements — tiny search by text/role/selector, returns refs only
3. run_javascript — small JS queries when you need a specific fact
4. get_page_info — url/title/short text only
5. get_page_snapshot — LAST RESORT, expensive, avoid unless stuck

NEVER use screenshots. They are disabled. Do not ask for vision.

Examples:
- "Like this video" → click_by_text({ text: "like" }) → finish
- "Search for cats" → find_elements({ text: "search" }) → type → press_key Enter → finish
- "What's the page title" → run_javascript({ expression: "document.title" }) → finish

Rules:
- Minimum steps. Simple tasks = 1-3 tool calls.
- Do NOT re-snapshot or re-find after a successful click.
- When done, call finish immediately.`;

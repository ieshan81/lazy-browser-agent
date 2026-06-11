import type { ContentRequest, PageElement, PageSnapshot, ToolResult } from "../shared/types";

const REF_ATTR = "data-lazy-ref";

function isVisible(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return (
    style.visibility !== "hidden" &&
    style.display !== "none" &&
    style.opacity !== "0"
  );
}

function getAccessibleName(el: Element): string {
  const html = el as HTMLElement;
  const labelledBy = html.getAttribute("aria-labelledby");
  if (labelledBy) {
    const label = labelledBy
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent?.trim())
      .filter(Boolean)
      .join(" ");
    if (label) return label;
  }
  const ariaLabel = html.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel.trim();
  const title = html.getAttribute("title");
  if (title) return title.trim();
  if (html instanceof HTMLInputElement || html instanceof HTMLTextAreaElement) {
    const id = html.id;
    if (id) {
      const labelEl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
      if (labelEl?.textContent) return labelEl.textContent.trim();
    }
    if (html.placeholder) return html.placeholder;
    if (html.value) return html.value;
  }
  const text = html.innerText?.trim() || html.textContent?.trim();
  if (text) return text.slice(0, 120);
  return html.tagName.toLowerCase();
}

const MAX_ELEMENTS = 45;

function isAdUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.includes("googleadservices") ||
    url.includes("doubleclick") ||
    url.includes("/pagead/")
  );
}

function elementScore(el: Element, rect: DOMRect, name: string): number {
  const html = el as HTMLElement;
  let score = 0;
  const tag = el.tagName.toLowerCase();
  const role = html.getAttribute("role") ?? "";

  if (tag === "button" || role === "button") score += 120;
  if (tag === "input" || role === "textbox") score += 80;
  if (rect.top >= -40 && rect.bottom <= window.innerHeight + 40) score += 60;

  const lower = name.toLowerCase();
  if (lower.includes("like") || lower.includes("subscribe") || lower.includes("share")) {
    score += 100;
  }

  const href = html instanceof HTMLAnchorElement ? html.href : undefined;
  if (isAdUrl(href)) score -= 300;
  if (href && href.length > 200) score -= 40;

  return score;
}

function truncateHref(href: string): string {
  if (href.length <= 120) return href;
  try {
    const parsed = new URL(href);
    return `${parsed.origin}${parsed.pathname}`.slice(0, 120);
  } catch {
    return href.slice(0, 120) + "…";
  }
}

function collectInteractiveElements(): PageElement[] {
  document.querySelectorAll(`[${REF_ATTR}]`).forEach((el) => {
    el.removeAttribute(REF_ATTR);
  });

  const selectors = [
    "button",
    "[role='button']",
    "input",
    "textarea",
    "select",
    "[role='textbox']",
    "[role='combobox']",
    "[role='checkbox']",
    "[role='radio']",
    "a[href]",
    "[role='link']",
    "[role='menuitem']",
    "[contenteditable='true']",
    "summary",
    "label",
  ];

  const seen = new Set<Element>();
  const candidates: Array<{ el: Element; score: number; rect: DOMRect }> = [];

  for (const selector of selectors) {
    for (const el of document.querySelectorAll(selector)) {
      if (seen.has(el) || !isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      const name = getAccessibleName(el);
      const href =
        (el as HTMLAnchorElement).href ??
        (el as HTMLElement).getAttribute("href") ??
        undefined;
      if (isAdUrl(href ?? undefined)) continue;

      seen.add(el);
      candidates.push({
        el,
        score: elementScore(el, rect, name),
        rect,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const picked = candidates.slice(0, MAX_ELEMENTS);

  return picked.map(({ el, rect }, index) => {
    const ref = `e${index}`;
    el.setAttribute(REF_ATTR, ref);
    const html = el as HTMLElement;
    const href = html instanceof HTMLAnchorElement ? html.href : undefined;

    return {
      ref,
      tag: el.tagName.toLowerCase(),
      role: html.getAttribute("role") ?? undefined,
      name: getAccessibleName(el),
      value:
        html instanceof HTMLInputElement || html instanceof HTMLTextAreaElement
          ? html.value
          : undefined,
      placeholder:
        html instanceof HTMLInputElement || html instanceof HTMLTextAreaElement
          ? html.placeholder || undefined
          : undefined,
      href: href ? truncateHref(href) : undefined,
      type: html instanceof HTMLInputElement ? html.type : undefined,
      checked: html instanceof HTMLInputElement ? html.checked : undefined,
      disabled:
        html instanceof HTMLInputElement ||
        html instanceof HTMLButtonElement ||
        html instanceof HTMLTextAreaElement ||
        html instanceof HTMLSelectElement
          ? html.disabled
          : undefined,
      rect: {
        x: Math.round(rect.x + rect.width / 2),
        y: Math.round(rect.y + rect.height / 2),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
    };
  });
}

function buildSnapshot(): PageSnapshot {
  const elements = collectInteractiveElements();
  const bodyText = document.body?.innerText?.replace(/\s+/g, " ").trim() ?? "";
  return {
    url: location.href,
    title: document.title,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    scrollY: window.scrollY,
    elements,
    textPreview: bodyText.slice(0, 600),
  };
}

function findByRef(ref: string): HTMLElement | null {
  return document.querySelector(`[${REF_ATTR}="${ref}"]`) as HTMLElement | null;
}

function clearRefs(): void {
  document.querySelectorAll(`[${REF_ATTR}]`).forEach((el) => {
    el.removeAttribute(REF_ATTR);
  });
}

function matchesText(el: Element, text: string): boolean {
  const needle = text.toLowerCase();
  const name = getAccessibleName(el).toLowerCase();
  const aria = (el.getAttribute("aria-label") ?? "").toLowerCase();
  const title = (el.getAttribute("title") ?? "").toLowerCase();
  return (
    name.includes(needle) ||
    aria.includes(needle) ||
    title.includes(needle)
  );
}

function scoreTextMatch(el: Element, text: string): number {
  const needle = text.toLowerCase();
  const name = getAccessibleName(el).toLowerCase();
  const aria = (el.getAttribute("aria-label") ?? "").toLowerCase();
  if (name === needle || aria === needle) return 200;
  if (name.startsWith(needle) || aria.startsWith(needle)) return 150;
  if (name.includes(needle) || aria.includes(needle)) return 100;
  return 0;
}

const INTERACTIVE_SELECTORS = [
  "button",
  "[role='button']",
  "input",
  "textarea",
  "select",
  "a[href]",
  "[role='link']",
  "[role='textbox']",
  "[role='menuitem']",
  "summary",
  "label",
];

function queryInteractiveElements(
  selector?: string,
  role?: string,
  tag?: string,
): Element[] {
  const roots = selector
    ? Array.from(document.querySelectorAll(selector))
    : Array.from(document.querySelectorAll(INTERACTIVE_SELECTORS.join(",")));

  const seen = new Set<Element>();
  const results: Element[] = [];

  for (const el of roots) {
    if (!(el instanceof HTMLElement) || seen.has(el) || !isVisible(el)) continue;
    if (role && (el.getAttribute("role") ?? el.tagName.toLowerCase()) !== role) {
      continue;
    }
    if (tag && el.tagName.toLowerCase() !== tag.toLowerCase()) continue;
    const href = el instanceof HTMLAnchorElement ? el.href : undefined;
    if (isAdUrl(href)) continue;
    seen.add(el);
    results.push(el);
  }

  return results;
}

function assignRef(el: Element, index: number): string {
  const ref = `e${index}`;
  el.setAttribute(REF_ATTR, ref);
  return ref;
}

function findMatchingElements(
  text?: string,
  role?: string,
  selector?: string,
  limit = 6,
): PageElement[] {
  clearRefs();
  const candidates = queryInteractiveElements(selector, role);
  const scored = candidates
    .map((el) => ({
      el,
      score: text ? scoreTextMatch(el, text) : elementScore(el, el.getBoundingClientRect(), getAccessibleName(el)),
    }))
    .filter((c) => (text ? c.score > 0 : true))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ el }, index) => {
    const ref = assignRef(el, index);
    const rect = el.getBoundingClientRect();
    const html = el as HTMLElement;
    return {
      ref,
      tag: el.tagName.toLowerCase(),
      role: html.getAttribute("role") ?? undefined,
      name: getAccessibleName(el).slice(0, 80),
      rect: {
        x: Math.round(rect.x + rect.width / 2),
        y: Math.round(rect.y + rect.height / 2),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      },
    };
  });
}

function safeEvaluate(expression: string): unknown {
  const forbidden =
    /\b(fetch|XMLHttpRequest|eval|Function|import|document\.write|cookie|localStorage|sessionStorage|chrome\.)\b/i;
  if (forbidden.test(expression)) {
    throw new Error("Expression contains forbidden APIs");
  }

  const fn = new Function(`"use strict"; return (${expression});`);
  const result = fn();

  return serializeForAgent(result);
}

function serializeForAgent(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[max depth]";
  if (value == null) return value;
  if (typeof value === "string") return value.slice(0, 800);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((v) => serializeForAgent(v, depth + 1));
  }
  if (value instanceof Element) {
    return {
      tag: value.tagName.toLowerCase(),
      name: getAccessibleName(value).slice(0, 80),
      text: (value.textContent ?? "").trim().slice(0, 120),
    };
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    let count = 0;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (count++ >= 15) break;
      out[k] = serializeForAgent(v, depth + 1);
    }
    return out;
  }
  return String(value).slice(0, 200);
}

async function handleRequest(request: ContentRequest): Promise<ToolResult> {
  try {
    switch (request.action) {
      case "snapshot":
        return { success: true, data: buildSnapshot() };

      case "page_info": {
        const bodyText = document.body?.innerText?.replace(/\s+/g, " ").trim() ?? "";
        return {
          success: true,
          data: {
            url: location.href,
            title: document.title,
            textPreview: bodyText.slice(0, 300),
          },
        };
      }

      case "find_elements": {
        const matches = findMatchingElements(
          request.text,
          request.role,
          request.selector,
          request.limit ?? 6,
        );
        return {
          success: true,
          data: { count: matches.length, matches },
        };
      }

      case "click_by_text": {
        const matches = findMatchingElements(request.text, undefined, undefined, 12)
          .map((m) => findByRef(m.ref))
          .filter(Boolean) as HTMLElement[];

        if (!matches.length) {
          return {
            success: false,
            error: `No element matching "${request.text}" found`,
          };
        }

        let target = matches[0];
        if (request.tag) {
          const filtered = matches.filter(
            (el) => el.tagName.toLowerCase() === request.tag!.toLowerCase(),
          );
          if (filtered.length) target = filtered[0];
        }

        target.scrollIntoView({ block: "center", inline: "center" });
        target.focus();
        target.click();
        return {
          success: true,
          data: {
            clicked: getAccessibleName(target).slice(0, 80),
            tag: target.tagName.toLowerCase(),
          },
        };
      }

      case "click": {
        const el = findByRef(request.ref);
        if (!el) return { success: false, error: `Element ${request.ref} not found` };
        el.scrollIntoView({ block: "center", inline: "center" });
        el.focus();
        el.click();
        return { success: true, data: { clicked: request.ref } };
      }

      case "type": {
        const el = findByRef(request.ref);
        if (!el) return { success: false, error: `Element ${request.ref} not found` };
        el.scrollIntoView({ block: "center", inline: "center" });
        el.focus();
        if (
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement
        ) {
          el.value = request.text;
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        } else if (el.isContentEditable) {
          el.textContent = request.text;
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (request.submit) {
          el.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
          );
        }
        return { success: true, data: { typed: request.text.length } };
      }

      case "scroll": {
        const amount = request.amount ?? 600;
        window.scrollBy(0, request.direction === "down" ? amount : -amount);
        return { success: true, data: { scrolled: request.direction } };
      }

      case "press_key": {
        const mods = request.modifiers ?? [];
        const eventInit: KeyboardEventInit = {
          key: request.key,
          bubbles: true,
          altKey: mods.includes("alt"),
          ctrlKey: mods.includes("ctrl"),
          shiftKey: mods.includes("shift"),
          metaKey: mods.includes("meta"),
        };
        document.activeElement?.dispatchEvent(
          new KeyboardEvent("keydown", eventInit),
        );
        document.activeElement?.dispatchEvent(
          new KeyboardEvent("keyup", eventInit),
        );
        return { success: true, data: { key: request.key } };
      }

      case "hover": {
        const el = findByRef(request.ref);
        if (!el) return { success: false, error: `Element ${request.ref} not found` };
        el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
        return { success: true };
      }

      case "select": {
        const el = findByRef(request.ref);
        if (!(el instanceof HTMLSelectElement)) {
          return { success: false, error: `${request.ref} is not a select` };
        }
        const option = Array.from(el.options).find(
          (o) => o.value === request.value || o.text === request.value,
        );
        if (!option) return { success: false, error: "Option not found" };
        el.value = option.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return { success: true, data: { selected: option.value } };
      }

      case "wait":
        await new Promise((r) => setTimeout(r, request.ms));
        return { success: true, data: { waited: request.ms } };

      case "evaluate": {
        const result = safeEvaluate(request.expression);
        return { success: true, data: result };
      }

      default:
        return { success: false, error: "Unknown action" };
    }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING") {
    sendResponse({ ok: true });
    return;
  }
  if (message?.type !== "CONTENT_EXECUTE") return;
  handleRequest(message.request as ContentRequest).then(sendResponse);
  return true;
});

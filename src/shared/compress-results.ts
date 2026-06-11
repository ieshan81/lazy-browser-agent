import type { PageSnapshot, ToolResult } from "./types";

const MAX_SNAPSHOT_ELEMENTS = 35;
const MAX_TEXT_PREVIEW = 400;
const MAX_NAME_LEN = 80;
const MAX_URL_LEN = 100;

function truncateUrl(url: string): string {
  if (url.length <= MAX_URL_LEN) return url;
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.slice(0, MAX_URL_LEN);
  } catch {
    return url.slice(0, MAX_URL_LEN) + "…";
  }
}

function compressSnapshotData(data: PageSnapshot): Record<string, unknown> {
  const elements = data.elements.slice(0, MAX_SNAPSHOT_ELEMENTS).map((el) => ({
    ref: el.ref,
    tag: el.tag,
    role: el.role,
    name: el.name.slice(0, MAX_NAME_LEN),
    type: el.type,
    ...(el.href ? { href: truncateUrl(el.href) } : {}),
    rect: el.rect,
  }));

  return {
    url: data.url,
    title: data.title,
    viewport: data.viewport,
    scrollY: data.scrollY,
    totalElements: data.elements.length,
    elements,
    textPreview: data.textPreview.slice(0, MAX_TEXT_PREVIEW),
    ...(data.elements.length > MAX_SNAPSHOT_ELEMENTS
      ? {
          truncated: true,
          note: `Showing ${MAX_SNAPSHOT_ELEMENTS} of ${data.elements.length} elements. Use scroll if needed.`,
        }
      : {}),
  };
}

export function compressToolResultForLlm(
  toolName: string,
  result: ToolResult,
): ToolResult {
  if (!result.success) return result;

  switch (toolName) {
    case "get_page_snapshot":
      return {
        success: true,
        data: compressSnapshotData(result.data as PageSnapshot),
      };

    case "run_javascript": {
      const serialized = JSON.stringify(result.data ?? {});
      if (serialized.length <= 1500) return result;
      return {
        success: true,
        data: {
          truncated: true,
          preview: serialized.slice(0, 1500),
        },
      };
    }

    default:
      return result;
  }
}

export function pruneHistoryForLlm<T extends { kind: string; results?: Array<{ name: string; content: string }> }>(
  history: T[],
): T[] {
  let latestSnapshotKey = "";

  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    if (entry.kind !== "tool_results" || !entry.results) continue;
    for (let j = entry.results.length - 1; j >= 0; j--) {
      if (entry.results[j].name === "get_page_snapshot") {
        latestSnapshotKey = `${i}:${j}`;
        break;
      }
    }
    if (latestSnapshotKey) break;
  }

  if (!latestSnapshotKey) return history;

  return history.map((entry, i) => {
    if (entry.kind !== "tool_results" || !entry.results) return entry;

    return {
      ...entry,
      results: entry.results.map((r, j) => {
        if (r.name !== "get_page_snapshot") return r;
        if (`${i}:${j}` === latestSnapshotKey) return r;
        return {
          ...r,
          content: JSON.stringify({
            success: true,
            data: { omitted: true, reason: "older snapshot removed to save tokens" },
          }),
        };
      }),
    };
  });
}

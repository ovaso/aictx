import type { ChunkSearchRow, ContextItem, SearchResult } from "./context.types";

const kindRank: Record<string, number> = {
  constraint: 0,
  spec: 1,
  decision: 2,
  knowledge: 3,
  runbook: 4,
  preference: 5
};

function terms(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 0);
}

function includesAny(value: string, queryTerms: string[]): boolean {
  const lower = value.toLowerCase();
  return queryTerms.some((term) => lower.includes(term));
}

function parseTags(tagsJson: string): string[] {
  try {
    const parsed = JSON.parse(tagsJson);
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === "string") : [];
  } catch {
    return [];
  }
}

export function scoreSearchRow(row: ChunkSearchRow, query: string): number {
  const queryTerms = terms(query);
  const tags = parseTags(row.tags_json).join(" ");
  let score = row.priority / 10;

  if (includesAny(row.title, queryTerms)) {
    score += 10;
  }
  if (includesAny(tags, queryTerms)) {
    score += 8;
  }
  if (includesAny(row.content, queryTerms)) {
    score += 3;
  }
  if (row.kind === "constraint") {
    score += 5;
  }

  return Math.round(score * 10) / 10;
}

export function toSearchResult(row: ChunkSearchRow, query: string): SearchResult {
  return {
    document_id: row.document_id,
    chunk_id: row.chunk_id,
    kind: row.kind,
    title: row.title,
    path: row.path,
    score: scoreSearchRow(row, query),
    snippet: row.content.slice(0, 240)
  };
}

export function toContextItem(row: ChunkSearchRow): ContextItem {
  return {
    document_id: row.document_id,
    chunk_id: row.chunk_id,
    kind: row.kind,
    title: row.title,
    path: row.path,
    content: row.content,
    priority: row.priority,
    token_estimate: row.token_estimate
  };
}

export function orderContextItems(items: ContextItem[], query: string): ContextItem[] {
  const queryTerms = terms(query);
  return [...items].sort((left, right) => {
    const rankDiff = (kindRank[left.kind] ?? 99) - (kindRank[right.kind] ?? 99);
    if (rankDiff !== 0) {
      return rankDiff;
    }

    const priorityDiff = right.priority - left.priority;
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    const leftMatch = includesAny(left.content + left.title, queryTerms) ? 1 : 0;
    const rightMatch = includesAny(right.content + right.title, queryTerms) ? 1 : 0;
    return rightMatch - leftMatch;
  });
}

export function fitContextItems(items: ContextItem[], tokenBudget: number): ContextItem[] {
  const selected: ContextItem[] = [];
  let used = 0;
  for (const item of items) {
    if (used + item.token_estimate > tokenBudget && selected.length > 0) {
      continue;
    }
    selected.push(item);
    used += item.token_estimate;
  }
  return selected;
}
